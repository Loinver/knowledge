"""Read-only, independently pinned source content and source-order chunk pages."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.error_codes import ErrorCode
from app.core.errors import KGError
from app.domain.knowledge_retrieval import readable_base
from app.models.knowledge import KnowledgeChunk, KnowledgeDocument, KnowledgeIndex
from app.schemas.knowledge import (
    KnowledgeChunkOut,
    KnowledgeChunkPage,
    KnowledgeContentOut,
    KnowledgeLocation,
)


def _active_index(
    session: Session, kb_id: int, document_id: str, index_id: str, generation: int
) -> KnowledgeIndex:
    # Archives preserve readable history, but unpublished/staged indexes never
    # become available through these endpoints. Refresh cached identities too.
    readable_base(session, kb_id, active=False)
    document = session.get(KnowledgeDocument, document_id, populate_existing=True)
    if document is None or document.kb_id != kb_id:
        raise KGError(ErrorCode.RESOURCE_NOT_FOUND)
    index = session.get(KnowledgeIndex, index_id, populate_existing=True)
    if index is None or index.document_id != document_id:
        raise KGError(ErrorCode.RESOURCE_NOT_FOUND)
    if index.generation != generation or document.active_generation != generation:
        raise KGError(
            ErrorCode.REVISION_CONFLICT, {"reason": "knowledge_index_changed"}
        )
    return index


def document_content(
    session: Session, kb_id: int, document_id: str, index_id: str, generation: int
) -> KnowledgeContentOut:
    index = _active_index(session, kb_id, document_id, index_id, generation)
    result = KnowledgeContentOut(
        document_id=document_id,
        index_id=index.id,
        generation=index.generation,
        normalized_text=index.normalized_text,
        warnings=index.warnings,
    )
    # Publication can occur while reading deferred source text. Reject a changed
    # active pointer instead of returning a fresh response for an obsolete pin.
    _active_index(session, kb_id, document_id, index_id, generation)
    return result


def document_chunks(
    session: Session,
    kb_id: int,
    document_id: str,
    index_id: str,
    generation: int,
    *,
    page: int = 1,
    page_size: int = 10,
    offset: int | None = None,
) -> KnowledgeChunkPage:
    _active_index(session, kb_id, document_id, index_id, generation)
    order = (
        KnowledgeChunk.location["start_offset"].as_integer(),
        KnowledgeChunk.location["end_offset"].as_integer(),
        KnowledgeChunk.id,
    )
    # The model has no native ordinal. Read only bounded location metadata to
    # resolve a codepoint offset; full chunk texts are fetched for one page only.
    locations = [
        KnowledgeLocation.model_validate(location)
        for location in session.scalars(
            select(KnowledgeChunk.location)
            .where(KnowledgeChunk.index_id == index_id)
            .order_by(*order)
        )
    ]
    if offset is not None:
        page = 1
        if locations:

            def distance(position: int) -> tuple[int, bool, int]:
                location = locations[position]
                return (
                    max(
                        location.start_offset - offset, offset - location.end_offset, 0
                    ),
                    not location.start_offset <= offset < location.end_offset,
                    position,
                )

            position = min(range(len(locations)), key=distance)
            page = position // page_size + 1
    start = (page - 1) * page_size
    chunks = session.scalars(
        select(KnowledgeChunk)
        .where(KnowledgeChunk.index_id == index_id)
        .order_by(*order)
        .offset(start)
        .limit(page_size)
    )
    result = KnowledgeChunkPage(
        document_id=document_id,
        index_id=index_id,
        generation=generation,
        items=[
            KnowledgeChunkOut(
                id=chunk.id,
                document_id=document_id,
                index_id=index_id,
                generation=generation,
                text=chunk.text,
                location=KnowledgeLocation.model_validate(chunk.location),
                section=chunk.section,
                ordinal=ordinal,
            )
            for ordinal, chunk in enumerate(chunks, start=start + 1)
        ],
        total=len(locations),
        page=page,
        page_size=page_size,
    )
    _active_index(session, kb_id, document_id, index_id, generation)
    return result
