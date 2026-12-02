"""在既有 auth_token 行中维护浏览器 family，传输令牌沿用不透明随机串。"""

from __future__ import annotations

import secrets
from datetime import timedelta

from sqlalchemy import or_, select, update
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.error_codes import ErrorCode
from app.core.errors import KGError
from app.domain import account_service
from app.models.account import AuthToken, User
from app.models.enums import AuditAction, AuditResult, AuthTokenKind
from app.schemas.account import PasswordChange, TokenPair


def _browser_hash(raw: str, family: int | None = None) -> str:
    return account_service._browser_token_hash(raw, family)


def _find_refresh(session: Session, raw: str | None) -> AuthToken | None:
    if not raw:
        return None
    prefix = _browser_hash(raw)
    # 固定摘要前缀的范围查询可使用既有 token_hash 索引。
    return session.scalar(
        select(AuthToken)
        .where(
            AuthToken.kind == AuthTokenKind.REFRESH,
            AuthToken.token_hash >= prefix,
            AuthToken.token_hash < prefix + "~",
            AuthToken.token_hash.startswith(prefix, autoescape=True),
        )
        .execution_options(populate_existing=True)
    )


def _family_id(refresh: AuthToken) -> int:
    return int(refresh.token_hash.rsplit(":", 1)[1], 16)


def bind_browser_session(session: Session, tokens: TokenPair) -> TokenPair:
    """以 access 主键绑定刚签发的一对凭据，旧 JSON 查询不匹配刷新摘要。"""
    session.flush()
    access = account_service._load_token(
        session, tokens.access_token, AuthTokenKind.ACCESS
    )
    refresh = account_service._load_token(
        session, tokens.refresh_token, AuthTokenKind.REFRESH
    )
    access.token_hash = _browser_hash(tokens.access_token, access.id)
    refresh.token_hash = _browser_hash(tokens.refresh_token, access.id)
    session.flush()
    return tokens


def _locked_pair(session: Session, raw: str) -> tuple[User, AuthToken, AuthToken]:
    refresh = _find_refresh(session, raw)
    if refresh is None:
        raise KGError(ErrorCode.TOKEN_EXPIRED, {"reason": "token_invalid"})
    user = account_service._lock_session_user(session, refresh.user_id)
    refresh = _find_refresh(session, raw)
    if (
        refresh is None
        or refresh.revoked_at is not None
        or account_service._as_utc(refresh.expires_at) <= account_service._now()
    ):
        raise KGError(ErrorCode.TOKEN_EXPIRED, {"reason": "token_invalid"})
    access = session.get(AuthToken, _family_id(refresh), populate_existing=True)
    if (
        access is None
        or access.kind != AuthTokenKind.ACCESS
        or access.user_id != user.id
    ):
        raise KGError(ErrorCode.TOKEN_EXPIRED, {"reason": "token_invalid"})
    return user, access, refresh


def _rotate_pair(session: Session, access: AuthToken, refresh: AuthToken) -> TokenPair:
    settings = get_settings()
    now = account_service._now()
    tokens = TokenPair(
        access_token=secrets.token_urlsafe(account_service.TOKEN_BYTES),
        refresh_token=secrets.token_urlsafe(account_service.TOKEN_BYTES),
        expires_in=settings.access_token_ttl_seconds,
    )
    history = [
        AuthToken(
            user_id=access.user_id,
            kind=AuthTokenKind.ACCESS,
            token_hash=access.token_hash,
            expires_at=access.expires_at,
            # 续期保留各标签已取得的 access 到原期限；改密预先整族吊销。
            revoked_at=access.revoked_at,
        ),
        AuthToken(
            user_id=refresh.user_id,
            kind=AuthTokenKind.REFRESH,
            token_hash=refresh.token_hash,
            expires_at=refresh.expires_at,
            revoked_at=now,
        ),
    ]
    # 先更新固定行释放旧摘要，再保存历史 access 和已消费的 refresh。
    replaced = session.scalar(
        update(AuthToken)
        .where(AuthToken.id == refresh.id, AuthToken.token_hash == refresh.token_hash)
        .values(
            token_hash=_browser_hash(tokens.refresh_token, access.id),
            expires_at=now + timedelta(seconds=settings.refresh_token_ttl_seconds),
            revoked_at=None,
        )
        .returning(AuthToken.id)
        .execution_options(synchronize_session="fetch")
    )
    if replaced is None:
        raise KGError(ErrorCode.TOKEN_EXPIRED, {"reason": "token_invalid"})
    access.token_hash = _browser_hash(tokens.access_token, access.id)
    access.expires_at = now + timedelta(seconds=settings.access_token_ttl_seconds)
    access.revoked_at = None
    session.add_all(history)
    session.flush()
    return tokens


def refresh_browser_session(session: Session, raw: str) -> TokenPair:
    _user, access, refresh = _locked_pair(session, raw)
    return _rotate_pair(session, access, refresh)


def change_browser_password(
    session: Session,
    raw_refresh: str,
    raw_access: str,
    payload: PasswordChange,
    ip: str | None,
) -> TokenPair:
    user, access, refresh = _locked_pair(session, raw_refresh)
    presented = account_service._load_token(session, raw_access, AuthTokenKind.ACCESS)
    if presented.user_id != user.id or presented.token_hash != _browser_hash(
        raw_access, access.id
    ):
        raise KGError(ErrorCode.FORBIDDEN, {"reason": "session_mismatch"})
    if not account_service.verify_password(payload.old_password, user.password_hash):
        account_service.record_audit(
            session,
            AuditAction.PASSWORD_CHANGED,
            user.username,
            AuditResult.FAILED,
            actor_id=user.id,
            ip=ip,
        )
        raise KGError(ErrorCode.OLD_PASSWORD_INVALID)
    account_service._validate_password(payload.new_password)
    user.password_hash = account_service.hash_password(payload.new_password)
    account_service._revoke_tokens(session, user.id)
    account_service.record_audit(
        session,
        AuditAction.PASSWORD_CHANGED,
        user.username,
        AuditResult.OK,
        actor_id=user.id,
        ip=ip,
    )
    # 浏览器改密重新激活当前固定 family 的新凭据。
    return _rotate_pair(session, access, refresh)


def logout_browser_session(
    session: Session, raw_refresh: str | None, raw_access: str | None, ip: str | None
) -> None:
    refresh = _find_refresh(session, raw_refresh)
    if refresh is None:
        return
    family = _family_id(refresh)
    user = account_service._lock_session_user(
        session, refresh.user_id, allow_disabled=True
    )
    access = session.get(AuthToken, family, populate_existing=True)
    if (
        access is None
        or access.user_id != user.id
        or access.kind != AuthTokenKind.ACCESS
    ):
        raise KGError(ErrorCode.TOKEN_EXPIRED, {"reason": "token_invalid"})
    if raw_access and access.token_hash != _browser_hash(raw_access, family):
        historical = session.scalar(
            select(AuthToken.id).where(
                AuthToken.user_id == user.id,
                AuthToken.kind == AuthTokenKind.ACCESS,
                AuthToken.token_hash == _browser_hash(raw_access, family),
            )
        )
        if historical is None:
            raise KGError(ErrorCode.FORBIDDEN, {"reason": "session_mismatch"})
    revoked = session.scalars(
        update(AuthToken)
        .where(
            AuthToken.user_id == user.id,
            AuthToken.revoked_at.is_(None),
            or_(
                AuthToken.id == family,
                AuthToken.token_hash.startswith("b:")
                & AuthToken.token_hash.endswith(f":{family:x}"),
            ),
        )
        .values(revoked_at=account_service._now())
        .returning(AuthToken.id)
        .execution_options(synchronize_session="fetch")
    ).all()
    if revoked:
        account_service.record_audit(
            session,
            AuditAction.LOGOUT,
            user.username,
            AuditResult.OK,
            actor_id=user.id,
            ip=ip,
        )
