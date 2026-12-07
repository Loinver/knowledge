"""Collect and execute all existing browser entry points, without retries or CI edits."""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

SUITES = [
    ("default", "playwright.config.ts"),
    ("knowledge-ai-protocol", "e2e/knowledge-ai.config.ts"),
    ("ontology-modeling-protocol", "e2e/ontology-modeling.config.ts"),
    ("governance", "e2e/governance-redesign.config.ts"),
    ("browser-session", "e2e/browser-session.config.ts"),
    ("browser-session-rollback", "e2e/browser-session.config.ts"),
    (
        "run-manifest",
        "web/src/views/data-integration/runs/__tests__/playwright.config.mjs",
    ),
    ("design-visual", "e2e/design-system-visual.config.ts"),
    ("interaction-visual", "e2e/interaction-unification.visual.config.ts"),
]


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", default="docs/acceptance-runs/2026-12-05")
    parser.add_argument("--collect-only", action="store_true")
    parser.add_argument(
        "--suite", action="append", choices=[name for name, _ in SUITES]
    )
    args = parser.parse_args()
    root = Path(args.root).resolve()
    root.mkdir(parents=True, exist_ok=True)
    selected = [
        (name, config)
        for name, config in SUITES
        if not args.suite or name in args.suite
    ]
    if not args.collect_only:
        conflicts = [
            str(root / ("browser-" + name))
            for name, _ in selected
            if (root / ("browser-" + name)).exists()
        ]
        if conflicts:
            raise SystemExit(
                "Refusing to overwrite prior runs: " + ", ".join(conflicts)
            )
    collection = Path(tempfile.mkdtemp(prefix="selection-", dir=root))
    outcomes: list[dict[str, object]] = []
    for name, config in selected:
        env = os.environ.copy()
        for key in (
            "KG_E2E_TEMP_DIR",
            "KG_GOVERNANCE_TEST_DIR",
            "KG_DESIGN_SOURCE_DIR",
            "KG_ACCEPTANCE_TEMP_DIR",
        ):
            env.pop(key, None)
        if name in {"design-visual", "interaction-visual"}:
            env["KG_DESIGN_PHASE"] = "before"
            env["KG_DESIGN_EVIDENCE_DIR"] = str(root / (name + "-captures"))
        if name == "browser-session-rollback":
            env["KG_E2E_SESSION_ROLLBACK"] = "1"
        else:
            env.pop("KG_E2E_SESSION_ROLLBACK", None)
        # Invoke the already installed CLI directly. pnpm's auto-install check
        # must not mutate a dependency directory shared with a source snapshot.
        base = [
            "node",
            "node_modules/@playwright/test/cli.js",
            "test",
            f"--config={config}",
        ]
        listed = subprocess.run(
            [*base, "--list", "--reporter=json"],
            capture_output=True,
            text=True,
            check=False,
            env=env,
        )
        (collection / f"{name}.json").write_text(listed.stdout)
        (collection / f"{name}.stderr.log").write_text(listed.stderr)
        record: dict[str, object] = {
            "suite": name,
            "config": config,
            "collection_exit_code": listed.returncode,
            "selection": str(collection / f"{name}.json"),
        }
        if listed.returncode != 0:
            record["status"] = "BLOCKED"
        elif not args.collect_only:
            label = "browser-" + name
            command = [
                sys.executable,
                "scripts/acceptance/run-command.py",
                "--root",
                str(root),
                "--label",
                label,
                "--",
                *base,
                f"--output={root / label / 'output'}",
                "--reporter=list,json",
                "--retries=0",
            ]
            result = subprocess.run(command, check=False, env=env)
            execution = json.loads((root / label / "execution.json").read_text())
            record.update(
                exit_code=result.returncode,
                status=execution["status"],
                classification=execution.get("classification"),
            )
        else:
            record["status"] = "NOT_RUN"
        outcomes.append(record)
        suffix = "-" + "-".join(args.suite) if args.suite else ""
        (
            root
            / (
                ("collection-index" if args.collect_only else "browser-index")
                + suffix
                + ".json"
            )
        ).write_text(json.dumps(outcomes, indent=2))
    allowed = {"NOT_RUN"} if args.collect_only else {"PASS"}
    return int(any(item["status"] not in allowed for item in outcomes))


if __name__ == "__main__":
    raise SystemExit(main())
