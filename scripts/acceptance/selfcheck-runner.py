"""Exercise cancellation with a TERM-resistant grandchild in an owned temp tree."""

from __future__ import annotations

import argparse
import json
import os
import signal
import subprocess
import sys
import tempfile
import time
from pathlib import Path


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    if args.output.exists():
        raise SystemExit("Refusing to replace an existing self-check")
    root = Path(tempfile.mkdtemp(prefix="knowledge-acceptance-runner-check-"))
    runner = Path(__file__).with_name("run-command.py").resolve()
    base = [sys.executable, str(runner), "--root", str(root)]
    success = subprocess.run(
        [*base, "--label", "success", "--", sys.executable, "-c", "pass"],
        capture_output=True,
        check=False,
    )
    assert success.returncode == 0
    collision = subprocess.run(
        [*base, "--label", "success", "--", sys.executable, "-c", "pass"],
        capture_output=True,
        check=False,
    )
    assert collision.returncode != 0
    ready = root / "ready.json"
    descendant = (
        "import os,signal,sys,time; from pathlib import Path; "
        "signal.signal(signal.SIGTERM,signal.SIG_IGN); "
        "Path(sys.argv[1]).write_text(str(os.getpid())); time.sleep(120)"
    )
    child = (
        "import json,os,subprocess,sys,time; from pathlib import Path; "
        f"subprocess.Popen([sys.executable,'-c',{descendant!r},sys.argv[1]+'.pid']); "
        "Path(sys.argv[1]).write_text(json.dumps({'leader':os.getpid()})); time.sleep(120)"
    )
    process = subprocess.Popen(
        [*base, "--label", "cancel", "--", sys.executable, "-c", child, str(ready)],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        start_new_session=True,
    )
    leader: int | None = None
    try:
        deadline = time.monotonic() + 10
        while not Path(str(ready) + ".pid").is_file():
            assert time.monotonic() < deadline, "grandchild never became ready"
            time.sleep(0.05)
        leader = json.loads(ready.read_text())["leader"]
        grandchild = int(Path(str(ready) + ".pid").read_text())
        process.send_signal(signal.SIGTERM)
        process.communicate(timeout=25)
        record = json.loads((root / "cancel/execution.json").read_text())
        assert process.returncode == 143
        assert record["status"] == "NOT_RUN"
        assert record["process_group_cleanup"]["sigkill_sent"] is True
        # Signal zero only checks this self-created PID; no system-wide process
        # inspection or access outside the sandbox is necessary.
        absent = False
        deadline = time.monotonic() + 3
        while time.monotonic() < deadline:
            try:
                os.kill(grandchild, 0)
            except ProcessLookupError:
                absent = True
                break
            time.sleep(0.05)
        assert absent, "owned grandchild still exists after group cleanup"
        result = {
            "status": "PASS",
            "root": str(root),
            "success_exit": success.returncode,
            "duplicate_exit": collision.returncode,
            "cancel_exit": process.returncode,
            "cancel_execution": record,
            "grandchild_running": False,
        }
        args.output.parent.mkdir(parents=True, exist_ok=True)
        with args.output.open("x") as stream:
            json.dump(result, stream, indent=2)
        print(json.dumps(result, indent=2))
    finally:
        if leader is not None:
            try:
                os.killpg(leader, signal.SIGKILL)
            except ProcessLookupError:
                pass
        if process.poll() is None:
            process.kill()
            process.wait()


if __name__ == "__main__":
    main()
