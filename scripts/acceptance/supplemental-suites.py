"""Collect and serially execute the acceptance supplements in isolated services."""

from __future__ import annotations

import argparse
import json
import os
import socket
import subprocess
import sys
import tempfile
from pathlib import Path

SUITES: dict[str, list[str]] = {
    name: [
        "--config=e2e/acceptance/supplemental.config.ts",
        f"e2e/acceptance/{name}-coverage.browser.ts",
    ]
    for name in (
        "workspace-role",
        "entry",
        "account",
        "semantic-asset",
        "graph",
        "integration",
        "document",
        "governance",
        "ontology",
    )
}
SUITES.update(
    {
        "dashboard": ["--config=e2e/acceptance/dashboard-coverage.config.ts"],
        "registration-disabled": ["--config=e2e/acceptance/account-variants.config.ts"],
        "development-reset": ["--config=e2e/acceptance/account-variants.config.ts"],
        "account-https": ["--config=e2e/acceptance/account-https.config.ts"],
    }
)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", required=True)
    parser.add_argument("--label-prefix", required=True)
    parser.add_argument("--suite", action="append", choices=SUITES, required=True)
    parser.add_argument("--collect-only", action="store_true")
    args = parser.parse_args()
    root = Path(args.root).resolve()
    root.mkdir(parents=True, exist_ok=True)
    if len(args.suite) != len(set(args.suite)):
        raise SystemExit("Duplicate suite selection is not allowed")
    for name in args.suite:
        if (root / f"{args.label_prefix}-{name}").exists():
            raise SystemExit(f"Refusing to overwrite {name}")
    index = root / f"{args.label_prefix}-index.json"
    if index.exists():
        raise SystemExit(f"Refusing to overwrite {index}")
    collection = Path(tempfile.mkdtemp(prefix="selection-", dir=root))
    records: list[dict[str, object]] = []
    environment_blocker: str | None = None
    for name in args.suite:
        env = os.environ.copy()
        for key in (
            "KG_E2E_TEMP_DIR",
            "KG_ACCEPTANCE_TEMP_DIR",
            "KG_GOVERNANCE_TEST_DIR",
            "KG_DESIGN_SOURCE_DIR",
            "KG_DASHBOARD_COVERAGE_DIRECTORY",
            "KG_ACCEPTANCE_ACCOUNT_VARIANT",
            "KG_E2E_SESSION_ROLLBACK",
        ):
            env.pop(key, None)
        if name in {"registration-disabled", "development-reset"}:
            env["KG_ACCEPTANCE_ACCOUNT_VARIANT"] = name
        command = [
            "node",
            "node_modules/@playwright/test/cli.js",
            "test",
            *SUITES[name],
        ]
        listed = subprocess.run(
            [*command, "--list", "--reporter=json"],
            env=env,
            capture_output=True,
            text=True,
            check=False,
        )
        selection = collection / f"{name}.json"
        selection.write_text(listed.stdout)
        selection.with_suffix(".stderr.log").write_text(listed.stderr)
        record: dict[str, object] = {
            "suite": name,
            "selection": str(selection),
            "collection_exit_code": listed.returncode,
            "status": "BLOCKED" if listed.returncode else "NOT_RUN",
        }
        if listed.returncode == 0 and not args.collect_only and not environment_blocker:
            for port in (8123, 5199):
                with socket.socket() as probe:
                    probe.settimeout(0.5)
                    if probe.connect_ex(("127.0.0.1", port)) == 0:
                        environment_blocker = f"Required isolated port {port} is occupied; no service was reused or killed"
                        break
        if environment_blocker:
            record.update(status="BLOCKED", reason=environment_blocker)
        elif listed.returncode == 0 and not args.collect_only:
            label = f"{args.label_prefix}-{name}"
            result = subprocess.run(
                [
                    sys.executable,
                    str(Path(__file__).with_name("run-command.py")),
                    "--root",
                    str(root),
                    "--label",
                    label,
                    "--",
                    *command,
                    "--reporter=line,json",
                    "--retries=0",
                    f"--output={root / label / 'output'}",
                ],
                env=env,
                check=False,
            )
            execution = root / label / "execution.json"
            data = json.loads(execution.read_text())
            record.update(
                exit_code=result.returncode,
                status=data["status"],
                execution=str(execution),
            )
            if data.get("termination_signal") or data.get(
                "requires_environment_reconciliation"
            ):
                environment_blocker = "Previous run was interrupted or cleanup failed; reconcile owned services before continuing"
        records.append(record)
        index.write_text(json.dumps(records, ensure_ascii=False, indent=2) + "\n")
        print(json.dumps(record), flush=True)
    allowed = {"NOT_RUN"} if args.collect_only else {"PASS"}
    return int(any(record["status"] not in allowed for record in records))


if __name__ == "__main__":
    raise SystemExit(main())
