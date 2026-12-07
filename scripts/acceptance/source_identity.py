"""Conservative repository source identity, never runtime or secret discovery.

This deliberately hashes a superset of static imports rather than guessing a
transitive closure. Dynamic resources outside these roots and installed package
contents are NOT certified. Missing historical manifests cannot be reconstructed.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

POLICY = "REPOSITORY_SOURCE_SET_V1"
SOURCE_ROOTS = (
    "e2e",
    "web/src",
    "web/component-tests",
    "server/app",
    "server/migrations",
    "server/tests",
    "scripts",
)
EXTENSIONS = {".ts", ".js", ".mjs", ".cjs", ".vue", ".py", ".css", ".json"}
MANIFESTS = (
    "package.json",
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    "playwright.config.ts",
    "web/package.json",
    "web/vite.config.ts",
    "web/tsconfig.json",
    "web/tsconfig.app.json",
    "server/pyproject.toml",
    "server/uv.lock",
)


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def capture(root: Path) -> dict[str, Any]:
    files = set()
    for base in SOURCE_ROOTS:
        for path in (root / base).rglob("*"):
            relative = path.relative_to(root)
            if (
                path.is_file()
                and not path.is_symlink()
                and path.suffix in EXTENSIONS
                and not {
                    "node_modules",
                    "__pycache__",
                    "test-results",
                    "playwright-report",
                }.intersection(relative.parts)
                # Reporting metadata is not executed by a business test.
                and not path.name.endswith("-coverage-mapping.json")
            ):
                files.add(relative.as_posix())
    files.update(name for name in MANIFESTS if (root / name).is_file())
    hashes = {name: digest(root / name) for name in sorted(files)}
    signature = hashlib.sha256(
        json.dumps(hashes, sort_keys=True, separators=(",", ":")).encode()
    ).hexdigest()
    return {
        "policy": POLICY,
        "sha256": signature,
        "file_sha256": hashes,
        "scope": list(SOURCE_ROOTS),
        "limitations": [
            "Conservative source superset, not an import graph or loaded-code trace",
            "External dynamic resources and installed dependency contents are not pinned",
            "Package manifests and lockfiles identify declared dependencies only",
        ],
    }


def reference(manifest: dict[str, Any]) -> dict[str, str]:
    return {"policy": manifest["policy"], "sha256": manifest["sha256"]}
