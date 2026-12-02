"""业务域管理路由（H-10）。"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Header, Query
from sqlalchemy.orm import Session

from app.api.v1.asset_audit_context import audit_asset, audit_created
from app.core.db import get_session
from app.domain.domain_service import (
    add_member,
    check_publish,
    create_domain,
    delete_domain,
    get_domain,
    list_domains,
    list_members,
    publish_domain,
    remove_member,
    update_domain,
)
from app.models.asset_audit import AssetAuditAction, AssetType
from app.schemas.domain import (
    DomainBrief,
    DomainCreate,
    DomainMemberAdd,
    DomainMemberOut,
    DomainOut,
    DomainPublishResult,
    DomainUpdate,
    PublishCheckResult,
)
from app.schemas.response import ApiResponse, ErrorResponse

router = APIRouter(prefix="/domains", tags=["domains"])


@router.get("", response_model=ApiResponse[list[DomainBrief]])
def list_domain(
    q: str = Query(""),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    session: Session = Depends(get_session),
) -> list[DomainBrief]:
    items, _total = list_domains(session, q, page, page_size)
    return [DomainBrief.model_validate(i) for i in items]


@router.post("", response_model=ApiResponse[DomainOut], status_code=201)
@audit_asset(AssetAuditAction.CREATE, AssetType.BUSINESS_DOMAIN)
def create_domain_endpoint(
    payload: DomainCreate, session: Session = Depends(get_session)
) -> DomainOut:
    domain = create_domain(session, payload)
    audit_created(session, domain.id)
    session.commit()
    return DomainOut.model_validate(domain)


@router.get("/{domain_id}", response_model=ApiResponse[DomainOut])
def get_domain_endpoint(
    domain_id: int, session: Session = Depends(get_session)
) -> DomainOut:
    domain = get_domain(session, domain_id)
    return DomainOut.model_validate(domain)


@router.put("/{domain_id}", response_model=ApiResponse[DomainOut])
@audit_asset(AssetAuditAction.EDIT, AssetType.BUSINESS_DOMAIN, "domain_id")
def update_domain_endpoint(
    domain_id: int,
    payload: DomainUpdate,
    session: Session = Depends(get_session),
) -> DomainOut:
    domain = get_domain(session, domain_id)
    update_domain(session, domain, payload)
    session.commit()
    return DomainOut.model_validate(domain)


@router.delete("/{domain_id}", response_model=ApiResponse[None])
@audit_asset(AssetAuditAction.DELETE, AssetType.BUSINESS_DOMAIN, "domain_id")
def remove_domain_endpoint(
    domain_id: int, session: Session = Depends(get_session)
) -> None:
    """删除业务域；有子域一律拒绝。成员归属随域删除，成员资源不动。"""
    delete_domain(session, domain_id)
    session.commit()


@router.get("/{domain_id}/members", response_model=ApiResponse[list[DomainMemberOut]])
def list_members_endpoint(
    domain_id: int, session: Session = Depends(get_session)
) -> list[DomainMemberOut]:
    members = list_members(session, domain_id)
    return [DomainMemberOut.model_validate(m) for m in members]


@router.post(
    "/{domain_id}/members", response_model=ApiResponse[DomainMemberOut], status_code=201
)
@audit_asset(AssetAuditAction.ASSEMBLE, AssetType.BUSINESS_DOMAIN, "domain_id")
def add_member_endpoint(
    domain_id: int,
    payload: DomainMemberAdd,
    session: Session = Depends(get_session),
) -> DomainMemberOut:
    member = add_member(session, domain_id, payload)
    session.commit()
    return DomainMemberOut.model_validate(member)


@router.delete("/{domain_id}/members/{member_id}", response_model=ApiResponse[None])
@audit_asset(AssetAuditAction.ASSEMBLE, AssetType.BUSINESS_DOMAIN, "domain_id")
def remove_member_endpoint(
    domain_id: int,
    member_id: int,
    if_edit_match: int | None = Header(None, ge=0),
    session: Session = Depends(get_session),
) -> None:
    remove_member(session, domain_id, member_id, if_edit_match)
    session.commit()


@router.get(
    "/{domain_id}/publish-check", response_model=ApiResponse[PublishCheckResult]
)
def publish_check_endpoint(
    domain_id: int, session: Session = Depends(get_session)
) -> PublishCheckResult:
    domain = get_domain(session, domain_id)
    return check_publish(session, domain)


# Legacy callers read revision at the top level; preserve that response contract.
@router.post("/{domain_id}/publish", response_model=DomainPublishResult)
@audit_asset(AssetAuditAction.PUBLISH, AssetType.BUSINESS_DOMAIN, "domain_id")
def publish_domain_endpoint(
    domain_id: int,
    if_edit_match: int | None = Header(None, ge=0),
    session: Session = Depends(get_session),
) -> DomainPublishResult:
    return _publish_domain(session, domain_id, if_edit_match)


@router.post(
    "/{domain_id}/publications",
    response_model=ApiResponse[DomainPublishResult],
    responses={
        401: {"model": ErrorResponse},
        403: {"model": ErrorResponse},
        404: {"model": ErrorResponse},
        409: {"model": ErrorResponse},
        422: {"model": ErrorResponse, "description": "Unprocessable Content"},
    },
)
@audit_asset(AssetAuditAction.PUBLISH, AssetType.BUSINESS_DOMAIN, "domain_id")
def create_domain_publication(
    domain_id: int,
    if_edit_match: int = Header(..., ge=0),
    session: Session = Depends(get_session),
) -> DomainPublishResult:
    return _publish_domain(session, domain_id, if_edit_match)


def _publish_domain(
    session: Session, domain_id: int, if_edit_match: int | None
) -> DomainPublishResult:
    domain = get_domain(session, domain_id)
    revision = publish_domain(session, domain, if_edit_match)
    edit_revision = domain.edit_revision
    session.commit()
    return DomainPublishResult(revision=revision, edit_revision=edit_revision)
