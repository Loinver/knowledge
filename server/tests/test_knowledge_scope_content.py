"""Scoped retrieval and independently pinned reads over isolated SQL/API data."""

from __future__ import annotations

import asyncio
import json
from dataclasses import asdict
from typing import Any

import httpx
import pytest
from app.api.knowledge_runtime import KnowledgeRuntime
from app.core.db import bound_scope
from app.core.error_codes import ErrorCode
from app.domain import knowledge_content as content_service
from app.domain import knowledge_retrieval as retrieval
from app.domain import knowledge_service as service
from app.domain.knowledge_parser import parse_knowledge_file
from app.models.knowledge import KnowledgeChunk, KnowledgeDocument, KnowledgeIndex
from sqlalchemy import event, select
from sqlalchemy.orm import Session

from ai_model_helpers import embedding_response, mock_transport
from conftest import envelope
from test_knowledge_retrieval import (
    RetrievalSetup,
    configure_models,
    create,
    upload,
)
from test_knowledge_retrieval import (
    setup as setup,
)


def scoped_search(
    setup: RetrievalSetup, kb: dict[str, Any], **scope: Any
) -> httpx.Response:
    client, _, tokens = setup
    return client.post(
        f"/api/v1/knowledge-bases/{kb['id']}/search",
        headers=tokens["VIEWER"],
        json={"q": "维护", **scope},
    )


@pytest.mark.parametrize("mode", ["KEYWORD", "SEMANTIC", "HYBRID"])
def test_scope_is_intersection_before_ranking_and_vector_decoding(
    setup: RetrievalSetup, monkeypatch: pytest.MonkeyPatch, mode: str
) -> None:
    client, factory, tokens = setup
    configure_models(factory, monkeypatch)
    kb = create(client, tokens)
    excluded = upload(client, factory, tokens, kb, "维护维护维护。", "excluded.txt")
    selected = upload(client, factory, tokens, kb, "维护选中的内容。", "selected.md")
    upload(client, factory, tokens, kb, "维护,其他内容", "other.csv")
    with bound_scope(factory) as session:
        document = session.get(KnowledgeDocument, selected["id"])
        assert document is not None
        document.name = "misleading.txt"  # Format follows canonical MIME, not name.
        index = session.scalar(
            select(KnowledgeIndex).where(KnowledgeIndex.document_id == excluded["id"])
        )
        assert index is not None
        for chunk in session.scalars(
            select(KnowledgeChunk).where(KnowledgeChunk.index_id == index.id)
        ):
            chunk.vector = [0.0]  # Unscoped vectors must never be decoded/scored.

    lexical_inputs: list[dict[str, str]] = []
    original = retrieval.keyword_scores

    def observed(query: str, texts: dict[str, str]) -> dict[str, float]:
        lexical_inputs.append(texts)
        return original(query, texts)

    monkeypatch.setattr(retrieval, "keyword_scores", observed)
    response = scoped_search(
        setup,
        kb,
        mode=mode,
        top_k=1,
        document_ids=[excluded["id"], selected["id"]],
        formats=["md"],
    )
    assert response.status_code == 200, response.text
    result = response.json()
    assert len(result["items"]) == result["total_matches"] == 1
    assert result["items"][0]["document_id"] == selected["id"]
    if mode != "SEMANTIC":
        assert len(lexical_inputs) == 1
        assert set(lexical_inputs[0].values()) == {"维护选中的内容。"}
    else:
        assert lexical_inputs == []
    assert result["coverage"] == {
        "total_documents": 1,
        "searchable_documents": 1,
        "semantic_documents": 1,
        "failed_documents": 0,
        "processing_documents": 0,
        "partial_documents": 0,
        "searched_chunks": 1,
        "excluded_semantic_chunks": 0,
    }


@pytest.mark.parametrize("mode", ["KEYWORD", "SEMANTIC", "HYBRID"])
def test_empty_scope_matches_defaults_and_disjoint_scope_is_empty(
    setup: RetrievalSetup, monkeypatch: pytest.MonkeyPatch, mode: str
) -> None:
    client, factory, tokens = setup
    configure_models(factory, monkeypatch)
    kb = create(client, tokens)
    first = upload(client, factory, tokens, kb, "设备维护甲。", "first.txt")
    upload(client, factory, tokens, kb, "设备维护乙。", "second.md")
    upload(client, factory, tokens, kb, "维护,丙", "third.csv")
    default = scoped_search(setup, kb, mode=mode)
    empty = scoped_search(setup, kb, mode=mode, document_ids=[], formats=[])
    assert default.status_code == empty.status_code == 200
    assert default.json() == empty.json()
    assert default.json()["top_k"] == 10
    assert len(default.json()["items"]) == 3
    disjoint = scoped_search(
        setup, kb, mode=mode, document_ids=[first["id"]], formats=["csv"]
    )
    assert disjoint.status_code == 200, disjoint.text
    assert disjoint.json()["items"] == []
    assert disjoint.json()["coverage"]["total_documents"] == 0
    assert disjoint.json()["coverage"]["searched_chunks"] == 0


@pytest.mark.parametrize("mode", ["KEYWORD", "SEMANTIC", "HYBRID"])
def test_document_only_and_format_only_scopes_are_optional_unions(
    setup: RetrievalSetup, monkeypatch: pytest.MonkeyPatch, mode: str
) -> None:
    client, factory, tokens = setup
    configure_models(factory, monkeypatch)
    kb = create(client, tokens)
    first = upload(client, factory, tokens, kb, "维护甲。", "first.txt")
    second = upload(client, factory, tokens, kb, "维护乙。", "second.md")
    upload(client, factory, tokens, kb, "维护,丙", "third.csv")
    ids = [first["id"], second["id"]]
    for filters in (
        {"document_ids": [*ids, first["id"]]},
        {"formats": ["md", "txt", "md"]},
    ):
        response = scoped_search(setup, kb, mode=mode, **filters)
        assert response.status_code == 200, response.text
        result = response.json()
        assert {hit["document_id"] for hit in result["items"]} == set(ids)
        assert result["coverage"]["total_documents"] == 2
        assert result["coverage"]["searched_chunks"] == result["total_matches"] == 2


@pytest.mark.parametrize("mode", ["KEYWORD", "SEMANTIC", "HYBRID"])
@pytest.mark.parametrize("endpoint", ["search", "answer"])
def test_scope_rejects_missing_or_foreign_documents_before_models(
    setup: RetrievalSetup, mode: str, endpoint: str
) -> None:
    client, factory, tokens = setup
    kb = create(client, tokens)
    other = create(client, tokens, "Other")
    document = upload(client, factory, tokens, other, "维护其他库。")
    for doc_id in (document["id"], "missing"):
        response = client.post(
            f"/api/v1/knowledge-bases/{kb['id']}/{endpoint}",
            headers=tokens["VIEWER"],
            json={
                "q": "维护",
                "mode": mode,
                "document_ids": [doc_id],
                "formats": ["csv"],
            },
        )
        assert response.status_code == 404, response.text
        assert response.json()["code"] == "KG.RESOURCE_NOT_FOUND"


@pytest.mark.parametrize("scope", [{"document_ids": ["a"] * 101}, {"formats": ["pdf"]}])
def test_scope_request_validation(setup: RetrievalSetup, scope: dict[str, Any]) -> None:
    client, _, tokens = setup
    response = scoped_search(setup, create(client, tokens), **scope)
    assert response.status_code == 422


@pytest.mark.parametrize("mode", ["KEYWORD", "SEMANTIC", "HYBRID"])
def test_archived_owned_scope_is_valid_and_excluded(
    setup: RetrievalSetup, monkeypatch: pytest.MonkeyPatch, mode: str
) -> None:
    client, factory, tokens = setup
    configure_models(factory, monkeypatch)
    kb = create(client, tokens)
    document = upload(client, factory, tokens, kb, "维护归档内容。")
    with bound_scope(factory) as session:
        service.set_document_archived(session, kb["id"], document["id"], True, 1)
    response = scoped_search(setup, kb, mode=mode, document_ids=[document["id"]])
    assert response.status_code == 200, response.text
    assert response.json()["items"] == []
    assert set(response.json()["coverage"].values()) == {0}


def test_scoped_coverage_retains_overlapping_latest_task_counts(
    setup: RetrievalSetup, monkeypatch: pytest.MonkeyPatch
) -> None:
    client, factory, tokens = setup
    configure_models(factory, monkeypatch)
    kb = create(client, tokens)
    documents = [
        upload(client, factory, tokens, kb, f"维护第{i}份。", f"{i}.txt")
        for i in range(4)
    ]
    upload(client, factory, tokens, kb, "维护不计入范围。", "outside.md")
    invalid_upload = client.post(
        f"/api/v1/knowledge-bases/{kb['id']}/documents",
        headers={**tokens["EDITOR"], "Content-Type": "application/octet-stream"},
        params={"filename": "invalid.txt"},
        content=b"\xff",
    )
    assert invalid_upload.status_code == 201, invalid_upload.text
    invalid_id = invalid_upload.json()["id"]
    with bound_scope(factory) as session:
        invalid_claim = service.claim_task(session, "failed-first-upload")
    assert invalid_claim is not None
    asyncio.run(KnowledgeRuntime(factory).process_claim(invalid_claim))
    with bound_scope(factory) as session:
        service.queue_document(session, kb["id"], documents[0]["id"], 1)
    with bound_scope(factory) as session:
        claim = service.claim_task(session, "failed-retry")
        assert claim is not None
        service.finish_failure(
            session, claim, ErrorCode.INTERNAL_ERROR.value, "test_failure"
        )
        service.queue_document(session, kb["id"], documents[1]["id"], 1)
        partial = session.scalar(
            select(service.KnowledgeTask).where(
                service.KnowledgeTask.document_id == documents[2]["id"]
            )
        )
        assert partial is not None
        partial.status = "PARTIAL"
        index = session.scalar(
            select(KnowledgeIndex).where(
                KnowledgeIndex.document_id == documents[2]["id"]
            )
        )
        assert index is not None
        index.semantic_status = "FAILED"
        service.set_document_archived(session, kb["id"], documents[3]["id"], True, 1)
    response = scoped_search(
        setup,
        kb,
        mode="HYBRID",
        document_ids=[*[d["id"] for d in documents], invalid_id],
        formats=["txt"],
    )
    assert response.status_code == 200, response.text
    assert response.json()["coverage"] == {
        "total_documents": 4,
        "searchable_documents": 3,
        "semantic_documents": 2,
        "failed_documents": 2,
        "processing_documents": 1,
        "partial_documents": 1,
        "searched_chunks": 3,
        "excluded_semantic_chunks": 1,
    }


@pytest.mark.parametrize("mode", ["KEYWORD", "SEMANTIC", "HYBRID"])
def test_answer_scope_keeps_default_top_k_and_six_source_budget(
    setup: RetrievalSetup, monkeypatch: pytest.MonkeyPatch, mode: str
) -> None:
    client, factory, tokens = setup
    configure_models(factory, monkeypatch)
    kb = create(client, tokens)
    selected = upload(
        client,
        factory,
        tokens,
        kb,
        "\n\n".join(f"维护第{i}条说明。" for i in range(12)),
        "selected.md",
    )
    upload(client, factory, tokens, kb, "维护维护维护排除内容。", "outside.txt")
    supplied: list[list[dict[str, str]]] = []

    def respond(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content)
        if request.url.path.endswith("embeddings"):
            return embedding_response([[1.0, 0.0] for _ in payload["input"]])
        evidence = json.loads(payload["messages"][1]["content"])["evidence"]
        supplied.append(evidence)
        answer = {
            "status": "ANSWERED",
            "citations": [
                {"chunk_id": e["chunk_id"], "quote": e["text"]} for e in evidence
            ],
        }
        return httpx.Response(
            200, json={"choices": [{"message": {"content": json.dumps(answer)}}]}
        )

    mock_transport(monkeypatch, respond)
    response = client.post(
        f"/api/v1/knowledge-bases/{kb['id']}/answer",
        headers=tokens["VIEWER"],
        json={
            "q": "维护",
            "mode": mode,
            "document_ids": [selected["id"]],
            "formats": ["md"],
        },
    )
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["retrieval"]["top_k"] == 10
    assert len(result["retrieval"]["items"]) == 10
    assert len(supplied) == 1 and len(supplied[0]) == len(result["citations"]) == 6
    assert {i["document_id"] for i in result["retrieval"]["items"]} == {selected["id"]}
    assert [e["chunk_id"] for e in supplied[0]] == [
        e["chunk_id"] for e in result["retrieval"]["items"][:6]
    ]
    assert {c["source"]["document_id"] for c in result["citations"]} == {selected["id"]}


def pinned_path(kb: dict[str, Any], document: dict[str, Any]) -> str:
    return (
        f"/api/v1/knowledge-bases/{kb['id']}/documents/{document['id']}"
        f"/indexes/{document['active_index']['id']}"
    )


def ready_document(
    setup: RetrievalSetup, kb: dict[str, Any], text: str, filename: str = "source.md"
) -> dict[str, Any]:
    client, factory, tokens = setup
    document = upload(client, factory, tokens, kb, text, filename)
    return client.get(
        f"/api/v1/knowledge-bases/{kb['id']}/documents/{document['id']}",
        headers=tokens["VIEWER"],
    ).json()


def test_unicode_source_pages_and_offset_navigation_are_read_only(
    setup: RetrievalSetup,
) -> None:
    client, factory, tokens = setup
    kb = create(client, tokens)
    source = "\ufeff# 标题 😀\r\n\r\n" + "\r\n\r\n".join(
        f"第{i}段：e\u0301 和😀设备维护。" for i in range(24)
    )
    document = ready_document(setup, kb, source)
    path = pinned_path(kb, document)
    generation = document["active_generation"]
    statements: list[str] = []
    engine = factory.kw["bind"]

    def observe(
        _connection: Any,
        _cursor: Any,
        statement: str,
        _params: Any,
        _context: Any,
        _many: bool,
    ) -> None:
        statements.append(statement)

    event.listen(engine, "before_cursor_execute", observe)
    try:
        response = client.get(
            path + "/content",
            headers=tokens["VIEWER"],
            params={"generation": generation},
        )
        assert response.status_code == 200, response.text
        assert envelope(response)["code"] == "KG.OK"
        content = response.json()
        assert content["normalized_text"].startswith("# 标题 😀\n\n第0段：é")
        assert content["warnings"] == []
        chunks: list[dict[str, Any]] = []
        for page in (1, 2, 3):
            response = client.get(
                path + "/chunks",
                headers=tokens["VIEWER"],
                params={"generation": generation, "page": page},
            )
            assert response.status_code == 200, response.text
            data = response.json()
            assert (
                data["total"] == 25 and data["page_size"] == 10 and data["page"] == page
            )
            chunks.extend(data["items"])
        assert [chunk["ordinal"] for chunk in chunks] == list(range(1, 26))
        assert len({chunk["id"] for chunk in chunks}) == 25
        offsets = [chunk["location"]["start_offset"] for chunk in chunks]
        assert offsets == sorted(offsets)
        for chunk in chunks:
            assert chunk["document_id"] == document["id"]
            assert chunk["index_id"] == document["active_index"]["id"]
            assert chunk["generation"] == generation
            loc = chunk["location"]
            assert (
                content["normalized_text"][loc["start_offset"] : loc["end_offset"]]
                == chunk["text"]
            )
        target = chunks[16]
        for offset, expected_page in (
            (target["location"]["start_offset"] + 3, 2),
            (target["location"]["end_offset"], 2),  # Gap: nearest preceding chunk.
            (0, 1),
            (len(content["normalized_text"]) + 100, 3),
        ):
            result = client.get(
                path + "/chunks",
                headers=tokens["VIEWER"],
                params={"generation": generation, "page": 99, "offset": offset},
            ).json()
            assert result["page"] == expected_page
            assert (
                result["items"] == chunks[(expected_page - 1) * 10 : expected_page * 10]
            )
        assert (
            client.get(
                path + "/chunks",
                headers=tokens["VIEWER"],
                params={"generation": generation, "page": 99},
            ).json()["items"]
            == []
        )
        # Navigate backwards with the same pin after jumping by source offset.
        previous = client.get(
            path + "/chunks",
            headers=tokens["VIEWER"],
            params={"generation": generation, "page": 1},
        ).json()
        assert previous["items"] == chunks[:10]
    finally:
        event.remove(engine, "before_cursor_execute", observe)
    assert statements and all(
        statement.lstrip().upper().startswith("SELECT") for statement in statements
    )
    assert not any("FOR UPDATE" in statement.upper() for statement in statements)


@pytest.mark.parametrize("endpoint", ["content", "chunks"])
def test_pinned_read_ownership_generation_and_archived_history(
    setup: RetrievalSetup, endpoint: str
) -> None:
    client, _, tokens = setup
    kb = create(client, tokens)
    other = create(client, tokens, "Other")
    document = ready_document(setup, kb, "维护源文档。")
    second = ready_document(setup, kb, "维护第二文档。")
    path = pinned_path(kb, document) + "/" + endpoint
    headers = tokens["VIEWER"]
    generation = document["active_generation"]
    assert client.get(path, params={"generation": generation}).status_code == 401
    for bad_path in (
        path.replace(f"knowledge-bases/{kb['id']}/", f"knowledge-bases/{other['id']}/"),
        path.replace(document["id"], second["id"]),
        path.replace(document["id"], "missing-document"),
        path.replace(document["active_index"]["id"], "missing-index"),
    ):
        response = client.get(
            bad_path, headers=headers, params={"generation": generation}
        )
        assert response.status_code == 404, response.text
        assert response.json()["code"] == "KG.RESOURCE_NOT_FOUND"
    mismatch = client.get(path, headers=headers, params={"generation": generation + 1})
    assert mismatch.status_code == 409
    assert mismatch.json()["params"]["reason"] == "knowledge_index_changed"
    assert client.get(path, headers=headers).status_code == 422
    for params in (
        {"generation": 0},
        {"generation": generation, "offset": -1}
        if endpoint == "chunks"
        else {"generation": -1},
    ):
        assert client.get(path, headers=headers, params=params).status_code == 422
    if endpoint == "chunks":
        for params in ({"page": 0}, {"page_size": 0}, {"page_size": 101}):
            assert (
                client.get(
                    path, headers=headers, params={"generation": generation, **params}
                ).status_code
                == 422
            )
    archive = client.post(
        f"/api/v1/knowledge-bases/{kb['id']}/documents/{document['id']}/archive",
        headers={**tokens["EDITOR"], "If-Match": str(document["revision"])},
    )
    assert archive.status_code == 200
    base_archive = client.post(
        f"/api/v1/knowledge-bases/{kb['id']}/archive",
        headers={**tokens["EDITOR"], "If-Match": str(kb["revision"])},
    )
    assert base_archive.status_code == 200
    assert (
        client.get(path, headers=headers, params={"generation": generation}).status_code
        == 200
    )


@pytest.mark.parametrize("endpoint", ["content", "chunks"])
def test_staged_failed_retry_and_active_change_preserve_pin_boundaries(
    setup: RetrievalSetup, endpoint: str
) -> None:
    client, factory, tokens = setup
    kb = create(client, tokens)
    document = ready_document(setup, kb, "维护旧活动索引。")
    path = pinned_path(kb, document)
    old_generation = document["active_generation"]
    old_chunks = client.get(
        path + "/chunks",
        headers=tokens["VIEWER"],
        params={"generation": old_generation},
    ).json()
    with bound_scope(factory) as session:
        service.queue_document(session, kb["id"], document["id"], document["revision"])
    with bound_scope(factory) as session:
        claim = service.claim_task(session, "staged-test")
        assert claim is not None
        parsed = parse_knowledge_file(
            claim.content, filename=claim.filename, content_type=claim.media_type
        )
        staged = service.stage_index(
            session,
            claim,
            parsed,
            embedding_version="failed-test",
            embedding_model="test-model",
        )
        assert staged is not None
    staged_path = path.replace(document["active_index"]["id"], staged)
    rejected = client.get(
        staged_path + "/" + endpoint,
        headers=tokens["VIEWER"],
        params={"generation": claim.generation},
    )
    assert rejected.status_code == 409
    assert rejected.json()["params"]["reason"] == "knowledge_index_changed"
    assert (
        client.get(
            path + "/" + endpoint,
            headers=tokens["VIEWER"],
            params={"generation": old_generation},
        ).status_code
        == 200
    )
    with bound_scope(factory) as session:
        assert not service.publish_index(
            session,
            claim,
            staged,
            None,
            error_code=ErrorCode.LLM_UNAVAILABLE.value,
            error_reason="test_embedding_failure",
        )
    assert (
        client.get(
            path + "/" + endpoint,
            headers=tokens["VIEWER"],
            params={"generation": old_generation},
        ).status_code
        == 200
    )
    assert (
        client.get(
            staged_path + "/" + endpoint,
            headers=tokens["VIEWER"],
            params={"generation": claim.generation},
        ).status_code
        == 409
    )
    with bound_scope(factory) as session:
        doc = session.get(KnowledgeDocument, document["id"])
        assert doc is not None
        service.queue_document(session, kb["id"], doc.id, doc.revision)
    with bound_scope(factory) as session:
        next_claim = service.claim_task(session, "successful-retry")
    assert next_claim is not None
    asyncio.run(KnowledgeRuntime(factory).process_claim(next_claim))
    response = client.get(
        path + "/" + endpoint,
        headers=tokens["VIEWER"],
        params={"generation": old_generation},
    )
    assert response.status_code == 409
    assert response.json()["params"]["reason"] == "knowledge_index_changed"
    historical = client.get(
        f"/api/v1/knowledge-bases/{kb['id']}/evidence/{old_chunks['items'][0]['id']}",
        headers=tokens["VIEWER"],
    )
    assert historical.status_code == 200 and historical.json()["historical"]
    assert historical.json()["hit"]["generation"] == old_generation


@pytest.mark.parametrize("endpoint", ["content", "chunks"])
def test_active_pointer_change_during_read_rejects_obsolete_response(
    setup: RetrievalSetup, monkeypatch: pytest.MonkeyPatch, endpoint: str
) -> None:
    client, factory, tokens = setup
    kb = create(client, tokens)
    document = ready_document(setup, kb, "维护索引变更。")
    original = content_service._active_index
    calls = 0

    def changed(
        session: Session, kb_id: int, doc_id: str, index_id: str, generation: int
    ) -> KnowledgeIndex:
        nonlocal calls
        calls += 1
        if calls == 2:
            with bound_scope(factory) as writer:
                doc = writer.get(KnowledgeDocument, doc_id)
                assert doc is not None
                service.queue_document(writer, kb_id, doc_id, doc.revision)
            with bound_scope(factory) as writer:
                claim = service.claim_task(writer, "change-during-read")
            assert claim is not None
            asyncio.run(KnowledgeRuntime(factory).process_claim(claim))
        return original(session, kb_id, doc_id, index_id, generation)

    monkeypatch.setattr(content_service, "_active_index", changed)
    response = client.get(
        pinned_path(kb, document) + "/" + endpoint,
        headers=tokens["VIEWER"],
        params={"generation": document["active_generation"]},
    )
    assert response.status_code == 409, response.text
    assert response.json()["params"]["reason"] == "knowledge_index_changed"
    assert calls == 2


def test_source_order_breaks_equal_offsets_by_end_then_stable_id(
    setup: RetrievalSetup,
) -> None:
    client, factory, tokens = setup
    kb = create(client, tokens)
    document = ready_document(setup, kb, "维护顺序。")
    index_id = document["active_index"]["id"]
    with bound_scope(factory) as session:
        original = session.scalar(
            select(KnowledgeChunk).where(KnowledgeChunk.index_id == index_id)
        )
        assert original is not None
        location = original.location
        session.delete(original)
        session.flush()
        for chunk_id, end in (("z", 2), ("b", 3), ("a", 3)):
            session.add(
                KnowledgeChunk(
                    id=f"{index_id}:{chunk_id}",
                    index_id=index_id,
                    text="维护顺"[:end],
                    location={**location, "end_offset": end},
                )
            )
    response = client.get(
        pinned_path(kb, document) + "/chunks",
        headers=tokens["VIEWER"],
        params={"generation": document["active_generation"], "page_size": 2},
    )
    assert response.status_code == 200, response.text
    data = response.json()
    assert [chunk["id"] for chunk in data["items"]] == [
        f"{index_id}:z",
        f"{index_id}:a",
    ]
    assert [chunk["ordinal"] for chunk in data["items"]] == [1, 2]


def test_content_returns_structured_parse_warnings(setup: RetrievalSetup) -> None:
    client, _, tokens = setup
    kb = create(client, tokens)
    text = '维护,正常\n"invalid'
    parsed = parse_knowledge_file(text.encode(), filename="partial.csv")
    assert parsed.partial
    document = ready_document(setup, kb, text, "partial.csv")
    response = client.get(
        pinned_path(kb, document) + "/content",
        headers=tokens["VIEWER"],
        params={"generation": document["active_generation"]},
    )
    assert response.status_code == 200, response.text
    assert response.json()["warnings"] == [asdict(w) for w in parsed.warnings]
    assert response.json()["normalized_text"] == parsed.normalized_text
