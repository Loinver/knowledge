"""可执行的后端依赖方向约定；不导入应用或连接数据库。"""

from __future__ import annotations

import ast
import subprocess
import sys
from collections.abc import Iterator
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
# BE-02: remove this exception when the existing extraction runtime is moved to
# the application boundary. New domain modules cannot inherit this exemption.
LEGACY_RUNTIME = "domain/extraction_task_service.py"


def _name(node: ast.AST, symbols: dict[str, str]) -> str:
    if isinstance(node, ast.Name):
        return symbols.get(node.id, node.id)
    if isinstance(node, ast.Attribute):
        return f"{_name(node.value, symbols)}.{node.attr}"
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        return symbols.get(node.value, node.value)
    if isinstance(node, ast.Subscript):
        return _name(
            node.slice.elts[0] if isinstance(node.slice, ast.Tuple) else node.slice,
            symbols,
        )
    return ""


def _scope_nodes(node: ast.AST) -> Iterator[ast.AST]:
    yield node
    if isinstance(
        node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda, ast.ClassDef)
    ):
        return
    for child in ast.iter_child_nodes(node):
        yield from _scope_nodes(child)


def _session_calls(
    body: list[ast.stmt], symbols: dict[str, str], inherited: set[str]
) -> Iterator[ast.Call]:
    nodes = [child for statement in body for child in _scope_nodes(statement)]
    sessions = set(inherited)
    for node in nodes:
        if (
            isinstance(node, ast.AnnAssign)
            and _name(node.annotation, symbols) == "sqlalchemy.orm.Session"
            and isinstance(node.target, ast.Name)
        ):
            sessions.add(node.target.id)
    # Resolve local aliases without confusing another function's variables.
    changed = True
    while changed:
        changed = False
        for node in nodes:
            if (
                isinstance(node, ast.Assign)
                and isinstance(node.value, ast.Name)
                and node.value.id in sessions
            ):
                for target in node.targets:
                    if isinstance(target, ast.Name) and target.id not in sessions:
                        sessions.add(target.id)
                        changed = True
    for node in nodes:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            arguments = [*node.args.posonlyargs, *node.args.args, *node.args.kwonlyargs]
            local = sessions - {arg.arg for arg in arguments}
            local.update(
                arg.arg
                for arg in arguments
                if arg.arg == "session"
                or (
                    arg.annotation is not None
                    and _name(arg.annotation, symbols) == "sqlalchemy.orm.Session"
                )
            )
            yield from _session_calls(node.body, symbols, local)
        elif isinstance(node, ast.ClassDef):
            yield from _session_calls(node.body, symbols, sessions)
        elif (
            isinstance(node, ast.Call)
            and isinstance(node.func, ast.Attribute)
            and isinstance(node.func.value, ast.Name)
            and node.func.value.id in sessions
        ):
            yield node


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
    if layer == "domain" and relative.as_posix() != LEGACY_RUNTIME:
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
        LEGACY_RUNTIME,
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
    symbols: dict[str, str] = {}
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                symbols[alias.asname or alias.name.split(".")[0]] = (
                    alias.name if alias.asname else alias.name.split(".")[0]
                )
        elif isinstance(node, ast.ImportFrom):
            module = node.module or ""
            if node.level:
                module = resolve_name("." * node.level + module, package)
            for alias in node.names:
                symbols[alias.asname or alias.name] = f"{module}.{alias.name}"
    for node in ast.walk(tree):
        targets: list[str] = []
        if isinstance(node, ast.Import):
            targets = [alias.name for alias in node.names]
        elif isinstance(node, ast.ImportFrom):
            module = node.module or ""
            if node.level:
                module = resolve_name("." * node.level + module, package)
            targets = [f"{module}.{alias.name}" for alias in node.names]
        elif isinstance(node, ast.Call):
            targets = [_name(node.func, symbols)]
        for target in targets:
            if any(
                target == prefix or target.startswith(f"{prefix}.")
                for prefix in forbidden
            ):
                errors.append(f"{node.lineno}: {layer} must not depend on {target}")
    for node in _session_calls(tree.body, symbols, {"session"}):
        if isinstance(node.func, ast.Attribute):
            if layer == "domain" and node.func.attr in {
                "commit",
                "rollback",
                "begin",
                "begin_nested",
            }:
                errors.append(
                    f"{node.lineno}: transactions belong to the application boundary"
                )
            if layer == "api" and node.func.attr in {
                "get",
                "execute",
                "query",
                "scalar",
                "scalars",
            }:
                errors.append(
                    f"{node.lineno}: database queries belong to domain services"
                )
    return errors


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
        LEGACY_RUNTIME,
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
        LEGACY_RUNTIME,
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


def test_runtime_exception_cannot_hide_other_reverse_dependencies() -> None:
    assert violations("from fastapi import Request", APP / LEGACY_RUNTIME)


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
