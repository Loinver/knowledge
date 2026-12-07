"""Run real Node events and verify source archives without starting services."""

from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
import tempfile
from pathlib import Path

from source_identity import capture, digest, reference


def main() -> None:
    runner = Path(__file__).with_name("run-command.py").resolve()
    spec = importlib.util.spec_from_file_location(
        "report", runner.with_name("report.py")
    )
    assert spec and spec.loader
    report = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(report)
    with tempfile.TemporaryDirectory(prefix="knowledge-source-capture-") as directory:
        root = Path(directory)
        (root / ".knowledge-acceptance-owned").write_text(
            '{"revision":"synthetic-tool-selfcheck"}'
        )
        (root / "web/src").mkdir(parents=True)
        for name in ("first", "second"):
            (root / f"web/src/{name}.test.mjs").write_text(
                "import test from 'node:test'; import assert from 'node:assert/strict';\n"
                "test('same title', () => assert.equal(2 + 3, 5));\n"
            )
        evidence = root / "evidence"
        process = subprocess.run(
            [
                sys.executable,
                str(runner),
                "--root",
                str(evidence),
                "--label",
                "node",
                "--",
                "node",
                "--test",
                "web/src/first.test.mjs",
                "web/src/second.test.mjs",
            ],
            cwd=root,
            capture_output=True,
            text=True,
            check=False,
        )
        assert process.returncode == 0, process.stderr
        run = json.loads((evidence / "node/execution.json").read_text())
        assert run["source_identity_stable"] is True
        identity = json.loads((evidence / "node/source-identity.json").read_text())
        assert run["source_identity"] == reference(capture(root))
        for name, expected in identity["file_sha256"].items():
            assert digest(evidence / "node/test-sources" / expected) == expected, name
        outcomes = report.unit_results(evidence)
        assert len(outcomes) == 2
        assert {item["file"] for item in outcomes} == {
            "web/src/first.test.mjs",
            "web/src/second.test.mjs",
        }
        candidate = {
            "path": "web/src/first.test.mjs",
            "title": "same title",
            "layer": "NODE_UNIT_OR_COMPONENT",
            "source_sha256": digest(root / "web/src/first.test.mjs"),
            "required_source_identity": reference(identity),
        }
        assert report.candidate_evidence(candidate, [], outcomes)[0]["status"] == "PASS"
        (root / "web/src/helper.mjs").write_text("export const drift = true\n")
        candidate["required_source_identity"] = reference(capture(root))
        assert (
            report.candidate_evidence(candidate, [], outcomes)[0]["status"] == "NOT_RUN"
        )
        print(
            json.dumps(
                {
                    "status": "PASS",
                    "checks": [
                        "finished Node process exit 0",
                        "same title disambiguated by event source",
                        "all archived hashes equal runtime manifest",
                        "pre/post source stable",
                        "exact source accepted",
                        "later dependency drift rejected",
                    ],
                },
                indent=2,
            )
        )


if __name__ == "__main__":
    main()
