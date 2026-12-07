"""Reconcile a finished acceptance matrix with local evidence and source hashes."""

from __future__ import annotations

import argparse
import hashlib
import json
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


def read(path: Path) -> Any:
    return json.loads(path.read_text())


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--root", type=Path, default=Path("docs/acceptance-runs/2026-12-05")
    )
    parser.add_argument(
        "--documents", type=Path, default=Path("docs/development/acceptance-2026-12-05")
    )
    args = parser.parse_args()
    manifest = read(args.root / "source-snapshot.json")
    snapshot = Path(manifest["snapshot"])
    assert (snapshot / ".knowledge-acceptance-owned").is_file()
    checked = []
    for filename, expected in manifest["product_file_sha256"].items():
        category = "TEST" if "__tests__" in Path(filename).parts else "PRODUCT"
        observed = sha256(snapshot / filename)
        checked.append(
            {
                "path": filename,
                "category": category,
                "expected": expected,
                "observed": observed,
                "matches": observed == expected,
            }
        )
    differences = [item for item in checked if not item["matches"]]
    allowed = {"web/src/views/data-integration/runs/__tests__/run-manifest.browser.mjs"}
    assert all(
        item["category"] == "TEST" and item["path"] in allowed for item in differences
    ), differences
    delivered = {}
    for filename in manifest["overlays"]:
        path = Path(filename)
        files = sorted(path.rglob("*")) if path.is_dir() else [path]
        for file in files:
            if file.is_file() and "__pycache__" not in file.parts:
                delivered[str(file)] = sha256(file)
    matrix = read(args.documents / "coverage-matrix.json")
    rows = matrix["scenarios"]
    assert len({row["id"] for row in rows}) == len(rows)
    states = {"PASS", "FAIL", "BLOCKED", "NOT_RUN", "N/A"}
    missing = []
    for row in rows:
        assert row["status"] in states, row["id"]
        if row["status"] == "PASS":
            assert row.get("automation_complete"), row["id"]
            assert row.get("evidence"), row["id"]
            if row["id"].startswith("FE-"):
                assert row["assertion_coverage_complete"], row["id"]
                assert not row["unmatched_verified_candidates"], row["id"]
                assert all(
                    item.get("source_eligible") is True
                    for item in row["partial_evidence"]
                    if item["status"] == "PASS"
                ), row["id"]
        if row["status"] in {"BLOCKED", "NOT_RUN", "N/A"}:
            assert (
                row.get("limitations")
                or row.get("status_reason")
                or row.get("uncovered_assertions")
            ), row["id"]
        for evidence in row.get("evidence", []):
            assert isinstance(evidence, str), (row["id"], evidence)
            if not Path(evidence).is_file():
                missing.append({"id": row["id"], "path": evidence})
    assert not missing, missing
    counts = Counter(row["status"] for row in rows)
    metrics = matrix["metrics"]
    assert dict(counts) == metrics["scenario_status_counts"]
    applicable = len(rows) - counts["N/A"]
    assert metrics["scenario_denominator"] == applicable
    assert metrics["automation"] == {
        "numerator": sum(
            bool(row.get("automation_complete"))
            for row in rows
            if row["status"] != "N/A"
        ),
        "denominator": applicable,
    }
    assert metrics["execution"] == {
        "numerator": counts["PASS"] + counts["FAIL"],
        "denominator": applicable,
    }
    assert metrics["pass_rate"] == {
        "numerator": counts["PASS"],
        "denominator": counts["PASS"] + counts["FAIL"],
    }
    browser = [
        row for row in read(args.root / "browser-case-index.json") if row["effective"]
    ]
    identities = [
        (row["file"], row["full_title"], row["project"], row["config"])
        for row in browser
    ]
    assert len(set(identities)) == len(identities), "Duplicate effective browser result"
    for row in browser:
        execution = read(Path(row["result"]).with_name("execution.json"))
        assert isinstance(execution.get("exit_code"), int), row["result"]
        assert execution["status"] != "RUNNING", row["result"]
    audit = {
        "checked_utc": datetime.now(timezone.utc).isoformat(),
        "revision": manifest["revision"],
        "snapshot": str(snapshot),
        "snapshot_entries": len(checked),
        "product_entries": sum(item["category"] == "PRODUCT" for item in checked),
        "product_matching": sum(
            item["category"] == "PRODUCT" and item["matches"] for item in checked
        ),
        "approved_test_overlays": differences,
        "delivered_test_tool_sha256": delivered,
        "scenario_count": len(rows),
        "scenario_status_counts": dict(counts),
        "evidence_paths_checked": sum(len(row.get("evidence", [])) for row in rows),
        "effective_browser_cases": len(browser),
        "effective_browser_status_counts": dict(
            Counter(row["status"] for row in browser)
        ),
        "status": "PASS",
    }
    (args.root / "final-source-audit.json").write_text(
        json.dumps(audit, ensure_ascii=False, indent=2) + "\n"
    )
    print(
        json.dumps(
            {
                key: value
                for key, value in audit.items()
                if key not in {"delivered_test_tool_sha256", "approved_test_overlays"}
            },
            ensure_ascii=False,
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
