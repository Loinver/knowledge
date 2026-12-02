"""可执行的后端依赖方向约定；不导入应用或连接数据库。"""

from __future__ import annotations

import ast
import subprocess
import sys
from collections.abc import Iterator, Sequence
from importlib.util import resolve_name
from pathlib import Path

import pytest

APP = Path(__file__).resolve().parents[1] / "app"
FORBIDDEN = {
    "core": ("app.api", "app.domain", "app.schemas", "fastapi", "starlette"),
    "models": (
        "app.api",
        "app.domain",
        "app.schemas",
        "app.connectors",
        "app.semantics",
    ),
    "schemas": ("app.api", "app.domain", "app.core.db", "app.connectors"),
    "domain": (
        "app.api",
        "app.main",
        "fastapi",
        "starlette",
        "sqlalchemy.create_engine",
        "app.semantics.rdflib_backend",
        "app.semantics.RdflibBackend",
        "app.semantics.rdflib_documents",
        "app.semantics.rdflib_modeling",
        "app.semantics.rdflib_rules",
        "app.semantics.ontology_modeling",
        "app.semantics.ontology_modeling_validation",
        "app.semantics.ontology_validation",
    ),
    "connectors": ("app.api", "app.domain", "app.models", "app.core.db"),
    "semantics": ("app.api", "app.domain", "app.core.db", "sqlalchemy"),
}

# Existing composition/lexical roots are classified explicitly, not a wildcard.
ROOT_LAYERS = {"__init__.py": "core", "main.py": "api", "iri.py": "core"}
RUNTIME_IMPORTS = (
    "threading",
    "concurrent.futures",
    "asyncio.run",
    "asyncio.create_task",
    "asyncio.ensure_future",
    "asyncio.new_event_loop",
    "sqlalchemy.orm.sessionmaker",
    "app.core.db.bound_scope",
    "app.core.db.session_scope",
)
EXTRACTION_RUNTIME = "api/extraction_runtime.py"

type _Symbols = dict[str, frozenset[str]]


def _names(
    node: ast.AST, symbols: _Symbols, *, annotation: bool = False
) -> frozenset[str]:
    if isinstance(node, ast.Name):
        return symbols.get(node.id, frozenset((node.id,)))
    if isinstance(node, ast.Attribute):
        return frozenset(f"{name}.{node.attr}" for name in _names(node.value, symbols))
    if annotation and isinstance(node, ast.Constant) and isinstance(node.value, str):
        return symbols.get(node.value, frozenset((node.value,)))
    if annotation and isinstance(node, ast.Subscript):
        return _names(
            node.slice.elts[0] if isinstance(node.slice, ast.Tuple) else node.slice,
            symbols,
            annotation=True,
        )
    return frozenset()


def _scope_nodes(node: ast.AST) -> Iterator[ast.AST]:
    yield node
    if isinstance(
        node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda, ast.ClassDef)
    ):
        return
    for child in ast.iter_child_nodes(node):
        yield from _scope_nodes(child)


def _import_names(node: ast.Import | ast.ImportFrom, package: str) -> list[str]:
    if isinstance(node, ast.Import):
        return [alias.name for alias in node.names]
    module = node.module or ""
    if node.level:
        module = resolve_name("." * node.level + module, package)
    return [f"{module}.{alias.name}" for alias in node.names]


def _parameters(arguments: ast.arguments, symbols: _Symbols) -> _Symbols:
    return {
        arg.arg: (
            frozenset(("sqlalchemy.orm.Session",))
            if (arg.arg == "session" and arg.annotation is None)
            or (
                arg.annotation is not None
                and "sqlalchemy.orm.Session"
                in _names(arg.annotation, symbols, annotation=True)
            )
            else frozenset()
        )
        for arg in [
            *arguments.posonlyargs,
            *arguments.args,
            *arguments.kwonlyargs,
            *([arguments.vararg] if arguments.vararg else []),
            *([arguments.kwarg] if arguments.kwarg else []),
        ]
    }


def _scope_calls(
    body: Sequence[ast.AST],
    package: str,
    inherited: _Symbols,
    parameters: _Symbols | None = None,
    *,
    class_scope: bool = False,
    guarded: tuple[str, ...] = (),
    deferred: list[tuple[Sequence[ast.AST], _Symbols, _Symbols]] | None = None,
) -> Iterator[tuple[ast.Call, str]]:
    """基础词法绑定与顺序赋值；不推断控制流、返回类型或动态属性。"""
    nodes = [child for statement in body for child in _scope_nodes(statement)]
    symbols = dict(inherited)
    # Python locals shadow enclosing bindings throughout a function, even when
    # the assignment/import occurs later. Sibling scopes never share mutations.
    if parameters is not None:
        for node in nodes:
            if isinstance(node, ast.Name) and isinstance(
                node.ctx, (ast.Store, ast.Del)
            ):
                symbols[node.id] = frozenset()
            elif isinstance(node, (ast.Import, ast.ImportFrom)):
                for alias in node.names:
                    symbols[alias.asname or alias.name.split(".")[0]] = frozenset()
            elif isinstance(
                node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)
            ):
                symbols[node.name] = frozenset()
    symbols.update(parameters or {})
    root_scope = deferred is None
    if deferred is None:
        deferred = []

    def visit(node: ast.AST) -> Iterator[tuple[ast.Call, str]]:
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            for alias, imported_name in zip(
                node.names, _import_names(node, package), strict=True
            ):
                symbols[alias.asname or alias.name.split(".")[0]] = frozenset(
                    (
                        alias.name.split(".")[0]
                        if isinstance(node, ast.Import) and not alias.asname
                        else imported_name,
                    )
                )
        elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda)):
            nested = [node.body] if isinstance(node, ast.Lambda) else node.body
            for child in ast.iter_child_nodes(node):
                if child not in nested:
                    yield from visit(child)
            # A method's unqualified names do not capture its class namespace;
            # annotations/defaults above still resolve in that namespace.
            # Free names in function bodies use the enclosing bindings after
            # that scope is scanned. Defaults/annotations above use definition time.
            deferred.append(
                (
                    nested,
                    inherited if class_scope else symbols,
                    _parameters(node.args, symbols),
                )
            )
            if not isinstance(node, ast.Lambda):
                symbols[node.name] = frozenset()
        elif isinstance(node, ast.ClassDef):
            for child in ast.iter_child_nodes(node):
                if child not in node.body:
                    yield from visit(child)
            yield from _scope_calls(
                node.body,
                package,
                symbols,
                class_scope=True,
                guarded=guarded,
                deferred=deferred,
            )
            symbols[node.name] = frozenset()
        elif isinstance(node, ast.If):
            yield from visit(node.test)
            before = dict(symbols)
            for statement in node.body:
                yield from visit(statement)
            then_symbols = dict(symbols)
            symbols.clear()
            symbols.update(before)
            for statement in node.orelse:
                yield from visit(statement)
            # Keep all still-possible guarded paths, including a module containing
            # a restricted member. Conflicting ordinary bindings stay unknown.
            for binding_name in then_symbols.keys() | symbols.keys():
                then_binding = then_symbols.get(binding_name, frozenset())
                else_binding = symbols.get(binding_name, frozenset())
                symbols[binding_name] = (
                    then_binding
                    if then_binding == else_binding
                    else frozenset(
                        value
                        for value in then_binding | else_binding
                        if any(
                            value == prefix
                            or value.startswith(f"{prefix}.")
                            or prefix.startswith(f"{value}.")
                            for prefix in guarded
                        )
                    )
                )
        elif isinstance(node, (ast.Assign, ast.AnnAssign)):
            if node.value is not None:
                yield from visit(node.value)
            # Capture the RHS before clearing targets (including `alias = alias`).
            value = (
                _names(node.value, symbols)
                if isinstance(node.value, (ast.Name, ast.Attribute))
                else frozenset()
            )
            if isinstance(node, ast.AnnAssign):
                yield from visit(node.annotation)
                if "sqlalchemy.orm.Session" in _names(
                    node.annotation, symbols, annotation=True
                ):
                    value = frozenset(("sqlalchemy.orm.Session",))
            targets = node.targets if isinstance(node, ast.Assign) else [node.target]
            for assignment_target in targets:
                yield from visit(assignment_target)
                if isinstance(assignment_target, ast.Name):
                    symbols[assignment_target.id] = value
        else:
            for child in ast.iter_child_nodes(node):
                yield from visit(child)
            if isinstance(node, ast.Call):
                for target in sorted(_names(node.func, symbols)):
                    yield node, target
            elif isinstance(node, ast.Name) and isinstance(
                node.ctx, (ast.Store, ast.Del)
            ):
                symbols[node.id] = frozenset()

    for statement in body:
        yield from visit(statement)
    if root_scope:
        # Nested functions may append more bodies; this remains a lexical scan,
        # not a simulation of calls or branches.
        for nested_body, enclosing, local_parameters in deferred:
            yield from _scope_calls(
                nested_body,
                package,
                enclosing,
                local_parameters,
                guarded=guarded,
                deferred=deferred,
            )


def violations(source: str, path: Path) -> list[str]:
    relative = path.relative_to(APP)
    layer = (
        ROOT_LAYERS.get(relative.name, "")
        if len(relative.parts) == 1
        else relative.parts[0]
    )
    package = ".".join(("app", *relative.parts[:-1]))
    if layer not in {*FORBIDDEN, "api"}:
        return [f"unclassified application layer: {relative}"]
    forbidden = FORBIDDEN.get(layer, ())
    if layer == "domain":
        forbidden += RUNTIME_IMPORTS
    if relative.as_posix() in {
        "domain/ontology_import_service.py",
        "domain/ontology_export_service.py",
        "domain/ontology_restore_service.py",
        "domain/validation_service.py",
    }:
        forbidden += (
            "app.semantics.ontology_rdf",
            "app.semantics.ontology_restore",
        )
    if relative.as_posix() in {
        "domain/rule_service.py",
        "domain/extraction_rule_stage.py",
        "domain/extraction/pipeline.py",
        EXTRACTION_RUNTIME,
    }:
        forbidden += (
            "app.semantics.rdflib_rules",
            "app.semantics.ontology_rule_validation",
            "app.semantics.rule_examples",
            "app.semantics.ontology_rdf",
        )
    if layer != "semantics":
        forbidden += ("rdflib", "pyshacl", "owlrl")
    errors: list[str] = []
    tree = ast.parse(source, filename=str(path))
    for node in ast.walk(tree):
        if not isinstance(node, (ast.Import, ast.ImportFrom)):
            continue
        for target in _import_names(node, package):
            if any(
                target == prefix or target.startswith(f"{prefix}.")
                for prefix in forbidden
            ):
                errors.append(f"{node.lineno}: {layer} must not depend on {target}")
    for node, target in _scope_calls(
        tree.body,
        package,
        {"session": frozenset(("sqlalchemy.orm.Session",))},
        guarded=(*forbidden, "sqlalchemy.orm.Session"),
    ):
        if any(
            target == prefix or target.startswith(f"{prefix}.") for prefix in forbidden
        ):
            errors.append(f"{node.lineno}: {layer} must not depend on {target}")
        if target.startswith("sqlalchemy.orm.Session."):
            method = target.removeprefix("sqlalchemy.orm.Session.")
            if layer == "domain" and method in {
                "commit",
                "rollback",
                "begin",
                "begin_nested",
            }:
                errors.append(
                    f"{node.lineno}: transactions belong to the application boundary"
                )
            if layer == "api" and method in {
                "get",
                "execute",
                "query",
                "scalar",
                "scalars",
            }:
                errors.append(
                    f"{node.lineno}: database queries belong to domain services"
                )
    return list(dict.fromkeys(errors))


@pytest.mark.parametrize(
    "path", sorted(APP.rglob("*.py")), ids=lambda path: str(path.relative_to(APP))
)
def test_backend_dependency_direction(path: Path) -> None:
    assert not (errors := violations(path.read_text(), path)), "\n".join(errors)


@pytest.mark.parametrize(
    ("module", "source"),
    [
        ("domain/example.py", "from fastapi import HTTPException"),
        ("domain/example.py", "from ..api.v1 import validation"),
        ("domain/example.py", "from sqlalchemy import create_engine as engine"),
        ("domain/example.py", "session.commit()"),
        ("api/v1/example.py", "session.get(Model, 1)"),
        ("models/example.py", "from app.domain import ontology_service"),
        ("semantics/example.py", "from sqlalchemy.orm import Session"),
        ("core/example.py", "from starlette.responses import Response"),
        ("other.py", "import json"),
        ("runtime/example.py", "import asyncio"),
        ("iri.py", "from app.domain import iri_service"),
        (
            "domain/example.py",
            "from sqlalchemy.orm import Session as DB\n"
            "def save(db: DB):\n    alias = db\n    alias.commit()",
        ),
        (
            "domain/example.py",
            "from sqlalchemy.orm import Session\n"
            "def save(db: Session):\n    db.rollback()",
        ),
        (
            "api/v1/example.py",
            "import sqlalchemy.orm as orm\n"
            "def load(db: orm.Session):\n    db.execute(query)",
        ),
        (
            "domain/example.py",
            "from app.core import db as database\ndatabase.bound_scope(factory)",
        ),
        ("domain/example.py", "import asyncio as aio\naio.create_task(work())"),
        ("domain/example.py", "import sqlalchemy as sa\nsa.create_engine(url)"),
        ("domain/example.py", "from concurrent.futures import ThreadPoolExecutor"),
        (
            "domain/example.py",
            "from app.semantics.rdflib_documents import RdflibOntologyDocuments",
        ),
        (
            "domain/ontology_modeling_service.py",
            "from app.semantics.ontology_modeling_validation "
            "import validate_candidate_semantics",
        ),
        (
            "domain/ontology_modeling_apply.py",
            "from app.semantics.ontology_modeling import constraint_rules",
        ),
        (
            "domain/example.py",
            "from app.semantics.rdflib_modeling import RdflibModelingSemantics",
        ),
        (
            "domain/ontology_import_service.py",
            "from app.semantics.ontology_rdf import parse_ontology_rdf",
        ),
        (
            "domain/ontology_restore_service.py",
            "from app.semantics.ontology_restore import parse_restore_document",
        ),
        (
            "domain/validation_service.py",
            "from app.semantics.ontology_rdf import serialize_ontology_rdf",
        ),
        (
            "domain/validation_service.py",
            "from app.semantics.ontology_validation import check_ontology_consistency",
        ),
        (
            "domain/rule_service.py",
            "from app.semantics.rdflib_rules import RdflibRuleSemantics",
        ),
        (
            "domain/rule_service.py",
            "from app.semantics.ontology_rule_validation "
            "import validate_ontology_auto_rules",
        ),
        (
            "domain/rule_service.py",
            "from app.semantics.rule_examples import inspect_examples, run_examples",
        ),
        (
            "domain/rule_service.py",
            "from app.semantics import rule_examples as examples\n"
            "examples.run_examples(payload)",
        ),
        (
            "domain/rule_service.py",
            "from app.semantics.ontology_rdf import OntologyRdfResource",
        ),
    ],
)
def test_boundary_guard_rejects_reverse_dependencies(module: str, source: str) -> None:
    assert violations(source, APP / module)


@pytest.mark.parametrize(
    "module",
    [
        "domain/extraction_rule_stage.py",
        "domain/extraction/pipeline.py",
        EXTRACTION_RUNTIME,
    ],
)
@pytest.mark.parametrize(
    "source",
    [
        "from app.semantics.ontology_rdf import OntologyRdfResource",
        "from app.semantics.ontology_rule_validation "
        "import validate_ontology_auto_rules",
        "from app.semantics.rdflib_rules import RdflibRuleSemantics",
        "from app.semantics import ontology_rule_validation as concrete\n"
        "concrete.validate_ontology_auto_rules()",
        "def build():\n"
        "    from app.semantics.rdflib_rules import RdflibRuleSemantics\n"
        "    return RdflibRuleSemantics()",
    ],
)
def test_extraction_guard_rejects_concrete_semantics(module: str, source: str) -> None:
    assert violations(source, APP / module)


@pytest.mark.parametrize(
    "module",
    [
        "domain/extraction_rule_stage.py",
        "domain/extraction/pipeline.py",
        EXTRACTION_RUNTIME,
    ],
)
def test_extraction_guard_accepts_protocol_and_value_types(module: str) -> None:
    source = (
        "from app.semantics.rules import RuleSemantics\n"
        "from app.semantics.ontology_documents import OntologyRdfResource"
    )
    assert not violations(source, APP / module)


def test_session_aliases_do_not_leak_between_functions() -> None:
    source = (
        "from sqlalchemy.orm import Session\n"
        "def allowed(db: Session):\n    db.flush()\n"
        "def unrelated(db: dict):\n    return db.get('key')"
    )
    assert not violations(source, APP / "api/v1/example.py")


@pytest.mark.parametrize("unrelated_first", [False, True])
def test_r03_imports_do_not_leak_between_functions(unrelated_first: bool) -> None:
    bad = "def bad(factory):\n    return database.bound_scope(factory)\n"
    unrelated = "def unrelated():\n    import typing as database\n    return database\n"
    source = "from app.core import db as database\n" + (
        unrelated + bad if unrelated_first else bad + unrelated
    )
    errors = violations(source, APP / "domain/example.py")
    assert len(errors) == 1
    assert errors[0].endswith("domain must not depend on app.core.db.bound_scope")


def test_r03_function_free_names_resolve_later_module_imports() -> None:
    source = (
        "def bad(factory):\n    return database.bound_scope(factory)\n"
        "from app.core import db as database\n"
        "bad(factory)"
    )
    assert violations(source, APP / "domain/example.py") == [
        "2: domain must not depend on app.core.db.bound_scope"
    ]


@pytest.mark.parametrize("assignment_first", [False, True])
def test_r03_class_body_binding_is_sequential(assignment_first: bool) -> None:
    call = "    database.bound_scope(factory)\n"
    assignment = "    database = helper\n"
    source = "from app.core import db as database\nclass Worker:\n" + (
        assignment + call if assignment_first else call + assignment
    )
    expected = (
        []
        if assignment_first
        else ["3: domain must not depend on app.core.db.bound_scope"]
    )
    assert violations(source, APP / "domain/example.py") == expected


def test_r03_method_defaults_annotations_and_free_names_keep_their_scopes() -> None:
    source = (
        "from app.core import db as database\n"
        "from sqlalchemy.orm import Session as DB\n"
        "class Worker:\n"
        "    database = helper\n"
        "    def bad(self, db: DB, factory=database.bound_scope(factory)):\n"
        "        db.rollback()\n"
        "        database.bound_scope(factory)\n"
        "    DB = helper\n"
    )
    errors = violations(source, APP / "domain/example.py")
    assert errors == [
        "6: transactions belong to the application boundary",
        "7: domain must not depend on app.core.db.bound_scope",
    ]


@pytest.mark.parametrize(
    "body",
    [
        "import typing as database\n    return database.cast(dict, {})",
        "database = helper\n    return database.bound_scope(factory)",
    ],
)
def test_r03_accepts_local_import_shadowing_and_rebinding(body: str) -> None:
    source = (
        "from app.core import db as database\n"
        "def allowed(factory, helper):\n    " + body
    )
    assert not violations(source, APP / "domain/example.py")


def test_r03_accepts_parameter_shadowing() -> None:
    source = (
        "from app.core import db as database\n"
        "def allowed(database, factory):\n    return database.bound_scope(factory)"
    )
    assert not violations(source, APP / "domain/example.py")


def test_r03_resolves_nested_imports_without_hiding_sibling_calls() -> None:
    source = (
        "def outer():\n"
        "    from app.core import db as database\n"
        "    def bad(factory):\n        return database.session_scope(factory)\n"
        "    def unrelated():\n        import typing as database\n"
        "        return database.cast(dict, {})\n"
    )
    errors = violations(source, APP / "domain/example.py")
    assert len(errors) == 1
    assert errors[0].endswith("domain must not depend on app.core.db.session_scope")


@pytest.mark.parametrize("method", ["commit", "rollback", "begin", "begin_nested"])
@pytest.mark.parametrize("annotated_alias", [False, True])
def test_r03_rejects_session_bound_method_aliases(
    method: str, annotated_alias: bool
) -> None:
    target = "finish: object" if annotated_alias else "finish"
    source = (
        "from sqlalchemy.orm import Session as DB\n"
        "def bad(db: DB):\n    local = db\n"
        f"    {target} = local.{method}\n    finish()"
    )
    assert violations(source, APP / "domain/example.py") == [
        "5: transactions belong to the application boundary"
    ]


@pytest.mark.parametrize("method", ["get", "execute", "query", "scalar", "scalars"])
def test_r03_preserves_api_query_rules(method: str) -> None:
    source = (
        "import sqlalchemy.orm as orm\n"
        f"def bad(db: orm.Session):\n    load = db.{method}\n    load()"
    )
    assert violations(source, APP / "api/v1/example.py") == [
        "4: database queries belong to domain services"
    ]


@pytest.mark.parametrize(
    "body",
    [
        "finish = helper.commit\n    finish()",
        "finish = db.commit\n    finish = helper.commit\n    finish()",
        "local = db\n    local = helper\n    finish = local.rollback\n    finish()",
        "db = helper\n    db.commit()",
        "finish = db.commit\n    import typing as finish\n    finish.cast(dict, {})",
    ],
)
def test_r03_accepts_non_session_methods_and_rebinding(body: str) -> None:
    source = (
        "from sqlalchemy.orm import Session\n"
        "def allowed(db: Session, helper):\n    " + body
    )
    assert not violations(source, APP / "domain/example.py")


@pytest.mark.parametrize("explicit_else", [False, True])
def test_r03_conditional_rebinding_preserves_the_session_path(
    explicit_else: bool,
) -> None:
    source = (
        "from sqlalchemy.orm import Session\n"
        "def bad(db: Session, helper, flag):\n    if flag:\n        db = helper\n"
        + ("    else:\n        pass\n" if explicit_else else "")
        + "    db.commit()"
    )
    assert violations(source, APP / "domain/example.py") == [
        f"{7 if explicit_else else 5}: transactions belong to the application boundary"
    ]


def test_r03_conditional_rebinding_preserves_bound_method_detection() -> None:
    source = (
        "from sqlalchemy.orm import Session\n"
        "def bad(db: Session, helper, flag):\n    if flag:\n        db = helper\n"
        "    finish = db.rollback\n    finish()"
    )
    assert violations(source, APP / "domain/example.py") == [
        "6: transactions belong to the application boundary"
    ]


def test_r03_both_if_branches_can_rebind_away_from_session() -> None:
    source = (
        "from sqlalchemy.orm import Session\n"
        "def allowed(db: Session, first, second, flag):\n"
        "    if flag:\n        db = first\n"
        "    else:\n        db = second\n"
        "    db.commit()\n    finish = db.rollback\n    finish()"
    )
    assert not violations(source, APP / "domain/example.py")


def test_r03_if_merge_does_not_restore_a_previously_rebound_session() -> None:
    source = (
        "from sqlalchemy.orm import Session\n"
        "def allowed(db: Session, first, second, flag):\n    db = first\n"
        "    if flag:\n        db = second\n"
        "    db.commit()"
    )
    assert not violations(source, APP / "domain/example.py")


@pytest.mark.parametrize("explicit_else", [False, True])
def test_r03_optional_runtime_binding_rebinding_retains_guarded_path(
    explicit_else: bool,
) -> None:
    source = (
        "from app.core import db as database\n"
        "if flag:\n    database = helper\n"
        + ("else:\n    pass\n" if explicit_else else "")
        + "database.bound_scope(factory)\n"
    )
    line = 6 if explicit_else else 4
    assert violations(source, APP / "domain/example.py") == [
        f"{line}: domain must not depend on app.core.db.bound_scope"
    ]
    assert not violations(source, APP / EXTRACTION_RUNTIME)


@pytest.mark.parametrize(
    ("method", "target"),
    [
        ("bound_scope", "app.core.db.bound_scope"),
        ("create_engine", "sqlalchemy.create_engine"),
    ],
)
def test_r03_if_merge_retains_each_guarded_import_candidate(
    method: str, target: str
) -> None:
    source = (
        "from app.core import db as database\n"
        "if flag:\n    import sqlalchemy as database\n"
        f"database.{method}(factory)"
    )
    assert violations(source, APP / "domain/example.py") == [
        f"4: domain must not depend on {target}"
    ]


def test_r03_if_branches_can_both_rebind_to_ordinary_modules() -> None:
    source = (
        "from app.core import db as database\n"
        "if flag:\n    import contextlib as database\n"
        "else:\n    import typing as database\n"
        "database.bound_scope(factory)"
    )
    assert not violations(source, APP / "domain/example.py")


def test_r03_if_merge_keeps_guarded_methods_without_duplicate_errors() -> None:
    source = (
        "from sqlalchemy.orm import Session\n"
        "def bad(db: Session, flag):\n"
        "    if flag:\n        finish = db.commit\n"
        "    else:\n        finish = db.rollback\n"
        "    finish()"
    )
    assert violations(source, APP / "domain/example.py") == [
        "7: transactions belong to the application boundary"
    ]


def test_r03_bound_method_names_do_not_leak_between_functions() -> None:
    source = (
        "from sqlalchemy.orm import Session\n"
        "def allowed(db: Session):\n    finish = db.commit\n    return finish\n"
        "def unrelated(db: dict):\n    finish = db.get\n    return finish('key')"
    )
    assert not violations(source, APP / "api/v1/example.py")


def test_r03_bound_method_keeps_its_owner_after_session_rebinding() -> None:
    source = (
        "from sqlalchemy.orm import Session\n"
        "def bad(db: Session, helper):\n    finish = db.commit\n"
        "    db = helper\n    final = finish\n    final()"
    )
    assert violations(source, APP / "domain/example.py") == [
        "6: transactions belong to the application boundary"
    ]


def test_r03_does_not_treat_subscript_indices_as_session_receivers() -> None:
    source = (
        "from sqlalchemy.orm import Session\n"
        "def allowed(db: Session, helpers):\n    helpers[db].commit()\n"
        "    finish = helpers[db].rollback\n    finish()"
    )
    assert not violations(source, APP / "domain/example.py")


def test_r03_non_session_annotation_overrides_the_session_name_convention() -> None:
    source = (
        "def allowed(session: Helper):\n    session.commit()\n"
        "    finish = session.rollback\n    finish()"
    )
    assert not violations(source, APP / "domain/example.py")


def test_r03_session_annotation_imports_do_not_leak_between_functions() -> None:
    source = (
        "from sqlalchemy.orm import Session as DB\n"
        "def bad(db: DB):\n    finish = db.rollback\n    finish()\n"
        "def unrelated():\n    import typing as DB\n    return DB"
    )
    assert violations(source, APP / "domain/example.py") == [
        "4: transactions belong to the application boundary"
    ]


def test_extraction_runtime_is_confined_to_application_layer() -> None:
    source = (
        "from app.core import db as database\n"
        "import threading\n"
        "from sqlalchemy.orm import sessionmaker\n"
        "database.bound_scope(factory)"
    )
    assert not violations(source, APP / EXTRACTION_RUNTIME)
    assert violations(source, APP / "domain/new_runtime.py")
    assert violations(
        "from sqlalchemy.orm import Session\n"
        "def bad(db: Session):\n    finish = db.commit\n    finish()",
        APP / "domain/extraction_task_service.py",
    ) == ["4: transactions belong to the application boundary"]


def test_extraction_task_service_rejects_reverse_dependencies() -> None:
    assert violations(
        "from fastapi import Request", APP / "domain/extraction_task_service.py"
    )


def test_domain_errors_import_without_web_framework() -> None:
    result = subprocess.run(
        [
            sys.executable,
            "-c",
            "import sys; from app.core.errors import KGError; "
            "assert not any(n.split('.')[0] in {'fastapi', 'starlette'} "
            "for n in sys.modules)",
        ],
        cwd=APP.parent,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, result.stderr
