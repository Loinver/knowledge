"""Prove that stale source, helper drift and failed attempts cannot become PASS."""

from __future__ import annotations

import importlib.util
import json
import tempfile
from pathlib import Path
from typing import Any

from source_identity import capture, reference


def main() -> None:
    location = Path(__file__).with_name("report.py")
    spec = importlib.util.spec_from_file_location("acceptance_report", location)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    source = "e2e/acceptance/example.browser.ts"
    helper = "e2e/acceptance/example-support.ts"
    candidate: dict[str, Any] = {
        "path": source,
        "title": "test_sourced_fact",
        "full_title": "example › ADMIN › test_sourced_fact",
        "config": "supplemental.config.ts",
        "supplement_mapping": "synthetic-source-check-only",
        "source_sha256": "current",
        "required_source_identity": {
            "policy": "REPOSITORY_SOURCE_SET_V1",
            "sha256": "source-set",
        },
        "accepted_execution_sources": [{"source_sha256": "current"}],
        "required_execution_dependency_sha256": {helper: "helper-current"},
    }
    result: dict[str, Any] = {
        "file": "acceptance/example.browser.ts",
        "title": candidate["title"],
        "full_title": candidate["full_title"],
        "config": "/fixed/supplemental.config.ts",
        "status": "PASS",
        "effective": True,
        "source_identity": candidate["required_source_identity"],
        "source_identity_stable": True,
        "execution_finished": True,
        "execution_source_hashes": {source: "current", helper: "helper-current"},
    }
    checks = []
    cases = [
        ("exact_source_and_helper", result, "PASS"),
        (
            "changed_test_source",
            {
                **result,
                "execution_source_hashes": {source: "old", helper: "helper-current"},
            },
            "NOT_RUN",
        ),
        (
            "changed_helper",
            {**result, "execution_source_hashes": {source: "current", helper: "old"}},
            "NOT_RUN",
        ),
        (
            "missing_historical_hashes",
            {**result, "execution_source_hashes": {}},
            "NOT_RUN",
        ),
        (
            "failure_preserved",
            {**result, "status": "FAIL", "execution_source_hashes": {}},
            "FAIL",
        ),
    ]
    for name, outcome, expected in cases:
        observed = module.candidate_evidence(candidate, [outcome], [])
        assert len(observed) == 1 and observed[0]["status"] == expected, name
        checks.append({"name": name, "expected": expected, "status": "PASS"})
    assert not module.candidate_evidence(
        candidate, [{**result, "effective": False}], []
    )
    checks.append({"name": "superseded_result_excluded", "status": "PASS"})
    assert not module.candidate_evidence(
        candidate,
        [{**result, "full_title": "example › VIEWER › test_sourced_fact"}],
        [],
    )
    checks.append({"name": "different_role_is_not_a_match", "status": "PASS"})
    candidate["accepted_execution_sources"].append(
        {"source_sha256": "reviewed-identical-body"}
    )
    identical = {
        **result,
        "execution_source_hashes": {
            source: "reviewed-identical-body",
            helper: "helper-current",
        },
    }
    assert (
        module.candidate_evidence(candidate, [identical], [])[0]["status"] == "NOT_RUN"
    )
    checks.append(
        {
            "name": "body_equivalence_cannot_replace_full_source_identity",
            "status": "PASS",
        }
    )
    baseline = {
        key: value for key, value in candidate.items() if key != "supplement_mapping"
    }
    baseline_cases: list[tuple[str, dict[str, Any]]] = [
        ("baseline_wrong_source", {"source_sha256": "wrong"}),
        ("baseline_conflicting_source_fields", {"test_source_sha256": "wrong"}),
        (
            "baseline_wrong_dependency",
            {"required_execution_dependency_sha256": {helper: "wrong"}},
        ),
        (
            "baseline_wrong_source_set",
            {"required_source_identity": {"sha256": "wrong"}},
        ),
    ]
    for name, alteration in baseline_cases:
        changed = {**baseline, **alteration, "accepted_execution_sources": []}
        assert (
            module.candidate_evidence(changed, [result], [])[0]["status"] == "NOT_RUN"
        ), name
        checks.append({"name": name, "status": "PASS"})
    execution_cases: list[tuple[str, dict[str, Any]]] = [
        ("missing_source_set", {"source_identity": None}),
        ("source_changed_during_execution", {"source_identity_stable": False}),
        ("unfinished_execution", {"execution_finished": False}),
    ]
    for name, alteration in execution_cases:
        assert (
            module.candidate_evidence(baseline, [{**result, **alteration}], [])[0][
                "status"
            ]
            == "NOT_RUN"
        ), name
        checks.append({"name": name, "status": "PASS"})
    node_candidate = {
        **baseline,
        "path": "web/src/example.test.mjs",
        "layer": "NODE_UNIT_OR_COMPONENT",
    }
    node_result = {
        **result,
        "file": node_candidate["path"],
        "layer": "NODE_UNIT",
        "execution_source_hashes": {
            node_candidate["path"]: "current",
            helper: "helper-current",
        },
    }
    assert (
        module.candidate_evidence(node_candidate, [], [node_result])[0]["status"]
        == "PASS"
    )
    assert not module.candidate_evidence(
        node_candidate, [], [{**node_result, "file": "web/src/other.test.mjs"}]
    )
    assert (
        module.candidate_evidence(node_candidate, [], [{**node_result, "file": None}])[
            0
        ]["status"]
        == "NOT_RUN"
    )
    assert (
        module.candidate_evidence(
            {
                **node_candidate,
                "source_sha256": "wrong",
                "accepted_execution_sources": [],
            },
            [],
            [node_result],
        )[0]["status"]
        == "NOT_RUN"
    )
    checks.extend(
        {"name": name, "status": "PASS"}
        for name in [
            "node_exact_identity",
            "node_wrong_file_same_title",
            "node_tap_without_file",
            "node_wrong_source",
        ]
    )
    with tempfile.TemporaryDirectory(
        prefix="acceptance-source-selfcheck-"
    ) as directory:
        root = Path(directory)
        (root / "e2e").mkdir()
        (root / "e2e/test.ts").write_text("import './fixture'\n")
        (root / "e2e/fixture.ts").write_text("import './nested'\n")
        nested = root / "e2e/nested.ts"
        nested.write_text("export const enabled = true\n")
        config = root / "playwright.config.ts"
        config.write_text("export default {}\n")
        before = reference(capture(root))
        nested.write_text("export const enabled = false\n")
        assert reference(capture(root)) != before
        changed = reference(capture(root))
        config.write_text("export default { retries: 9 }\n")
        assert reference(capture(root)) != changed
        (root / "e2e/new-helper.ts").write_text("// newly discovered dependency\n")
        assert "e2e/new-helper.ts" in capture(root)["file_sha256"]
    checks.extend(
        {"name": name, "status": "PASS"}
        for name in [
            "transitive_fixture_drift",
            "root_config_drift",
            "source_set_addition",
        ]
    )
    print(json.dumps({"status": "PASS", "checks": checks}, indent=2))


if __name__ == "__main__":
    main()
