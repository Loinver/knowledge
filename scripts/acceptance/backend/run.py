"""Repeatable isolated pytest runner. Evidence directories are append-only."""

from __future__ import annotations

import argparse
import datetime
import hashlib
import json
import os
import re
import shutil
import signal
import subprocess
import tempfile
import time
from pathlib import Path
from typing import Any


def hashes(repo: Path) -> dict[str, str]:
    return {
        str(path.relative_to(repo)): hashlib.sha256(path.read_bytes()).hexdigest()
        for path in sorted((repo / "server/app").rglob("*.py"))
    }


def write_json(path: Path, data: Any) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")


def finish_group(process: subprocess.Popen[Any]) -> bool:
    """Terminate the pytest-owned process group even after its leader exits."""

    def exists() -> bool:
        try:
            os.killpg(process.pid, 0)
        except ProcessLookupError:
            return False
        return True

    killed = False
    if exists():
        try:
            os.killpg(process.pid, signal.SIGTERM)
        except ProcessLookupError:
            pass
        deadline = time.monotonic() + 10
        while exists() and time.monotonic() < deadline:
            process.poll()
            time.sleep(0.1)
        if exists():
            try:
                os.killpg(process.pid, signal.SIGKILL)
                killed = True
            except ProcessLookupError:
                pass
    process.wait()
    return killed


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", type=Path, default=Path.cwd())
    parser.add_argument("--evidence", type=Path, required=True)
    parser.add_argument("--label", required=True)
    parser.add_argument("--timeout", type=int, default=3600)
    parser.add_argument("pytest_args", nargs=argparse.REMAINDER)
    args = parser.parse_args()
    if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_.-]*", args.label) or args.timeout < 1:
        parser.error("label must be a safe basename; timeout must be positive")
    repo = args.repo.resolve()
    server = repo / "server"
    python = server / ".venv/bin/python"
    if not python.is_file():
        parser.error("--repo requires an existing server/.venv/bin/python")
    evidence = args.evidence.resolve() / args.label
    evidence.mkdir(parents=True, exist_ok=False)
    temp = Path(tempfile.mkdtemp(prefix="knowledge-acceptance-backend-"))
    guard = temp / "tools"
    guard.mkdir()
    for filename in ("sitecustomize.py", "acceptance_capture.py"):
        shutil.copy2(Path(__file__).parent / filename, guard / filename)
    env = {
        "PATH": str(server / ".venv/bin") + os.pathsep + os.defpath,
        "LANG": "en_US.UTF-8",
        "PYTHONDONTWRITEBYTECODE": "1",
        "PYTEST_DISABLE_PLUGIN_AUTOLOAD": "1",
        "TMPDIR": str(temp),
        "PYTHONPATH": os.pathsep.join((str(guard), str(server), str(server / "tests"))),
        "ACCEPTANCE_TEMP": str(temp),
        "ACCEPTANCE_EVIDENCE": str(evidence),
        "ACCEPTANCE_REPO": str(repo),
        "KG_ENVIRONMENT": "development",
        "KG_DATABASE_URL": "sqlite:///" + str(temp / "metadata.sqlite"),
        "KG_CREATE_TABLES_ON_STARTUP": "false",
        "KG_KNOWLEDGE_WORKERS_ENABLED": "false",
        "KG_ALLOW_PUBLIC_REGISTRATION": "false",
        "KG_EXPOSE_RESET_TOKEN": "false",
        "KG_LLM_BASE_URL": "",
        "KG_LLM_API_KEY": "",
        "KG_LLM_MODEL": "",
        "KG_EMBEDDING_BASE_URL": "",
        "KG_EMBEDDING_API_KEY": "",
        "KG_EMBEDDING_MODEL": "",
    }
    before = hashes(repo)
    write_json(evidence / "source-hashes-before.json", before)
    write_json(
        evidence / "tool-hashes.json",
        {
            path.name: hashlib.sha256(path.read_bytes()).hexdigest()
            for path in guard.iterdir()
        },
    )
    probe = """import json,sys,socket,sqlite3
from pathlib import Path
assert 'app.core.config' not in sys.modules
from app.core.config import Settings
checks={'lazy_config':Settings.model_config['env_file'] is None}
for name, action in [('dotenv',lambda:Path('.env').read_text()),
 ('outside_database',lambda:sqlite3.connect('/acceptance-must-not-create.sqlite')),
 ('network',lambda:socket.create_connection(('127.0.0.1',9)))]:
 try: action()
 except PermissionError: checks[name]=True
 else: checks[name]=False
print(json.dumps(checks));assert all(checks.values())
"""
    probe_result = subprocess.run(
        [str(python), "-c", probe],
        cwd=server,
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )
    (evidence / "probe.log").write_text(probe_result.stdout + probe_result.stderr)
    if probe_result.returncode:
        write_json(
            evidence / "command.json",
            {
                "classification": "SAFETY_PROBE_FAILED",
                "exit_code": probe_result.returncode,
            },
        )
        return probe_result.returncode
    extra = args.pytest_args[1:] if args.pytest_args[:1] == ["--"] else args.pytest_args
    command = [
        str(python),
        "-m",
        "pytest",
        "-p",
        "acceptance_capture",
        "-o",
        "cache_dir=" + str(temp / "cache"),
        "--basetemp=" + str(temp / "pytest"),
        "--junitxml=" + str(evidence / "junit.xml"),
        *extra,
    ]
    started = datetime.datetime.now(datetime.UTC).isoformat()
    clock = time.monotonic()
    timed_out = False
    interrupted: int | None = None
    process: subprocess.Popen[Any] | None = None

    def stop(signum: int, _frame: object) -> None:
        nonlocal interrupted
        interrupted = signum
        if process is not None:
            try:
                os.killpg(process.pid, signal.SIGTERM)
            except ProcessLookupError:
                pass

    previous = {
        sig: signal.signal(sig, stop) for sig in (signal.SIGINT, signal.SIGTERM)
    }
    with (evidence / "pytest.log").open("w") as log:
        process = subprocess.Popen(
            command,
            cwd=server,
            env=env,
            stdout=log,
            stderr=subprocess.STDOUT,
            start_new_session=True,
        )
        if interrupted:
            stop(interrupted, None)
        while process.poll() is None and not interrupted:
            write_json(
                evidence / "heartbeat.json",
                {
                    "pid": process.pid,
                    "checked_utc": datetime.datetime.now(datetime.UTC).isoformat(),
                    "elapsed_seconds": round(time.monotonic() - clock, 1),
                },
            )
            if time.monotonic() - clock > args.timeout:
                timed_out = True
                if (evidence / "stack-ready").exists():
                    os.kill(process.pid, signal.SIGUSR1)
                    time.sleep(1)
                process.send_signal(signal.SIGINT)
                try:
                    process.wait(timeout=15)
                except subprocess.TimeoutExpired:
                    pass
                break
            time.sleep(1)
        sigkill_sent = finish_group(process)
        exit_code = 128 + interrupted if interrupted else int(process.returncode)
    for sig, handler in previous.items():
        signal.signal(sig, handler)
    after = hashes(repo)
    write_json(evidence / "source-hashes-after.json", after)
    drift = [
        key for key in set(before) | set(after) if before.get(key) != after.get(key)
    ]
    classification = (
        "INTERRUPTED"
        if interrupted
        else "TIMEOUT"
        if timed_out
        else "SOURCE_DRIFT"
        if drift
        else {
            0: "PASS",
            1: "TEST_FAILURE",
            2: "INTERRUPTED_OR_COLLECTION_ERROR",
            3: "INTERNAL_ERROR",
            4: "USAGE_ERROR",
            5: "NO_TESTS",
        }.get(exit_code, "PROCESS_FAILURE")
    )
    result = {
        "label": args.label,
        "command": command,
        "cwd": str(server),
        "started_utc": started,
        "ended_utc": datetime.datetime.now(datetime.UTC).isoformat(),
        "duration_seconds": round(time.monotonic() - clock, 3),
        "pytest_exit_code": exit_code,
        "exit_code": 124 if timed_out else 72 if drift else exit_code,
        "classification": classification,
        "source_drift": drift,
        "temp_root": str(temp),
        "termination_signal": interrupted,
        "process_group_sigkill_sent": sigkill_sent,
        "environment_policy": "clean allowlist; no inherited credentials, dotenv or real network",
        "safety_probe_exit_code": probe_result.returncode,
    }
    write_json(evidence / "command.json", result)
    print(
        json.dumps(
            {
                key: result[key]
                for key in ("label", "exit_code", "classification", "duration_seconds")
            }
        )
    )
    return result["exit_code"]


if __name__ == "__main__":
    raise SystemExit(main())
