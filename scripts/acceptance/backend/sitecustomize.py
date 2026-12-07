"""Acceptance-only process fence; never eagerly imports application modules."""

from __future__ import annotations

import importlib.abc
import importlib.machinery
import json
import os
import socket
import subprocess
import sys
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, unquote

ROOT = Path(os.environ["ACCEPTANCE_TEMP"]).resolve()
EVIDENCE = Path(os.environ["ACCEPTANCE_EVIDENCE"]).resolve()
GUARD = str(Path(__file__).resolve().parent)


def record(kind: str, **details: object) -> None:
    with (EVIDENCE / "safety.jsonl").open("a") as stream:
        stream.write(json.dumps({"pid": os.getpid(), "kind": kind, **details}) + "\n")


def audit(event: str, args: tuple[Any, ...]) -> None:
    if event == "open" and isinstance(args[0], (str, bytes, os.PathLike)):
        path = Path(os.fsdecode(args[0]))
        if (
            path.name == ".env"
            or path.name.startswith(".env.")
            or any(part in {".ssh", ".aws", ".gnupg"} for part in path.parts)
        ):
            record("blocked_secret_file", filename=path.name)
            raise PermissionError("Acceptance prohibits dotenv or credential reads")
    if event == "sqlite3.connect":
        database = os.fsdecode(args[0])
        if database.startswith("file:"):
            body, _, query = database[5:].partition("?")
            if parse_qs(query).get("mode") == ["memory"]:
                database = ":memory:"
            else:
                database = unquote(body)
        if database in {":memory:", ""}:
            record("sqlite_memory")
        else:
            path = Path(database).resolve()
            if not path.is_relative_to(ROOT):
                record("blocked_database", filename=path.name)
                raise PermissionError("Acceptance SQLite must be in its temp root")
            record("sqlite_connect", database=str(path))
    if event == "socket.connect" and args[0].family in {
        socket.AF_INET,
        socket.AF_INET6,
    }:
        record("blocked_network", family=int(args[0].family))
        raise PermissionError("Acceptance prohibits real network connections")


class ConfigLoader(importlib.abc.Loader):
    def __init__(self, original: Any) -> None:
        self.original = original

    def create_module(self, spec: Any) -> Any:
        create = getattr(self.original, "create_module", None)
        return create(spec) if create else None

    def exec_module(self, module: Any) -> None:
        self.original.exec_module(module)
        module.Settings.model_config["env_file"] = None
        record("dotenv_disabled_on_explicit_config_import")


class ConfigFinder(importlib.abc.MetaPathFinder):
    def find_spec(self, fullname: str, path: Any, target: Any = None) -> Any:
        if fullname != "app.core.config":
            return None
        spec = importlib.machinery.PathFinder.find_spec(fullname, path, target)
        if spec is not None and spec.loader is not None:
            spec.loader = ConfigLoader(spec.loader)
        return spec


sys.addaudithook(audit)
sys.meta_path.insert(0, ConfigFinder())
record("guard_loaded", config_import_policy="lazy")
OriginalPopen = subprocess.Popen


class GuardedPopen(OriginalPopen):
    def __init__(self, *args: Any, **kwargs: Any) -> None:
        child = dict(kwargs.get("env") or os.environ)
        for name in ("ACCEPTANCE_TEMP", "ACCEPTANCE_EVIDENCE", "ACCEPTANCE_REPO"):
            child[name] = os.environ[name]
        child["PYTHONPATH"] = os.pathsep.join((GUARD, child.get("PYTHONPATH", "")))
        child["PYTHONDONTWRITEBYTECODE"] = "1"
        kwargs["env"] = child
        super().__init__(*args, **kwargs)


subprocess.Popen = GuardedPopen
