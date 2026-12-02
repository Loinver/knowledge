from __future__ import annotations

import importlib.util
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parents[2] / "scripts"
MODULE_SPEC = importlib.util.spec_from_file_location(
    "check_python_licenses", SCRIPTS / "check_python_licenses.py"
)
assert MODULE_SPEC is not None and MODULE_SPEC.loader is not None
LICENSE_GATE = importlib.util.module_from_spec(MODULE_SPEC)
MODULE_SPEC.loader.exec_module(LICENSE_GATE)
validate_license_report = LICENSE_GATE.validate_license_report

MPL_TROVE = "Mozilla Public License 2.0 (MPL 2.0)"
APPROVED = (
    ("cffi", "2.1.1", "MIT-0"),
    ("certifi", "2026.7.22", "MPL-2.0"),
    ("certifi", "2026.11.20", "MPL-2.0"),
    ("pathspec", "1.1.1", "MPL-2.0"),
    ("owlrl", "7.6.0", "W3C-20150513"),
    ("owlrl", "7.6.2", "W3C-20150513"),
)
# Original shell gate policy, retained for differential dist-info regressions.
LEGACY_ALLOW_ONLY = (
    "MIT;MIT License;BSD;BSD License;BSD-2-Clause;BSD-3-Clause;Apache-2.0;"
    "Apache Software License;ISC;ISC License (ISCL);PSF;PSF-2.0;Python-2.0;"
    "Python Software Foundation License;MIT AND PSF-2.0;"
    "Apache-2.0 OR BSD-2-Clause;Apache-2.0 OR BSD-3-Clause"
)


def package(
    name: str = "example-package",
    version: str = "1.0.0",
    license_name: str = "MIT",
    *,
    source: str = "License-Expression",
) -> dict[str, str | list[str]]:
    return {
        "Name": name,
        "Version": version,
        "License-Expression": "UNKNOWN",
        "License-Classifier": [],
        "License-Metadata": "UNKNOWN",
        source: [license_name] if source == "License-Classifier" else license_name,
    }


class PythonLicensePolicyTests(unittest.TestCase):
    def test_exact_approved_tuples_and_mpl_spdx_trove_names(self) -> None:
        rows = []
        for name, version, license_name in APPROVED:
            for source in (
                "License-Expression",
                "License-Classifier",
                "License-Metadata",
            ):
                row = package(name, version, license_name, source=source)
                rows.append(row)
                with self.subTest(row=row):
                    self.assertEqual(validate_license_report([row]), (1, []))
            if license_name == "MPL-2.0":
                row = package(name, version, MPL_TROVE, source="License-Classifier")
                rows.append(row)
        self.assertEqual(validate_license_report(rows), (len(rows), []))

    def test_exception_does_not_allow_other_packages_or_versions(self) -> None:
        for name, version, license_name in APPROVED:
            for other_name, other_version in (
                ("unapproved-package", version),
                (name + "-extra", version),
                (name.upper(), version),
                (name, version + ".1"),
                (name, "9999.0.0"),
                (name, version + " "),
            ):
                row = package(other_name, other_version, license_name)
                with self.subTest(row=row):
                    self.assertEqual(len(validate_license_report([row])[1]), 1)

    def test_exception_does_not_allow_changed_or_combined_licenses(self) -> None:
        for name, version, approved_license in APPROVED:
            for license_name in (
                "UNKNOWN",
                "GPL-3.0",
                "AGPL-3.0",
                "LGPL-3.0",
                "SSPL-1.0",
                "MPL-1.1",
                "W3C",
                "MIT-0 OR GPL-3.0",
                approved_license.lower(),
                approved_license + " ",
                approved_license + "; GPL-3.0",
                approved_license + " OR MIT",
                approved_license + " AND MIT",
            ):
                for source in (
                    "License-Expression",
                    "License-Classifier",
                    "License-Metadata",
                ):
                    row = package(name, version, license_name, source=source)
                    with self.subTest(row=row):
                        self.assertEqual(len(validate_license_report([row])[1]), 1)

    def test_license_exceptions_are_not_interchangeable_between_packages(self) -> None:
        for name, version, approved_license in APPROVED:
            for license_name in ("MIT-0", "MPL-2.0", "W3C-20150513"):
                if license_name == approved_license:
                    continue
                row = package(name, version, license_name)
                with self.subTest(row=row):
                    self.assertEqual(len(validate_license_report([row])[1]), 1)

    def test_existing_allowed_licenses_and_classifier_choices_still_pass(self) -> None:
        for license_name in (
            "MIT",
            "MIT License",
            "BSD",
            "BSD License",
            "BSD-2-Clause",
            "BSD-3-Clause",
            "Apache-2.0",
            "Apache Software License",
            "ISC",
            "ISC License (ISCL)",
            "PSF",
            "PSF-2.0",
            "Python-2.0",
            "Python Software Foundation License",
            "MIT AND PSF-2.0",
            "Apache-2.0 OR BSD-2-Clause",
            "Apache-2.0 OR BSD-3-Clause",
            "mit license",
        ):
            with self.subTest(license_name=license_name):
                self.assertEqual(
                    validate_license_report([package(license_name=license_name)]),
                    (1, []),
                )
        row = package("uvloop", "0.22.1", "MIT License", source="License-Classifier")
        row["License-Classifier"] = ["Apache Software License", "MIT License"]
        self.assertEqual(validate_license_report([row]), (1, []))

    def test_classifier_boundaries_and_exception_choices_are_preserved(self) -> None:
        row = package(license_name="MIT License; GPL-3.0", source="License-Classifier")
        self.assertEqual(len(validate_license_report([row])[1]), 1)
        row["License-Classifier"] = ["MIT License", "GPL-3.0"]
        self.assertEqual(validate_license_report([row]), (1, []))
        row = package("pathspec", "1.1.1", MPL_TROVE, source="License-Classifier")
        row["License-Classifier"] = [MPL_TROVE, "GPL-3.0"]
        self.assertEqual(len(validate_license_report([row])[1]), 1)

    def test_mixed_source_precedence_and_metadata_expression_are_preserved(
        self,
    ) -> None:
        row = package("cffi", "2.1.1", "GPL-3.0")
        row["License-Classifier"] = ["MIT License"]
        row["License-Metadata"] = "MIT"
        self.assertEqual(validate_license_report([row])[1], ["cffi@2.1.1: GPL-3.0"])
        row["License-Expression"] = "UNKNOWN"
        row["License-Classifier"] = ["GPL-3.0"]
        self.assertEqual(validate_license_report([row])[1], ["cffi@2.1.1: GPL-3.0"])
        row["License-Classifier"] = []
        self.assertEqual(validate_license_report([row]), (1, []))
        row["License-Metadata"] = "MIT; GPL-3.0"
        self.assertEqual(len(validate_license_report([row])[1]), 1)

    def test_approved_rows_never_hide_other_violations(self) -> None:
        rows = [package(*approved) for approved in APPROVED]
        rows += [
            package("forbidden", "1.0.0", "GPL-3.0"),
            package("unknown", "1.0.0", "UNKNOWN"),
        ]
        self.assertEqual(
            validate_license_report(rows),
            (8, ["forbidden@1.0.0: GPL-3.0", "unknown@1.0.0: UNKNOWN"]),
        )

    def test_empty_malformed_and_incomplete_reports_fail(self) -> None:
        reports: tuple[object, ...] = (
            None,
            {},
            [],
            "[]",
            [None],
            [{}],
            [package(), None],
        )
        for report in reports:
            with self.subTest(report=report), self.assertRaises(ValueError):
                validate_license_report(report)
        for field in package():
            values: tuple[object, ...] = (None, [], 1, "", " ")
            if field == "License-Classifier":
                values = (None, {}, 1, "", " ", "MIT License", [None], [""], [" "])
            for value in values:
                row: dict[str, object] = dict(package())
                row[field] = value
                with (
                    self.subTest(field=field, value=value),
                    self.assertRaises(ValueError),
                ):
                    validate_license_report([row])
            row = dict(package())
            del row[field]
            with self.subTest(field=field), self.assertRaises(ValueError):
                validate_license_report([row])


class PythonLicenseEntrypointTests(unittest.TestCase):
    def test_real_raw_records_preserve_missing_metadata_and_source_precedence(
        self,
    ) -> None:
        for metadata, expression, classifiers, license_metadata, expected in (
            ("", "UNKNOWN", [], "UNKNOWN", ["license-record-fixture@1.0.0: UNKNOWN"]),
            ("License: MIT\n", "UNKNOWN", [], "MIT", []),
            (
                "Classifier: License :: OSI Approved :: MIT License\n",
                "UNKNOWN",
                ["MIT License"],
                "UNKNOWN",
                [],
            ),
            (
                "License-Expression: GPL-3.0\nLicense: MIT\n"
                "Classifier: License :: OSI Approved :: MIT License\n",
                "GPL-3.0",
                ["MIT License"],
                "MIT",
                ["license-record-fixture@1.0.0: GPL-3.0"],
            ),
        ):
            with (
                self.subTest(metadata=metadata),
                tempfile.TemporaryDirectory(
                    prefix="knowledge-license-record-"
                ) as directory,
            ):
                info = Path(directory) / "license_record_fixture-1.0.0.dist-info"
                info.mkdir()
                (info / "METADATA").write_text(
                    "Metadata-Version: 2.4\n"
                    "Name: license-record-fixture\nVersion: 1.0.0\n" + metadata
                )
                result = subprocess.run(
                    [
                        sys.executable,
                        "-B",
                        "-c",
                        LICENSE_GATE.SCAN_SCRIPT,
                        "--from=mixed",
                        "--packages",
                        "license-record-fixture",
                    ],
                    env={
                        **os.environ,
                        "PYTHONPATH": os.pathsep.join(
                            [directory, os.environ.get("PYTHONPATH", "")]
                        ),
                    },
                    capture_output=True,
                    text=True,
                    check=False,
                )
                self.assertEqual(result.returncode, 0, result.stderr)
                rows = json.loads(result.stdout)
                self.assertEqual(
                    rows,
                    [
                        {
                            "Name": "license-record-fixture",
                            "Version": "1.0.0",
                            "License-Expression": expression,
                            "License-Classifier": classifiers,
                            "License-Metadata": license_metadata,
                        }
                    ],
                )
                self.assertEqual(validate_license_report(rows), (1, expected))

    def test_real_dist_info_matches_original_classifier_boundaries(self) -> None:
        for classifiers, expected_exit in (
            (["MIT License; GPL-3.0"], 1),
            (["MIT License", "GPL-3.0"], 0),
            (["Apache Software License", "MIT License"], 0),
        ):
            with (
                self.subTest(classifiers=classifiers),
                tempfile.TemporaryDirectory(
                    prefix="knowledge-license-dist-info-"
                ) as directory,
            ):
                info = Path(directory) / "license_classifier_fixture-1.0.0.dist-info"
                info.mkdir()
                (info / "METADATA").write_text(
                    "Metadata-Version: 2.1\n"
                    "Name: license-classifier-fixture\n"
                    "Version: 1.0.0\n"
                    + "".join(
                        f"Classifier: License :: OSI Approved :: {value}\n"
                        for value in classifiers
                    )
                )
                env = {
                    **os.environ,
                    "PYTHONPATH": os.pathsep.join(
                        [directory, os.environ.get("PYTHONPATH", "")]
                    ),
                    "PYTHONDONTWRITEBYTECODE": "1",
                }
                original = subprocess.run(
                    [
                        sys.executable,
                        "-B",
                        "-m",
                        "piplicenses",
                        "--from=mixed",
                        "--packages",
                        "license-classifier-fixture",
                        "--allow-only=" + LEGACY_ALLOW_ONLY,
                    ],
                    cwd=SCRIPTS.parent / "server",
                    env=env,
                    capture_output=True,
                    text=True,
                    check=False,
                )
                current = subprocess.run(
                    ["sh", str(SCRIPTS / "check-python-licenses.sh")],
                    cwd=SCRIPTS.parent,
                    env=env,
                    capture_output=True,
                    text=True,
                    check=False,
                )
                self.assertEqual(original.returncode, expected_exit, original.stderr)
                self.assertEqual(current.returncode, expected_exit, current.stderr)
                if expected_exit:
                    self.assertIn("license-classifier-fixture", original.stderr)
                    self.assertIn("license-classifier-fixture", current.stderr)
                    self.assertIn("MIT License; GPL-3.0", current.stderr)
                    self.assertNotIn("licenses OK", current.stdout)

    def run_gate(
        self, report: str, *, scan_exit: int = 0
    ) -> subprocess.CompletedProcess[str]:
        # Copy only this gate into an isolated fixture; never change the real venv.
        with tempfile.TemporaryDirectory(
            prefix="knowledge-python-licenses-"
        ) as directory:
            root = Path(directory)
            scripts = root / "scripts"
            scripts.mkdir()
            for filename in ("check-python-licenses.sh", "check_python_licenses.py"):
                shutil.copyfile(SCRIPTS / filename, scripts / filename)
            venv_bin = root / "server" / ".venv" / "bin"
            venv_bin.mkdir(parents=True)
            (venv_bin / "python").symlink_to(sys.executable)
            (root / "server" / "piplicenses.py").write_text(
                "import sys\n"
                "assert sys.argv[1:] == ['--from=mixed', '--ignore-packages', "
                "'knowledge-server']\n"
                f"print({report!r})\n"
                "print('scanner diagnostic', file=sys.stderr)\n"
                f"raise SystemExit({scan_exit})\n"
            )
            return subprocess.run(
                ["sh", str(scripts / "check-python-licenses.sh")],
                cwd="/",
                capture_output=True,
                text=True,
                check=False,
            )

    def test_shell_gate_accepts_all_approved_tuples(self) -> None:
        result = self.run_gate(
            json.dumps([package(*approved) for approved in APPROVED])
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("Server licenses OK: 6 packages", result.stdout)

    def test_shell_gate_rejects_unapproved_tuple_with_package_diagnostic(self) -> None:
        for row in (
            package("cffi", "2.1.2", "MIT-0"),
            package("other", "2026.7.22", MPL_TROVE, source="License-Classifier"),
            package("owlrl", "7.6.2", "GPL-3.0"),
            package("pathspec", "1.1.1", "UNKNOWN"),
        ):
            with self.subTest(row=row):
                result = self.run_gate(json.dumps([package(*APPROVED[0]), row]))
                self.assertEqual(result.returncode, 1, result.stderr)
                self.assertIn(f"{row['Name']}@{row['Version']}", result.stderr)
                self.assertNotIn("licenses OK", result.stdout)

    def test_shell_gate_rejects_empty_and_invalid_scanner_output(self) -> None:
        for output in ("", "not-json", "[]", "{}", '[{"Name": "cffi"}]'):
            with self.subTest(output=output):
                result = self.run_gate(output)
                self.assertEqual(result.returncode, 1, result.stderr)
                self.assertIn("Python license check failed", result.stderr)
                self.assertNotIn("licenses OK", result.stdout)

    def test_scanner_failure_cannot_pass_even_with_valid_approved_output(self) -> None:
        result = self.run_gate(json.dumps([package(*APPROVED[0])]), scan_exit=7)
        self.assertEqual(result.returncode, 7, result.stderr)
        self.assertIn("pip-licenses scan failed", result.stderr)
        self.assertIn("scanner diagnostic", result.stderr)
        self.assertNotIn("licenses OK", result.stdout)


if __name__ == "__main__":
    unittest.main()
