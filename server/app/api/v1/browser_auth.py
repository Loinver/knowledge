"""显式启用的同源 HTTPS 浏览器认证入口。"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Header, Request, Response
from sqlalchemy.orm import Session

from app.api.v1.deps import access_token, client_ip
from app.core.config import get_settings
from app.core.db import get_session
from app.core.error_codes import ErrorCode
from app.core.errors import KGError
from app.domain import account_service, browser_session_service
from app.schemas.account import (
    BrowserAccess,
    LoginRequest,
    PasswordChange,
    RegisterRequest,
    TokenPair,
)
from app.schemas.response import ApiResponse, ErrorResponse

REFRESH_COOKIE = "__Host-kg-refresh"
router = APIRouter(
    prefix="/browser",
    tags=["browser-auth"],
    responses={
        400: {"model": ErrorResponse},
        401: {"model": ErrorResponse},
        403: {"model": ErrorResponse},
        409: {"model": ErrorResponse},
        422: {"model": ErrorResponse, "description": "Unprocessable Content"},
        429: {"model": ErrorResponse},
    },
)


def _check_origin(request: Request, expected: str, origin: str, csrf: str) -> None:
    target = str(request.url.replace(path="", query="", fragment=""))
    if (
        request.url.scheme != "https"
        or origin != expected
        or target != expected
        or csrf != "1"
        or len(request.headers.getlist("origin")) != 1
        or len(request.headers.getlist("x-kg-csrf")) != 1
    ):
        raise KGError(ErrorCode.FORBIDDEN, {"reason": "browser_origin_required"})


def require_browser_session(
    request: Request,
    origin: str = Header(..., alias="Origin"),
    csrf: str = Header(..., alias="X-KG-CSRF"),
) -> str:
    expected = get_settings().browser_session_origin
    if not expected:
        raise KGError(ErrorCode.FORBIDDEN, {"reason": "browser_session_disabled"})
    _check_origin(request, expected, origin, csrf)
    return expected


def require_safe_logout(
    request: Request,
    origin: str = Header(..., alias="Origin"),
    csrf: str = Header(..., alias="X-KG-CSRF"),
) -> None:
    expected = get_settings().browser_session_origin
    if not expected:
        expected = str(request.url.replace(path="", query="", fragment=""))
    _check_origin(request, expected, origin, csrf)


def _refresh_cookie(request: Request) -> str:
    raw = request.cookies.get(REFRESH_COOKIE)
    if not raw:
        raise KGError(ErrorCode.TOKEN_EXPIRED, {"reason": "missing_token"})
    return raw


def _browser_access(response: Response, tokens: TokenPair) -> BrowserAccess:
    response.set_cookie(
        REFRESH_COOKIE,
        tokens.refresh_token,
        max_age=get_settings().refresh_token_ttl_seconds,
        httponly=True,
        secure=True,
        samesite="strict",
        path="/",
    )
    response.headers["Cache-Control"] = "no-store"
    return BrowserAccess(access_token=tokens.access_token, expires_in=tokens.expires_in)


@router.post("/login", response_model=ApiResponse[BrowserAccess])
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    origin: str = Depends(require_browser_session),
    session: Session = Depends(get_session),
) -> BrowserAccess:
    try:
        user = account_service.authenticate(
            session, payload.account, payload.password, client_ip(request)
        )
    except KGError:
        session.commit()
        raise
    tokens = browser_session_service.bind_browser_session(
        session, account_service.issue_session(session, user)
    )
    session.commit()
    return _browser_access(response, tokens)


@router.post("/register", response_model=ApiResponse[BrowserAccess], status_code=201)
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    origin: str = Depends(require_browser_session),
    session: Session = Depends(get_session),
) -> BrowserAccess:
    _user, tokens = account_service.register(session, payload, client_ip(request))
    tokens = browser_session_service.bind_browser_session(session, tokens)
    session.commit()
    return _browser_access(response, tokens)


@router.post("/refresh", response_model=ApiResponse[BrowserAccess])
def refresh(
    request: Request,
    response: Response,
    origin: str = Depends(require_browser_session),
    session: Session = Depends(get_session),
) -> BrowserAccess:
    tokens = browser_session_service.refresh_browser_session(
        session, _refresh_cookie(request)
    )
    session.commit()
    return _browser_access(response, tokens)


@router.put("/password", response_model=ApiResponse[BrowserAccess])
def password(
    payload: PasswordChange,
    request: Request,
    response: Response,
    _origin: str = Depends(require_browser_session),
    token: str = Depends(access_token),
    session: Session = Depends(get_session),
) -> BrowserAccess:
    try:
        tokens = browser_session_service.change_browser_password(
            session,
            _refresh_cookie(request),
            token,
            payload,
            client_ip(request),
        )
    except KGError:
        session.commit()
        raise
    session.commit()
    return _browser_access(response, tokens)


@router.post(
    "/logout",
    response_model=ApiResponse[None],
    dependencies=[Depends(require_safe_logout)],
)
def logout(
    request: Request,
    response: Response,
    session: Session = Depends(get_session),
) -> None:
    # Bearer 是可选的绑定校验；cookie 本身足以定位待吊销的会话。
    authorization = request.headers.get("authorization", "")
    raw_access = (
        authorization[7:] if authorization.lower().startswith("bearer ") else None
    )
    browser_session_service.logout_browser_session(
        session, request.cookies.get(REFRESH_COOKIE), raw_access, client_ip(request)
    )
    session.commit()
    response.delete_cookie(
        REFRESH_COOKIE, path="/", secure=True, httponly=True, samesite="strict"
    )
    response.headers["Cache-Control"] = "no-store"
