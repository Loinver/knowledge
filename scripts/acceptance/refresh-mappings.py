"""Refresh source witnesses without inventing or expanding manual coverage claims."""

from __future__ import annotations

import hashlib
import json
import re
import subprocess
from pathlib import Path
from typing import Any

from source_identity import capture, reference

ROOT = Path("docs/acceptance-runs/2026-12-05")


def read(path: Path) -> Any:
    return json.loads(path.read_text())


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def extract(paths: list[str]) -> list[dict[str, Any]]:
    return json.loads(
        subprocess.check_output(
            ["node", "scripts/acceptance/extract-test-assertions.mjs", *paths],
            text=True,
        )
    )


def match(rows: list[dict[str, Any]], path: str, title: str) -> list[dict[str, Any]]:
    return [
        row
        for row in rows
        if row["path"] == path
        and (
            row["title"] == title
            or row.get("title_pattern")
            and re.fullmatch(row["title_pattern"], title)
        )
    ]


def main() -> None:
    snapshot = Path(read(ROOT / "source-snapshot.json")["snapshot"])
    assert (snapshot / ".knowledge-acceptance-owned").is_file()
    identity = capture(snapshot)
    current = extract(
        [
            str(path)
            for path in sorted(Path("e2e/acceptance").glob("*-coverage.browser.ts"))
        ]
    )
    (ROOT / "supplemental-source-assertions.json").write_text(
        json.dumps(current, indent=2) + "\n"
    )
    archives = read(ROOT / "test-source-archive-index.json")
    archived = extract(
        [item["archive"] for item in archives if item["source"].endswith(".browser.ts")]
    )
    archive_names = {item["archive"]: item for item in archives}
    for row in archived:
        item = archive_names[row["path"]]
        assert row["source_sha256"] == item["sha256"]
        row["archive"] = row["path"]
        row["path"] = item["source"]
    (ROOT / "archived-test-assertions.json").write_text(
        json.dumps(archived, indent=2) + "\n"
    )
    changed = 0
    for mapping in sorted(Path("e2e/acceptance").glob("*-coverage-mapping.json")):
        document = read(mapping)
        for scenario in document["scenarios"]:
            for candidate in scenario["candidate_tests"]:
                path = Path(candidate["path"])
                if not str(path).startswith("e2e/acceptance/"):
                    continue
                observed = digest(path)
                rows = match(current, str(path), candidate["title"])
                if len(rows) != 1:
                    # ENTRY_CASES generates titles through a helper. Its existing
                    # reviewed witnesses are retained only if the entire file matches.
                    assert not rows and candidate.get("source_sha256") == observed, (
                        path,
                        candidate["title"],
                    )
                else:
                    witness = rows[0]
                    candidate["assertion_evidence"] = witness["assertion_evidence"]
                    candidate["line"] = witness["line"]
                    candidate["source_range"] = [witness["line"], witness["end_line"]]
                    candidate["test_body_sha256"] = witness["test_body_sha256"]
                    candidate["common_source_sha256"] = witness["common_source_sha256"]
                candidate["source_sha256"] = observed
                if "test_source_sha256" in candidate:
                    candidate["test_source_sha256"] = observed
                candidate["accepted_execution_sources"] = [
                    {
                        "source_sha256": observed,
                        "method": "EXACT_FILE",
                    }
                ]
                if rows:
                    for old in match(archived, str(path), candidate["title"]):
                        if old["source_sha256"] == observed:
                            continue
                        if all(
                            old[key] == rows[0][key]
                            for key in ("test_body_sha256", "common_source_sha256")
                        ):
                            candidate["accepted_execution_sources"].append(
                                {
                                    "source_sha256": old["source_sha256"],
                                    "method": "IDENTICAL_TEST_BODY_AND_COMMON_SOURCE",
                                    "archive": old["archive"],
                                    "test_body_sha256": old["test_body_sha256"],
                                    "common_source_sha256": old["common_source_sha256"],
                                }
                            )
                assert identity["file_sha256"].get(str(path)) == observed, (
                    "Sync owned tests to the frozen snapshot before refreshing",
                    path,
                )
                candidate["required_source_identity"] = reference(identity)
                candidate.pop("required_execution_dependency_sha256", None)
                changed += 1
        mapping.write_text(json.dumps(document, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps({"updated_candidates": changed, "coverage_claims_changed": False}))


if __name__ == "__main__":
    main()
