from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

# Preserve the original pip-licenses --allow-only values and case-insensitive match.
ALLOWED_LICENSES = frozenset(
    license_name.lower()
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
    )
)

# 2026-11-29 task approval: exact package/version/license tuples only.
# Review again on any version or license change; these are not global allowances.
APPROVED_EXCEPTIONS = frozenset(
    {
        ("cffi", "2.1.1", "MIT-0"),
        ("certifi", "2026.7.22", "MPL-2.0"),
        ("certifi", "2026.11.20", "MPL-2.0"),
        ("pathspec", "1.1.1", "MPL-2.0"),
        ("owlrl", "7.6.0", "W3C-20150513"),
        ("owlrl", "7.6.2", "W3C-20150513"),
    }
)
EXCEPTION_LICENSE_ALIASES = {
    "Mozilla Public License 2.0 (MPL 2.0)": "MPL-2.0",
}
REPORT_FIELDS = (
    "Name",
    "Version",
    "License-Expression",
    "License-Metadata",
)
# Requires pip-licenses >=5.5,<6 (server's dev dependency). Version 5.0 lacks
# license_expression; 6.0 returns nullable expressions and list-valued metadata.
SCAN_SCRIPT = """
import json
from piplicenses import create_parser, get_packages

args = create_parser().parse_args()
print(json.dumps([
    {
        "Name": package["name"],
        "Version": package["version"],
        "License-Expression": package["license_expression"],
        "License-Classifier": package["license_classifier"],
        "License-Metadata": package["license"],
    }
    for package in get_packages(args)
]))
"""


def select_mixed_licenses(record: dict[str, str], classifiers: list[str]) -> set[str]:
    # Preserve raw classifier boundaries and pip-licenses --from=mixed precedence.
    # A semicolon within a single classifier is part of that value, not a delimiter.
    expression = record["License-Expression"]
    if expression != "UNKNOWN":
        return {expression}
    if classifiers:
        return set(classifiers)
    return {record["License-Metadata"]}


def is_allowed_license(name: str, version: str, licenses: set[str]) -> bool:
    # The original gate accepts a choice among classifier licenses (e.g. uvloop).
    if any(license_name.lower() in ALLOWED_LICENSES for license_name in licenses):
        return True
    # An exception must cover the entire selected license, never one component.
    if len(licenses) != 1:
        return False
    license_name = next(iter(licenses))
    license_name = EXCEPTION_LICENSE_ALIASES.get(license_name, license_name)
    return (name, version, license_name) in APPROVED_EXCEPTIONS


def validate_license_report(report: object) -> tuple[int, list[str]]:
    if not isinstance(report, list) or not report:
        raise ValueError("Invalid or empty pip-licenses report")
    violations = []
    for row in report:
        if not isinstance(row, dict) or any(
            not isinstance(row.get(field), str) or not row[field].strip()
            for field in REPORT_FIELDS
        ):
            raise ValueError("Invalid pip-licenses package record")
        classifiers = row.get("License-Classifier")
        if not isinstance(classifiers, list) or any(
            not isinstance(value, str) or not value.strip() for value in classifiers
        ):
            raise ValueError("Invalid pip-licenses classifier list")
        record = {field: row[field] for field in REPORT_FIELDS}
        licenses = select_mixed_licenses(record, classifiers)
        if not is_allowed_license(record["Name"], record["Version"], licenses):
            violations.append(
                f"{record['Name']}@{record['Version']}: {'; '.join(sorted(licenses))}"
            )
    return len(report), violations


def main() -> int:
    try:
        # Table/CLI JSON flattens classifier arrays with "; ", losing boundaries.
        # Serialize raw records instead; never reconstruct arrays from table cells.
        result = subprocess.run(
            [
                sys.executable,
                "-c",
                SCAN_SCRIPT,
                "--from=mixed",
                "--ignore-packages",
                "knowledge-server",
            ],
            cwd=Path(__file__).resolve().parent.parent / "server",
            capture_output=True,
            text=True,
            check=True,
        )
        if result.stderr:
            sys.stderr.write(result.stderr)
        total, violations = validate_license_report(json.loads(result.stdout))
    except subprocess.CalledProcessError as error:
        print("pip-licenses scan failed", file=sys.stderr)
        sys.stderr.write(error.stderr or "")
        return error.returncode if error.returncode > 0 else 1
    except (OSError, ValueError) as error:
        print(f"Python license check failed: {error}", file=sys.stderr)
        return 1
    if violations:
        print(
            "Licenses outside the repository allowlist or exact task exceptions:\n"
            + "\n".join(violations),
            file=sys.stderr,
        )
        return 1
    print(f"Server licenses OK: {total} packages")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
