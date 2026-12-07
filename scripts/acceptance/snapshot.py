"""Create a disposable source snapshot without touching the shared working tree."""

from __future__ import annotations

import argparse
import hashlib
import io
import json
import shutil
import subprocess
import tarfile
import tempfile
from pathlib import Path

from source_identity import capture

OVERLAYS = [
    "e2e/acceptance",
    "scripts/acceptance",
    "server/tests/test_acceptance_contracts.py",
    "e2e/workbench-mapping.spec.ts",
    "e2e/ui-redesign-states.spec.ts",
    "web/component-tests/run.mjs",
    "web/component-tests/specs/component.ts",
    "web/src/views/data-integration/runs/__tests__/run-manifest.browser.mjs",
]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--revision", default="1f91d90e46a7d36f892184d8bce4d8c1a8241ee5"
    )
    args = parser.parse_args()
    source = Path.cwd()
    revision = subprocess.check_output(
        ["git", "rev-parse", args.revision], text=True
    ).strip()
    target = Path(tempfile.mkdtemp(prefix="knowledge-acceptance-checkout-"))
    archive = subprocess.check_output(["git", "archive", "--format=tar", revision])
    with tarfile.open(fileobj=io.BytesIO(archive)) as package:
        package.extractall(target, filter="data")
    for item in OVERLAYS:
        original, destination = source / item, target / item
        if original.is_dir():
            shutil.copytree(
                original,
                destination,
                dirs_exist_ok=True,
                ignore=shutil.ignore_patterns("__pycache__"),
            )
        elif original.is_file():
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(original, destination)
    # Another chat is updating the shared knowledge E2E for a later product.
    # Reproduce only this acceptance's baseline evidence-path patch, never copy
    # that evolving test onto the frozen older product.
    evidence_patch = (
        source / "scripts/acceptance/snapshot-overlays/knowledge-base-evidence.patch"
    )
    subprocess.run(
        ["git", "apply", "--check", str(evidence_patch)], cwd=target, check=True
    )
    subprocess.run(["git", "apply", str(evidence_patch)], cwd=target, check=True)
    for item in ("node_modules", "web/node_modules", "server/.venv"):
        (target / item).symlink_to(source / item, target_is_directory=True)
    # Only acceptance artifacts are shared. No .env, development database, demo,
    # user configuration or server upload directory enters the source snapshot.
    (target / "docs/acceptance-runs").symlink_to(
        source / "docs/acceptance-runs", target_is_directory=True
    )
    hashes = {}
    for base in ("server/app", "web/src", "server/migrations"):
        for file in sorted((target / base).rglob("*")):
            if file.is_file():
                hashes[str(file.relative_to(target))] = hashlib.sha256(
                    file.read_bytes()
                ).hexdigest()
    manifest = {
        "revision": revision,
        "snapshot": str(target),
        "overlays": OVERLAYS,
        "baseline_test_patches": [str(evidence_patch.relative_to(source))],
        "product_file_sha256": hashes,
        "excluded": [".env", "development databases", "demo", "user configuration"],
        "dependency_links": ["node_modules", "web/node_modules", "server/.venv"],
        "source_identity_at_creation": capture(target),
    }
    (target / ".knowledge-acceptance-owned").write_text(json.dumps(manifest, indent=2))
    output = source / "docs/acceptance-runs/2026-12-05/source-snapshot.json"
    historical = output.with_name(f"source-snapshot-{target.name}.json")
    historical.write_text(json.dumps(manifest, indent=2))
    output.write_text(json.dumps(manifest, indent=2))
    print(
        json.dumps(
            {
                "revision": revision,
                "snapshot": str(target),
                "product_files": len(hashes),
                "manifest": str(output),
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
