"""在新解释器中验证接口导入边界，避免已加载模块掩盖副作用。"""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

import pytest

SERVER = Path(__file__).resolve().parents[1]


def _run(code: str) -> None:
    result = subprocess.run(
        [sys.executable, "-c", code],
        cwd=SERVER,
        env={**os.environ, "KG_DATABASE_URL": "sqlite:///:memory:"},
        capture_output=True,
        text=True,
        timeout=30,
        check=False,
    )
    assert result.returncode == 0, result.stderr


@pytest.mark.parametrize(
    "module",
    [
        "app.semantics",
        "app.semantics.backend",
        "app.semantics.rules",
        "app.semantics.modeling",
        "app.semantics.ontology_documents",
    ],
)
def test_contract_import_never_loads_execution_or_database_runtime(module: str) -> None:
    _run(
        f"""
import importlib
import sys
from unittest.mock import patch

with (
    patch('sqlalchemy.create_engine', side_effect=AssertionError('engine created')),
    patch('sqlalchemy.orm.Session.__init__',
          side_effect=AssertionError('session created')),
    patch('threading.Thread.start', side_effect=AssertionError('thread started')),
):
    importlib.import_module({module!r})

assert 'app.core.db' not in sys.modules
assert 'app.core.config' not in sys.modules
assert not any(name.split('.')[0] in {{'rdflib', 'pyshacl', 'owlrl', 'fastapi'}}
               for name in sys.modules)
assert 'app.semantics.rule_examples' not in sys.modules
assert 'app.semantics.ontology_rule_validation' not in sys.modules
"""
    )


def test_legacy_backend_export_loads_concrete_backend_only_on_request() -> None:
    _run(
        """
import sys
import app.semantics as semantics
assert 'RdflibBackend' in dir(semantics)
assert 'app.semantics.rdflib_backend' not in sys.modules
from app.semantics import RdflibBackend
from app.semantics.rdflib_backend import RdflibBackend as concrete
assert RdflibBackend is concrete is semantics.RdflibBackend
assert 'rdflib' in sys.modules
try:
    getattr(semantics, 'not_a_semantic_capability')
except AttributeError:
    pass
else:
    raise AssertionError('unknown attribute accepted')
"""
    )


def test_model_registration_and_legacy_base_keep_the_same_metadata() -> None:
    _run(
        """
import importlib
import pkgutil
import sys
from unittest.mock import patch
from sqlalchemy.orm import configure_mappers

with patch('sqlalchemy.create_engine', side_effect=AssertionError('model engine')):
    import app.models as models
    from app.core.model_base import Base
    from app.models import ModelResource, ValidationReport
    initial_tables = set(Base.metadata.tables)
    initial_mappers = set(Base.registry.mappers)
    for module in pkgutil.iter_modules(models.__path__, 'app.models.'):
        importlib.import_module(module.name)
    assert initial_tables == set(Base.metadata.tables), 'unregistered table'
    assert initial_mappers == set(Base.registry.mappers), 'unregistered mapper'
    configure_mappers()
    assert ModelResource.metadata is ValidationReport.metadata is Base.metadata
    assert 'app.core.db' not in sys.modules

from app.core.db import Base as legacy_base, get_engine
assert legacy_base is Base
get_engine().dispose()
"""
    )


def test_alembic_environment_registers_metadata_without_application_engine() -> None:
    _run(
        """
import contextlib
import runpy
import sys
from unittest.mock import patch
from alembic.config import Config

config = Config()
with (
    patch('sqlalchemy.create_engine', side_effect=AssertionError('application engine')),
    patch('alembic.context.config', config, create=True),
    patch('alembic.context.is_offline_mode', return_value=True),
    patch('alembic.context.configure') as configure,
    patch('alembic.context.begin_transaction', return_value=contextlib.nullcontext()),
    patch('alembic.context.run_migrations') as migrate,
):
    runpy.run_path('migrations/env.py')

from app.core.model_base import Base
assert configure.call_args.kwargs['target_metadata'] is Base.metadata
expected = {'model_resource', 'extraction_task', 'knowledge_task'}
assert expected <= set(Base.metadata.tables)
assert 'app.core.db' not in sys.modules
assert migrate.call_count == 1  # Mocked: this check executes no migrations.
"""
    )
