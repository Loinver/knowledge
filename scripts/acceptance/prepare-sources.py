"""Prepare local NASA source snapshots and an independent acceptance oracle.

Only source locators and extraction instructions are maintained in the repository.
Downloaded documents, selected text, source DB and expected facts remain ignored.
"""

from __future__ import annotations

import argparse
import hashlib
import html
import json
import re
import shutil
import sqlite3
import subprocess
from datetime import UTC, datetime
from pathlib import Path


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def paragraphs(raw: str) -> list[str]:
    return [
        html.unescape(re.sub(r"<[^>]+>", "", body)).strip()
        for body in re.findall(r"<p\b[^>]*>(.*?)</p>", raw, re.DOTALL)
    ]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", default="docs/acceptance-runs/2026-12-05/sources")
    parser.add_argument("--earth-html", type=Path)
    parser.add_argument("--mars-html", type=Path)
    args = parser.parse_args()
    root = Path(args.output).resolve()
    if root.exists() and any(root.iterdir()):
        raise SystemExit("Refusing to overwrite an existing source/evidence directory")
    root.mkdir(parents=True, exist_ok=True)
    manifest: list[dict[str, object]] = []
    # These assertions are fixed from the cited official pages before any SUT run.
    locators = {
        "earth": (
            "https://science.nasa.gov/earth/facts/",
            [
                "Earth – our home planet",
                "Earth is the only planet in our solar system with only one moon.",
            ],
        ),
        "mars": (
            "https://science.nasa.gov/mars/facts/",
            ["Mars — the fourth planet", "Mars has two small moons, Phobos and Deimos"],
        ),
    }
    for slug, (url, prefixes) in locators.items():
        raw_file = root / f"{slug}.html"
        supplied = getattr(args, slug + "_html")
        if supplied:
            shutil.copyfile(supplied, raw_file)
        else:
            subprocess.run(
                [
                    "curl",
                    "--fail",
                    "--location",
                    "--max-time",
                    "45",
                    "--silent",
                    "--show-error",
                    url,
                    "-o",
                    str(raw_file),
                ],
                check=True,
            )
        raw = raw_file.read_text()
        blocks = paragraphs(raw)
        selected = []
        for prefix in prefixes:
            matches = [text for text in blocks if text.startswith(prefix)]
            if len(matches) != 1:
                raise SystemExit(
                    f"Source changed: {slug} locator {prefix!r}: {len(matches)} matches; review before replacing oracle"
                )
            selected.append(matches[0])
        title = html.unescape(
            re.search(r"<title>(.*?)</title>", raw, re.DOTALL).group(1)
        )
        modified = re.findall(r'"dateModified"\s*:\s*"([^"]+)"', raw)
        published = re.findall(r'"datePublished"\s*:\s*"([^"]+)"', raw)
        document = root / f"{slug}.md"
        document.write_text(
            f"# {title}\n\nSource: {url}\n\n## Overview\n\n{selected[0]}\n\n## Moons\n\n{selected[1]}\n"
        )
        manifest.append(
            {
                "id": slug,
                "category": "SOURCED_REAL_KNOWLEDGE",
                "title": title,
                "url": url,
                "publication_date": published[0] if published else "not supplied",
                "modified_date": modified[0] if modified else "not supplied",
                "acquired_at_utc": datetime.now(UTC).isoformat(),
                "raw_file": raw_file.name,
                "raw_sha256": digest(raw_file),
                "import_file": document.name,
                "import_sha256": digest(document),
                "transform": "HTML paragraph extraction into Markdown; not native HTML/PDF/Word import",
                "paragraph_locators": prefixes,
                "use_scope": "Public NASA factual text, local acceptance only; no external model, no source control, no imagery or third-party materials",
            }
        )
    planets = [
        ("earth", "Earth", 3, locators["earth"][0]),
        ("mars", "Mars", 4, locators["mars"][0]),
    ]
    moons = [
        ("moon", "Moon", "earth", locators["earth"][0]),
        ("phobos", "Phobos", "mars", locators["mars"][0]),
        ("deimos", "Deimos", "mars", locators["mars"][0]),
    ]
    with sqlite3.connect(root / "source.sqlite") as connection:
        connection.executescript(
            "CREATE TABLE planets(id TEXT PRIMARY KEY, name TEXT NOT NULL, order_from_sun INTEGER NOT NULL, source_url TEXT NOT NULL); CREATE TABLE moons(id TEXT PRIMARY KEY, name TEXT NOT NULL, planet_id TEXT NOT NULL REFERENCES planets(id), source_url TEXT NOT NULL);"
        )
        connection.executemany("INSERT INTO planets VALUES (?,?,?,?)", planets)
        connection.executemany("INSERT INTO moons VALUES (?,?,?,?)", moons)
    expected = {
        "oracle_origin": "Fixed from official NASA source paragraphs before querying the system under test",
        "planets": [
            dict(zip(("id", "name", "order_from_sun", "source_url"), row, strict=True))
            for row in planets
        ],
        "moons": [
            dict(zip(("id", "name", "planet_id", "source_url"), row, strict=True))
            for row in moons
        ],
        "counts": {"entities": 5, "relations": 3, "quarantined": 0},
        "relations": [["moon", "earth"], ["phobos", "mars"], ["deimos", "mars"]],
        "count_contract": "Only two selected planets and their three named moons; all rows, business key id per type; no cross-type fusion; no association-entity expansion; FK moon.planet_id to planet.id; nullable fields forbidden; selected published mapping version and single successful run only. Counts exclude RDF type/data-property triples.",
        "qa_evaluation": {
            "questions": [
                {
                    "question": "What are the two moons of Mars?",
                    "required_facts": ["Phobos", "Deimos"],
                    "source": "mars.md",
                    "location": "Moons paragraph",
                },
                {
                    "question": "What is Earth's order from the Sun?",
                    "required_facts": ["third"],
                    "source": "earth.md",
                    "location": "Overview paragraph",
                },
            ],
            "unsupported_questions": [
                "Who owns a mining contract on Phobos?",
                "What is the telephone number of the mayor of Mars?",
            ],
            "pass_criteria": "All required facts correct; every citation resolves to stored text that supports it; unsupported questions explicitly insufficient, zero invented facts/citations. Real-model execution requires separately approved endpoint/data/budget; currently BLOCKED.",
        },
        "unknown": [
            "Ownership",
            "human organization hierarchy",
            "contracts",
            "project participation",
            "personal relationships",
        ],
        "synthetic_boundary_fixture_policy": "Synthetic corrupted rows or altered versions must be separately labelled, never counted as real knowledge. Existing samples are fictional regression only.",
    }
    (root / "expected.json").write_text(
        json.dumps(expected, ensure_ascii=False, indent=2)
    )
    (root / "manifest.json").write_text(
        json.dumps(
            {
                "sources": manifest,
                "source_db_sha256": digest(root / "source.sqlite"),
                "oracle_sha256": digest(root / "expected.json"),
                "deidentified_business_data": [],
                "unknown_business_facts": expected["unknown"],
            },
            ensure_ascii=False,
            indent=2,
        )
    )
    print(
        json.dumps(
            {
                "directory": str(root),
                "documents": len(manifest),
                "rows": 5,
                "source_db_sha256": digest(root / "source.sqlite"),
                "oracle_sha256": digest(root / "expected.json"),
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
