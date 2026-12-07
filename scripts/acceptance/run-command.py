"""Run a bounded acceptance command and retain its exit code without recording secrets."""

from __future__ import annotations

import argparse
import json
import os
import re
import signal
import subprocess
import time
from pathlib import Path

from source_identity import capture, reference


def group_exists(group: int) -> bool:
    try:
        os.killpg(group, 0)
    except ProcessLookupError:
        return False
    return True


def finish_group(child: subprocess.Popen[bytes]) -> dict[str, bool]:
    """Reap the leader and terminate its own session's remaining descendants."""
    present = group_exists(child.pid)
    killed = False
    if present:
        try:
            os.killpg(child.pid, signal.SIGTERM)
        except ProcessLookupError:
            pass
        deadline = time.monotonic() + 10
        while group_exists(child.pid) and time.monotonic() < deadline:
            # Reaping the leader does not imply that its process group is gone.
            child.poll()
            time.sleep(0.1)
        if group_exists(child.pid):
            try:
                os.killpg(child.pid, signal.SIGKILL)
                killed = True
            except ProcessLookupError:
                pass
    child.wait()
    return {"remaining_group_observed": present, "sigkill_sent": killed}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--label", required=True)
    parser.add_argument("--root", default="docs/acceptance-runs/2026-12-05")
    parser.add_argument("command", nargs=argparse.REMAINDER)
    args = parser.parse_args()
    if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_.-]*", args.label):
        parser.error("label must be a single safe directory name")
    command = args.command[1:] if args.command[:1] == ["--"] else args.command
    if not command:
        parser.error("a command is required")
    root = Path(args.root).resolve()
    root.mkdir(parents=True, exist_ok=True)
    target = root / args.label
    target.mkdir(exist_ok=False)
    if command[:2] == ["node", "--test"] and not any(
        item.startswith("--test-reporter") for item in command
    ):
        command[2:2] = [
            "--test-reporter=tap",
            "--test-reporter-destination=stdout",
            "--test-reporter="
            + str(Path(__file__).with_name("node-evidence-reporter.mjs").resolve()),
            "--test-reporter-destination=" + str(target / "node-test-events.jsonl"),
        ]
    env = os.environ.copy()
    for key in (
        "KG_E2E_TEMP_DIR",
        "KG_GOVERNANCE_TEST_DIR",
        "KG_DESIGN_SOURCE_DIR",
        "KG_ACCEPTANCE_TEMP_DIR",
        "KG_ACCEPTANCE_EVIDENCE_DIR",
    ):
        env.pop(key, None)
    # Never print environment values. Every Playwright project also isolates its DB.
    for key in (
        "LLM_BASE_URL",
        "LLM_API_KEY",
        "LLM_MODEL",
        "EMBEDDING_BASE_URL",
        "EMBEDDING_API_KEY",
        "EMBEDDING_MODEL",
    ):
        env["KG_" + key] = ""
    env["PLAYWRIGHT_JSON_OUTPUT_FILE"] = str(target / "results.json")
    env["PLAYWRIGHT_JUNIT_OUTPUT_FILE"] = str(target / "results.xml")
    env["NO_PROXY"] = "127.0.0.1,localhost"
    env["no_proxy"] = "127.0.0.1,localhost"
    started = time.time()
    record = {
        "command": command,
        "cwd": str(Path.cwd()),
        "started_at_epoch": started,
        "status": "RUNNING",
        "log": str(target / "command.log"),
    }
    snapshot = Path.cwd() / ".knowledge-acceptance-owned"
    if snapshot.is_file():
        owned = json.loads(snapshot.read_text())
        record["source_revision"] = owned.get("revision")
        record["source_snapshot"] = str(Path.cwd())
        identity = capture(Path.cwd())
        record["source_identity"] = reference(identity)
        record["source_identity_manifest"] = str(target / "source-identity.json")
        (target / "source-identity.json").write_text(json.dumps(identity, indent=2))
        record["test_overlay_sha256"] = identity["file_sha256"]
        source_archive = target / "test-sources"
        source_archive.mkdir()
        for filename, digest in record["test_overlay_sha256"].items():
            (source_archive / digest).write_bytes(Path(filename).read_bytes())
        record["test_source_archive"] = str(source_archive)
    (target / "execution.json").write_text(json.dumps(record, indent=2))
    with (target / "command.log").open("w") as log:
        child: subprocess.Popen[bytes] | None = None
        interrupted: int | None = None
        cleanup_errors: list[str] = []

        def stop(signum: int, _frame: object) -> None:
            nonlocal interrupted
            interrupted = signum
            if child is not None:
                try:
                    os.killpg(child.pid, signal.SIGTERM)
                except ProcessLookupError:
                    pass
                except OSError as error:
                    cleanup_errors.append(f"signal: {type(error).__name__}: {error}")

        previous = {
            sig: signal.signal(sig, stop) for sig in (signal.SIGINT, signal.SIGTERM)
        }
        try:
            child = subprocess.Popen(
                command,
                env=env,
                stdout=log,
                stderr=subprocess.STDOUT,
                start_new_session=True,
            )
            record["process_group"] = child.pid
            if interrupted:
                os.killpg(child.pid, signal.SIGTERM)
            while child.poll() is None and not interrupted:
                try:
                    child.wait(timeout=1)
                except subprocess.TimeoutExpired:
                    pass
            record["process_group_cleanup"] = finish_group(child)
            code = 128 + interrupted if interrupted else int(child.returncode)
        except OSError as error:
            log.write(str(error))
            cleanup_errors.append(f"execution/cleanup: {type(error).__name__}: {error}")
            code = 128 + interrupted if interrupted else 127
        finally:
            for sig, handler in previous.items():
                signal.signal(sig, handler)
        if interrupted:
            record["termination_signal"] = interrupted
            record["classification"] = "INTERRUPTED_NOT_A_BUSINESS_FAILURE"
        if cleanup_errors:
            record["cleanup_errors"] = cleanup_errors
            record["requires_environment_reconciliation"] = True
    record.update(
        exit_code=code,
        duration_seconds=round(time.time() - started, 3),
        status="NOT_RUN" if interrupted else "PASS" if code == 0 else "FAIL",
    )
    if snapshot.is_file():
        record["source_identity_after"] = reference(capture(Path.cwd()))
        record["source_identity_stable"] = (
            record["source_identity_after"] == record["source_identity"]
        )
    (target / "execution.json").write_text(json.dumps(record, indent=2))
    print(
        json.dumps(
            {
                key: value
                for key, value in record.items()
                if key != "test_overlay_sha256"
            },
            indent=2,
        )
    )
    return code


if __name__ == "__main__":
    raise SystemExit(main())
