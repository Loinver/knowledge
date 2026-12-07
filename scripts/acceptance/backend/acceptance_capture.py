"""Capture exact pytest nodeids without shadowing pytest's built-in capture plugin."""

from __future__ import annotations

import faulthandler
import hashlib
import inspect
import json
import os
import signal
import sys
from pathlib import Path
from typing import IO, Any

import pytest

ROOT = Path(os.environ["ACCEPTANCE_EVIDENCE"])
REPO = Path(os.environ["ACCEPTANCE_REPO"]).resolve()
stack_stream: IO[str] | None = None


def pytest_configure(config: pytest.Config) -> None:
    global stack_stream
    stack_stream = (ROOT / "stack.log").open("a")
    if hasattr(signal, "SIGUSR1"):
        faulthandler.register(signal.SIGUSR1, file=stack_stream, all_threads=True)
        (ROOT / "stack-ready").write_text("SIGUSR1 captures only this pytest PID\n")


def pytest_collection_finish(session: pytest.Session) -> None:
    items = [
        {
            "nodeid": item.nodeid,
            "fixtures": item.fixturenames,
            "doc": inspect.getdoc(getattr(item, "obj", None)),
            "line": item.location[1] + 1,
        }
        for item in session.items
    ]
    (ROOT / "collection.json").write_text(
        json.dumps(items, ensure_ascii=False, indent=2) + "\n"
    )
    loaded = []
    for name, module in list(sys.modules.items()):
        filename = getattr(module, "__file__", None)
        if name.startswith("app.") and filename:
            path = Path(filename).resolve()
            if path.is_relative_to(REPO):
                loaded.append(
                    {
                        "module": name,
                        "file": str(path),
                        "file_sha256_at_collection": hashlib.sha256(
                            path.read_bytes()
                        ).hexdigest(),
                    }
                )
    (ROOT / "imported-modules.json").write_text(json.dumps(loaded, indent=2) + "\n")


def pytest_runtest_logreport(report: Any) -> None:
    row = {
        "nodeid": report.nodeid,
        "when": report.when,
        "outcome": report.outcome,
        "duration": report.duration,
        "wasxfail": getattr(report, "wasxfail", None),
    }
    if report.failed or report.skipped:
        row["details"] = str(report.longrepr)
    with (ROOT / "outcomes.jsonl").open("a") as stream:
        stream.write(json.dumps(row, ensure_ascii=False) + "\n")


def pytest_unconfigure(config: pytest.Config) -> None:
    if stack_stream is not None:
        if hasattr(signal, "SIGUSR1"):
            faulthandler.unregister(signal.SIGUSR1)
        stack_stream.close()
