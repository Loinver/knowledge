"""Read only an owned real-knowledge run DB and compare with the pre-run oracle."""

from __future__ import annotations

import argparse
import hashlib
import json
import sqlite3
import tempfile
from pathlib import Path
from typing import Any


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--evidence", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    record: dict[str, Any] = json.loads(args.evidence.read_text())
    directory = Path(record["metadataDirectory"]).resolve()
    assert directory.is_relative_to(Path(tempfile.gettempdir()).resolve())
    assert directory.name.startswith("knowledge-acceptance-")
    assert (directory / ".knowledge-acceptance-owned").is_file()
    source = Path(record["fixture"]["sourceDirectory"])
    expected = json.loads((source / "expected.json").read_text())
    assert (
        hashlib.sha256((source / "expected.json").read_bytes()).hexdigest()
        == record["fixture"]["hashes"]["expected.json"]
    )
    database = directory / "metadata.sqlite"
    connection = sqlite3.connect(database.as_uri() + "?mode=ro", uri=True)
    connection.row_factory = sqlite3.Row
    observed: dict[str, Any] = {
        "database": str(database),
        "mode": "ro",
        "oracle": str(source / "expected.json"),
        "graphs": [],
    }
    try:
        current = connection.execute(
            "SELECT id,run_id FROM graph_revision WHERE is_current=1"
        ).fetchall()
        assert len(current) == 1
        observed["current_graph"] = dict(current[0])
        assert current[0]["id"] == record["versionB"]["finalCurrentGraphId"]
        assert current[0]["run_id"] == record["repeated"]["run"]["id"]
        prior_iris = None
        versions = [
            ("first", record["first"], False),
            ("repeated", record["repeated"], False),
            ("upgraded", record["versionB"]["upgraded"], True),
        ]
        for key, api, upgraded in versions:
            graph_id, run_id = api["graph"]["id"], api["run"]["id"]
            run = connection.execute(
                "SELECT status,counts FROM extraction_run WHERE id=?", (run_id,)
            ).fetchone()
            assert run["status"] == "SUCCESS"
            entities = [
                dict(row)
                for row in connection.execute(
                    "SELECT iri,type_iri,row_key,attrs FROM entity_identity WHERE graph_revision_id=? ORDER BY iri",
                    (graph_id,),
                )
            ]
            assert len(entities) == expected["counts"]["entities"]
            by_key = {row["row_key"]: row for row in entities}
            assert set(by_key) == {
                row["id"] for row in expected["planets"] + expected["moons"]
            }
            for row in expected["planets"] + expected["moons"]:
                entity = by_key[row["id"]]
                assert entity["iri"].endswith("/" + row["id"])
                attrs = {"Name": row["name"]}
                if "order_from_sun" in row:
                    attrs["Order"] = row["order_from_sun"]
                    if upgraded:
                        attrs["SourceUrl"] = row["source_url"]
                assert json.loads(entity["attrs"]) == attrs
            iris = {row["iri"] for row in entities}
            if prior_iris is not None:
                assert iris == prior_iris
            prior_iris = iris
            relations = list(
                connection.execute(
                    'SELECT subject,predicate,"object" FROM graph_triple WHERE graph_revision_id=?',
                    (graph_id,),
                )
            )
            assert len(relations) == expected["counts"]["relations"]
            assert {(row["subject"], row["object"]) for row in relations} == {
                (by_key[left]["iri"], by_key[right]["iri"])
                for left, right in expected["relations"]
            }
            assert (
                connection.execute(
                    "SELECT COUNT(*) FROM quarantine WHERE run_id=?", (run_id,)
                ).fetchone()[0]
                == expected["counts"]["quarantined"]
            )
            evidence = [
                dict(row)
                for row in connection.execute(
                    "SELECT evidence_type,table_name,row_key,columns,run_id,source_id FROM fact_evidence WHERE graph_revision_id=?",
                    (graph_id,),
                )
            ]
            independent = {
                (
                    "ENTITY",
                    "planets",
                    row["id"],
                    ("name", "order_from_sun", "source_url")
                    if upgraded
                    else ("name", "order_from_sun"),
                )
                for row in expected["planets"]
            }
            independent |= {
                ("ENTITY", "moons", row["id"], ("name",)) for row in expected["moons"]
            }
            independent |= {
                ("RELATION", "moons", row["id"], ("planet_id",))
                for row in expected["moons"]
            }
            assert len(evidence) == len(independent)
            assert {
                (
                    row["evidence_type"],
                    row["table_name"],
                    row["row_key"],
                    tuple(sorted(json.loads(row["columns"]))),
                )
                for row in evidence
            } == independent
            assert {row["run_id"] for row in evidence} == {run_id}
            assert len({row["source_id"] for row in evidence}) == 1
            observed["graphs"].append(
                {
                    "version": key,
                    "graph_id": graph_id,
                    "run_id": run_id,
                    "entities": len(entities),
                    "relations": len(relations),
                    "evidence": len(evidence),
                    "quarantine": 0,
                    "full_iri_set": sorted(iris),
                    "source_url_present": upgraded,
                }
            )
        kb_id = record["knowledge"]["kbId"]
        documents = [
            dict(row)
            for row in connection.execute(
                "SELECT id,name,content,content_hash,archived,active_generation FROM knowledge_document WHERE kb_id=?",
                (kb_id,),
            )
        ]
        assert {row["name"] for row in documents} == {"earth.md", "mars.md"}
        assert len(documents) == 2
        observed["documents"] = []
        # Fixed source-grounded association expectations, not copied from API output.
        linked_facts = {
            "earth.md": (
                "moon",
                "earth",
                "Earth is the only planet in our solar system with only one moon.",
            ),
            "mars.md": (
                "phobos",
                "mars",
                "Mars has two small moons, Phobos and Deimos",
            ),
        }
        for document in documents:
            original = (source / document["name"]).read_bytes()
            assert document["content"] == original
            assert document["content_hash"] == hashlib.sha256(original).hexdigest()
            assert not document["archived"]
            active = connection.execute(
                "SELECT id,normalized_text,parse_status,semantic_status FROM knowledge_index WHERE document_id=? AND generation=?",
                (document["id"], document["active_generation"]),
            ).fetchone()
            assert active["parse_status"] == "SUCCESS"
            assert active["semantic_status"] == "NOT_CONFIGURED"
            assert active["normalized_text"] == original.decode().replace("\r\n", "\n")
            chunks = list(
                connection.execute(
                    "SELECT text FROM knowledge_chunk WHERE index_id=?", (active["id"],)
                )
            )
            required = (
                "third planet"
                if document["name"] == "earth.md"
                else "Phobos and Deimos"
            )
            assert any(required in chunk["text"] for chunk in chunks)
            assert all(chunk["text"] in active["normalized_text"] for chunk in chunks)
            links = [
                dict(row)
                for row in connection.execute(
                    'SELECT l.graph_revision_id,l.entity_iri,l.fact_id,c.text,c.section,t.subject,t."object" AS object_iri '
                    "FROM knowledge_graph_link l JOIN knowledge_chunk c ON c.id=l.chunk_id "
                    "JOIN graph_triple t ON t.id=l.fact_id "
                    "WHERE c.index_id=?",
                    (active["id"],),
                )
            ]
            assert len(links) == 1
            link = links[0]
            subject_key, object_key, supporting_text = linked_facts[document["name"]]
            assert supporting_text in link["text"]
            assert link["section"] == "Moons"
            assert link["graph_revision_id"] == record["repeated"]["graph"]["id"]
            assert link["entity_iri"] == link["subject"]
            assert link["subject"].endswith("/" + subject_key)
            assert link["object_iri"].endswith("/" + object_key)
            observed["documents"].append(
                {
                    "name": document["name"],
                    "content_hash": document["content_hash"],
                    "active_generation": document["active_generation"],
                    "chunks": len(chunks),
                    "parse_status": active["parse_status"],
                    "semantic_status": active["semantic_status"],
                    "supported_graph_link": link,
                }
            )
        observed["status"] = "PASS"
    finally:
        connection.close()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("x") as stream:
        json.dump(observed, stream, ensure_ascii=False, indent=2)
    print(json.dumps(observed, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
