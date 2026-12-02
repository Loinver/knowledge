"""浏览器专用 HTTP 协议、既有表 family、并发与旧 JSON 隔离契约。"""

from __future__ import annotations

import json
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from http.cookies import SimpleCookie
from threading import Barrier, Event
from typing import Any

import httpx
import pytest
from app.api.v1.deps import authorize_business_request
from app.api.v1.domains import router as domains_router
from app.core.config import get_settings
from app.core.errors import KGError
from app.domain import account_service, browser_session_service
from app.models.account import AuditLog, AuthToken, User
from app.models.enums import AuditAction, AuditResult, AuthTokenKind
from app.schemas.account import PasswordChange, TokenPair
from fastapi import APIRouter, Depends
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from test_account import (
    ADMIN_PASSWORD,
    API,
    MEMBER_PASSWORD,
    auth_header,
    login,
    make_member,
)
from test_account import admin as admin
from test_account import client as client
from test_account import exposed_reset_tokens as exposed_reset_tokens
from test_account import fast_password_hashing as fast_password_hashing
from test_account import sessions as sessions

ORIGIN = "https://example.org"
BROWSER = f"{API}/auth/browser"
COOKIE = "__Host-kg-refresh"
HEADERS = {"Origin": ORIGIN, "X-KG-CSRF": "1"}
OPERATIONS = [
    ("POST", "login"),
    ("POST", "register"),
    ("POST", "refresh"),
    ("POST", "logout"),
    ("PUT", "password"),
]


@pytest.fixture()
def browser_client(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv("KG_BROWSER_SESSION_ORIGIN", ORIGIN)
    get_settings.cache_clear()
    client.base_url = httpx.URL(ORIGIN)
    business_router = APIRouter(
        prefix=API, dependencies=[Depends(authorize_business_request)]
    )
    business_router.include_router(domains_router)
    client.app.include_router(business_router)
    return client


def browser_access(response: httpx.Response, status: int = 200) -> dict[str, Any]:
    assert response.status_code == status, response.text
    body = json.loads(response.text)
    assert set(body) == {"code", "message", "data"}
    assert body["code"] == "KG.OK" and body["message"] == "OK"
    assert set(body["data"]) == {"access_token", "expires_in"}
    assert re.fullmatch(r"[A-Za-z0-9_-]{43}", body["data"]["access_token"])
    assert type(body["data"]["expires_in"]) is int
    assert body["data"]["expires_in"] > 0
    assert response.headers["cache-control"] == "no-store"
    return body["data"]


def cookie_value(response: httpx.Response) -> str:
    cookies = SimpleCookie()
    cookies.load(response.headers["set-cookie"])
    assert set(cookies) == {COOKIE}
    cookie = cookies[COOKIE]
    assert cookie["httponly"] and cookie["secure"]
    assert cookie["samesite"] == "strict" and cookie["path"] == "/"
    assert cookie["domain"] == ""
    return cookie.value


def sign_in(
    client: TestClient, account: str = "root", password: str = ADMIN_PASSWORD
) -> tuple[dict[str, Any], str]:
    response = client.post(
        f"{BROWSER}/login",
        headers=HEADERS,
        json={"account": account, "password": password},
    )
    raw = cookie_value(response)
    assert re.fullmatch(r"[A-Za-z0-9_-]{43}", raw)
    return browser_access(response), raw


def state(sessions: sessionmaker[Session]) -> dict[str, list[dict[str, Any]]]:
    with sessions() as session:
        return {
            model.__tablename__: [
                dict(row)
                for row in session.execute(
                    select(model.__table__).order_by(model.id)
                ).mappings()
            ]
            for model in (User, AuthToken, AuditLog)
        }


def test_browser_rotation_and_exit_keep_legacy_json_independent(
    browser_client: TestClient, sessions: sessionmaker[Session], admin: User
) -> None:
    legacy = login(browser_client, "root", ADMIN_PASSWORD)
    assert set(legacy) == {"access_token", "refresh_token", "expires_in"}
    legacy_access = legacy["access_token"]
    first, old_cookie = sign_in(browser_client)
    assert len(browser_session_service._browser_hash(old_cookie, 2**63 - 1)) == 62
    with sessions() as session:
        access_id = account_service._load_token(
            session, first["access_token"], AuthTokenKind.ACCESS
        ).id
        refresh = browser_session_service._find_refresh(session, old_cookie)
        assert refresh is not None
        refresh_id = refresh.id
        assert browser_session_service._family_id(refresh) == access_id
        assert set(AuthToken.__table__.columns.keys()) == {
            "id",
            "user_id",
            "token_hash",
            "kind",
            "expires_at",
            "revoked_at",
            "created_at",
        }
        assert all(
            len(row.token_hash) <= 64 for row in session.scalars(select(AuthToken))
        )

    rotated = browser_client.post(f"{BROWSER}/refresh", headers=HEADERS)
    second = browser_access(rotated)
    current_cookie = cookie_value(rotated)
    assert current_cookie != old_cookie
    assert second["access_token"] != first["access_token"]
    assert (
        browser_client.get(
            f"{API}/auth/me", headers=auth_header(first["access_token"])
        ).status_code
        == 200
    )
    me = browser_client.get(
        f"{API}/auth/me", headers=auth_header(second["access_token"])
    )
    assert me.status_code == 200 and json.loads(me.text)["data"]["id"] == admin.id
    with sessions() as session:
        assert (
            account_service._load_token(
                session, second["access_token"], AuthTokenKind.ACCESS
            ).id
            == access_id
        )
        current = browser_session_service._find_refresh(session, current_cookie)
        assert current is not None and current.id == refresh_id

    # 浏览器刷新凭据不能经旧 JSON 接口兑换为脚本可读的刷新凭据。
    rejected = browser_client.post(
        f"{API}/auth/refresh", json={"refresh_token": current_cookie}
    )
    assert rejected.status_code == 401
    assert json.loads(rejected.text)["data"] is None
    legacy_rotated = browser_client.post(
        f"{API}/auth/refresh", json={"refresh_token": legacy["refresh_token"]}
    )
    legacy = json.loads(legacy_rotated.text)["data"]
    assert legacy_rotated.status_code == 200
    assert set(legacy) == {"access_token", "refresh_token", "expires_in"}
    assert (
        browser_client.get(
            f"{API}/domains", headers=auth_header(legacy_access)
        ).status_code
        == 200
    )

    # 退出可以使用此前消费的 cookie，覆盖刷新已提交、退出随后到达的顺序。
    browser_client.cookies.set(COOKIE, old_cookie, domain="example.org", path="/")
    logged_out = browser_client.post(
        f"{BROWSER}/logout", headers={**HEADERS, **auth_header(first["access_token"])}
    )
    assert logged_out.status_code == 200
    assert json.loads(logged_out.text) == {
        "code": "KG.OK",
        "message": "OK",
        "data": None,
    }
    assert cookie_value(logged_out) == ""
    assert "Max-Age=0" in logged_out.headers["set-cookie"]
    assert (
        browser_client.get(
            f"{API}/auth/me", headers=auth_header(second["access_token"])
        ).status_code
        == 401
    )
    browser_client.cookies.set(COOKIE, current_cookie, domain="example.org", path="/")
    expired = browser_client.post(f"{BROWSER}/refresh", headers=HEADERS)
    assert expired.status_code == 401 and json.loads(expired.text)["data"] is None
    assert (
        browser_client.get(
            f"{API}/auth/me", headers=auth_header(legacy["access_token"])
        ).status_code
        == 200
    )
    assert (
        browser_client.get(
            f"{API}/domains", headers=auth_header(legacy_access)
        ).status_code
        == 200
    )


def test_browser_registration_returns_access_and_audits_viewer(
    browser_client: TestClient,
    sessions: sessionmaker[Session],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("KG_ALLOW_PUBLIC_REGISTRATION", "1")
    get_settings.cache_clear()
    response = browser_client.post(
        f"{BROWSER}/register",
        headers=HEADERS,
        json={
            "username": "newcomer",
            "email": "newcomer@example.org",
            "password": MEMBER_PASSWORD,
        },
    )
    tokens = browser_access(response, status=201)
    assert cookie_value(response)
    me = browser_client.get(
        f"{API}/auth/me", headers=auth_header(tokens["access_token"])
    )
    assert json.loads(me.text)["data"]["role"] == "VIEWER"
    with sessions() as session:
        audit = session.scalar(
            select(AuditLog).where(AuditLog.action == AuditAction.REGISTER)
        )
        assert audit is not None and audit.result == AuditResult.OK


@pytest.mark.parametrize(("method", "operation"), OPERATIONS)
@pytest.mark.parametrize(
    ("headers", "status"),
    [
        ({"Origin": ORIGIN}, 422),
        ({"X-KG-CSRF": "1"}, 422),
        ({"Origin": ORIGIN, "X-KG-CSRF": "0"}, 403),
        ({"Origin": "https://other.example.org", "X-KG-CSRF": "1"}, 403),
        ({"Origin": "null", "X-KG-CSRF": "1"}, 403),
    ],
)
def test_browser_operations_require_exact_origin_and_csrf_without_side_effects(
    browser_client: TestClient,
    sessions: sessionmaker[Session],
    admin: User,
    method: str,
    operation: str,
    headers: dict[str, str],
    status: int,
) -> None:
    if operation == "password":
        tokens, _raw = sign_in(browser_client)
        headers = {**headers, **auth_header(tokens["access_token"])}
    before = state(sessions)
    response = browser_client.request(
        method,
        f"{BROWSER}/{operation}",
        headers=headers,
        json={
            "account": "root",
            "password": ADMIN_PASSWORD,
            "username": "newcomer",
            "email": "newcomer@example.org",
            "old_password": ADMIN_PASSWORD,
            "new_password": "changed-password",
        },
    )
    assert response.status_code == status
    body = json.loads(response.text)
    assert body["code"] in {"AUTH.FORBIDDEN", "KG.INVALID_REQUEST"}
    assert body["data"] is None
    assert state(sessions) == before


@pytest.mark.parametrize(
    ("method", "operation"), [item for item in OPERATIONS if item[1] != "logout"]
)
def test_disabled_browser_mode_refuses_issuance(
    browser_client: TestClient,
    sessions: sessionmaker[Session],
    admin: User,
    monkeypatch: pytest.MonkeyPatch,
    method: str,
    operation: str,
) -> None:
    monkeypatch.setenv("KG_BROWSER_SESSION_ORIGIN", "")
    get_settings.cache_clear()
    before = state(sessions)
    response = browser_client.request(
        method,
        f"{BROWSER}/{operation}",
        headers=HEADERS,
        json={
            "account": "root",
            "password": ADMIN_PASSWORD,
            "username": "newcomer",
            "email": "newcomer@example.org",
            "old_password": ADMIN_PASSWORD,
            "new_password": "changed-password",
        },
    )
    assert response.status_code == 403
    assert json.loads(response.text)["params"]["reason"] == "browser_session_disabled"
    assert state(sessions) == before


@pytest.mark.parametrize("with_access", [False, True])
def test_disabled_mode_can_logout_with_expired_access(
    browser_client: TestClient,
    sessions: sessionmaker[Session],
    admin: User,
    monkeypatch: pytest.MonkeyPatch,
    with_access: bool,
) -> None:
    tokens, raw = sign_in(browser_client)
    with sessions() as session:
        access = account_service._load_token(
            session, tokens["access_token"], AuthTokenKind.ACCESS
        )
        access.expires_at = account_service._now() - timedelta(seconds=1)
        session.commit()
    monkeypatch.setenv("KG_BROWSER_SESSION_ORIGIN", "")
    get_settings.cache_clear()
    disabled_access = browser_client.get(
        f"{API}/auth/me", headers=auth_header(tokens["access_token"])
    )
    assert disabled_access.status_code == 401
    response = browser_client.post(
        f"{BROWSER}/logout",
        headers={
            **HEADERS,
            **(auth_header(tokens["access_token"]) if with_access else {}),
        },
    )
    assert response.status_code == 200 and cookie_value(response) == ""
    with sessions() as session:
        assert all(
            row.revoked_at is not None for row in session.scalars(select(AuthToken))
        )
        assert browser_session_service._find_refresh(session, raw) is not None
    assert login(browser_client, "root", ADMIN_PASSWORD)["refresh_token"]


@pytest.mark.parametrize("enabled", [False, True])
def test_logout_without_cookie_is_idempotent(
    browser_client: TestClient,
    sessions: sessionmaker[Session],
    monkeypatch: pytest.MonkeyPatch,
    enabled: bool,
) -> None:
    if not enabled:
        monkeypatch.setenv("KG_BROWSER_SESSION_ORIGIN", "")
        get_settings.cache_clear()
    before = state(sessions)
    for _ in range(2):
        response = browser_client.post(f"{BROWSER}/logout", headers=HEADERS)
        assert response.status_code == 200
        assert (
            json.loads(response.text)["data"] is None and cookie_value(response) == ""
        )
    assert state(sessions) == before


@pytest.mark.parametrize("operation", ["password", "logout"])
@pytest.mark.parametrize("other_user", [False, True])
def test_cookie_and_bearer_must_bind_the_same_user_and_family(
    browser_client: TestClient,
    sessions: sessionmaker[Session],
    admin: User,
    operation: str,
    other_user: bool,
) -> None:
    first, _ = sign_in(browser_client)
    if other_user:
        make_member(sessions, admin)
    sign_in(
        browser_client,
        "editor" if other_user else "root",
        MEMBER_PASSWORD if other_user else ADMIN_PASSWORD,
    )
    before = state(sessions)
    response = browser_client.request(
        "PUT" if operation == "password" else "POST",
        f"{BROWSER}/{operation}",
        headers={**HEADERS, **auth_header(first["access_token"])},
        json={"old_password": ADMIN_PASSWORD, "new_password": "changed-password"},
    )
    assert response.status_code == 403
    assert json.loads(response.text)["params"]["reason"] == "session_mismatch"
    assert state(sessions) == before


def test_browser_password_rotation_and_audit_keep_the_family(
    browser_client: TestClient,
    sessions: sessionmaker[Session],
    admin: User,
) -> None:
    legacy = login(browser_client, "root", ADMIN_PASSWORD)
    current, old_cookie = sign_in(browser_client)
    headers = {**HEADERS, **auth_header(current["access_token"])}
    wrong = browser_client.put(
        f"{BROWSER}/password",
        headers=headers,
        json={"old_password": "wrong-password", "new_password": "changed-password"},
    )
    assert (
        wrong.status_code == 400
        and json.loads(wrong.text)["code"] == "AUTH.OLD_PASSWORD_INVALID"
    )
    changed = browser_client.put(
        f"{BROWSER}/password",
        headers=headers,
        json={"old_password": ADMIN_PASSWORD, "new_password": "changed-password"},
    )
    renewed = browser_access(changed)
    new_cookie = cookie_value(changed)
    assert new_cookie != old_cookie
    assert (
        browser_client.get(
            f"{API}/auth/me", headers=auth_header(legacy["access_token"])
        ).status_code
        == 401
    )
    assert (
        browser_client.get(
            f"{API}/auth/me", headers=auth_header(current["access_token"])
        ).status_code
        == 401
    )
    assert (
        browser_client.get(
            f"{API}/auth/me", headers=auth_header(renewed["access_token"])
        ).status_code
        == 200
    )
    with sessions() as session:
        old = browser_session_service._find_refresh(session, old_cookie)
        new = browser_session_service._find_refresh(session, new_cookie)
        assert old is not None and new is not None
        assert browser_session_service._family_id(
            old
        ) == browser_session_service._family_id(new)
        entries = session.scalars(
            select(AuditLog).where(AuditLog.action == AuditAction.PASSWORD_CHANGED)
        ).all()
        assert [entry.result for entry in entries] == [
            AuditResult.FAILED,
            AuditResult.OK,
        ]
    sign_in(browser_client, password="changed-password")


def test_existing_password_reset_revokes_all_rotated_browser_credentials(
    browser_client: TestClient,
    sessions: sessionmaker[Session],
    admin: User,
    exposed_reset_tokens: None,
) -> None:
    first, raw = sign_in(browser_client)
    access_tokens = [first["access_token"]]
    refresh_cookies = [raw]
    for _ in range(2):
        response = browser_client.post(f"{BROWSER}/refresh", headers=HEADERS)
        access_tokens.append(browser_access(response)["access_token"])
        refresh_cookies.append(cookie_value(response))
    assert len(set(access_tokens)) == len(set(refresh_cookies)) == 3
    for access in access_tokens:
        assert (
            browser_client.get(
                f"{API}/domains", headers=auth_header(access)
            ).status_code
            == 200
        )

    issued = browser_client.post(
        f"{API}/auth/forgot-password", json={"email": "root@example.org"}
    )
    assert issued.status_code == 200, issued.text
    reset_token = json.loads(issued.text)["data"]["reset_token"]
    assert isinstance(reset_token, str) and reset_token
    reset = browser_client.post(
        f"{API}/auth/reset-password",
        json={"token": reset_token, "password": "reset-password-1"},
    )
    assert reset.status_code == 200, reset.text
    assert json.loads(reset.text) == {
        "code": "KG.OK",
        "message": "OK",
        "data": None,
    }
    with sessions() as session:
        records = session.scalars(
            select(AuthToken).where(AuthToken.user_id == admin.id)
        ).all()
        assert records and all(record.revoked_at is not None for record in records)
        audit = session.scalar(
            select(AuditLog).where(AuditLog.action == AuditAction.PASSWORD_RESET)
        )
        assert audit is not None and audit.result == AuditResult.OK
        assert audit.actor_id == admin.id

    for access in access_tokens:
        rejected = browser_client.get(f"{API}/domains", headers=auth_header(access))
        assert rejected.status_code == 401
        body = json.loads(rejected.text)
        assert body["code"] == "AUTH.TOKEN_EXPIRED" and body["data"] is None
    for refresh in refresh_cookies:
        with TestClient(browser_client.app, base_url=ORIGIN) as old_session:
            rejected = old_session.post(
                f"{BROWSER}/refresh",
                headers={**HEADERS, "Cookie": f"{COOKIE}={refresh}"},
            )
        assert rejected.status_code == 401
        body = json.loads(rejected.text)
        assert body["code"] == "AUTH.TOKEN_EXPIRED" and body["data"] is None

    old_password = browser_client.post(
        f"{BROWSER}/login",
        headers=HEADERS,
        json={"account": "root", "password": ADMIN_PASSWORD},
    )
    assert old_password.status_code == 401
    assert json.loads(old_password.text)["code"] == "AUTH.INVALID_CREDENTIALS"
    renewed, _raw = sign_in(browser_client, password="reset-password-1")
    assert (
        browser_client.get(
            f"{API}/domains", headers=auth_header(renewed["access_token"])
        ).status_code
        == 200
    )


def test_failed_browser_login_is_audited_without_credentials(
    browser_client: TestClient,
    sessions: sessionmaker[Session],
    admin: User,
) -> None:
    response = browser_client.post(
        f"{BROWSER}/login",
        headers=HEADERS,
        json={"account": "root", "password": "wrong-password"},
    )
    assert response.status_code == 401
    assert json.loads(response.text)["code"] == "AUTH.INVALID_CREDENTIALS"
    tokens, raw = sign_in(browser_client)
    snapshot = state(sessions)
    assert [row["result"] for row in snapshot["audit_log"]] == [
        AuditResult.FAILED,
        AuditResult.OK,
    ]
    audit_text = repr(snapshot["audit_log"])
    for secret in (ADMIN_PASSWORD, "wrong-password", tokens["access_token"], raw):
        assert secret not in audit_text


def test_http_refresh_has_one_winner_across_independent_connections(
    browser_client: TestClient,
    sessions: sessionmaker[Session],
    admin: User,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _tokens, raw = sign_in(browser_client)
    checked = Barrier(2)
    original_find = browser_session_service._find_refresh
    connections: list[object] = []

    def find_then_wait(session: Session, token: str | None) -> AuthToken | None:
        record = original_find(session, token)
        if not session.info.get("observed"):
            session.info["observed"] = True
            connections.append(session.connection().connection.driver_connection)
            checked.wait(timeout=5)
        return record

    def refresh() -> httpx.Response:
        with TestClient(browser_client.app, base_url=ORIGIN) as isolated:
            return isolated.post(
                f"{BROWSER}/refresh", headers={**HEADERS, "Cookie": f"{COOKIE}={raw}"}
            )

    with monkeypatch.context() as patch:
        patch.setattr(browser_session_service, "_find_refresh", find_then_wait)
        with ThreadPoolExecutor(max_workers=2) as pool:
            futures = [pool.submit(refresh) for _ in range(2)]
            results = [future.result(timeout=10) for future in futures]
    assert len(connections) == 2 and connections[0] is not connections[1]
    assert sorted(response.status_code for response in results) == [200, 401]
    winner = next(response for response in results if response.status_code == 200)
    loser = next(response for response in results if response.status_code == 401)
    assert "set-cookie" not in loser.headers
    tokens = browser_access(winner)
    with sessions() as session:
        assert (
            account_service.resolve_session(session, tokens["access_token"]).id
            == admin.id
        )
        active = session.scalars(
            select(AuthToken).where(AuthToken.revoked_at.is_(None))
        ).all()
        assert sum(row.kind == AuthTokenKind.ACCESS for row in active) == 2
        assert sum(row.kind == AuthTokenKind.REFRESH for row in active) == 1


@pytest.mark.parametrize("terminal", ["password", "logout"])
def test_multi_tab_inflight_access_survives_renewal_and_family_revocation(
    browser_client: TestClient,
    sessions: sessionmaker[Session],
    admin: User,
    monkeypatch: pytest.MonkeyPatch,
    terminal: str,
) -> None:
    now = account_service._now()
    monkeypatch.setattr(account_service, "_now", lambda: now)
    first, _raw = sign_in(browser_client)
    with sessions() as session:
        original_expiry = account_service._as_utc(
            account_service._load_token(
                session, first["access_token"], AuthTokenKind.ACCESS
            ).expires_at
        )
    now += timedelta(seconds=60)
    second = browser_access(browser_client.post(f"{BROWSER}/refresh", headers=HEADERS))
    credentials = [first["access_token"], second["access_token"]]
    started, release = Barrier(3), Event()
    original_load = account_service._load_token

    def load_after_renewal(
        session: Session, raw: str, kind: AuthTokenKind
    ) -> AuthToken:
        if kind == AuthTokenKind.ACCESS and raw in credentials:
            started.wait(timeout=5)
            assert release.wait(timeout=5)
        return original_load(session, raw, kind)

    def read_business(raw: str) -> httpx.Response:
        with TestClient(browser_client.app, base_url=ORIGIN) as tab:
            return tab.get(f"{API}/domains", headers=auth_header(raw))

    with monkeypatch.context() as patch:
        patch.setattr(account_service, "_load_token", load_after_renewal)
        with ThreadPoolExecutor(max_workers=2) as pool:
            pending = [pool.submit(read_business, raw) for raw in credentials]
            try:
                started.wait(timeout=5)
                now += timedelta(seconds=60)
                third = browser_access(
                    browser_client.post(f"{BROWSER}/refresh", headers=HEADERS)
                )
            finally:
                release.set()
            responses = [future.result(timeout=10) for future in pending]
    assert [response.status_code for response in responses] == [200, 200]
    assert all(
        json.loads(response.text) == {"code": "KG.OK", "message": "OK", "data": []}
        for response in responses
    )
    credentials.append(third["access_token"])
    with sessions() as session:
        preserved = account_service._load_token(
            session, first["access_token"], AuthTokenKind.ACCESS
        )
        assert account_service._as_utc(preserved.expires_at) == original_expiry

    # 保留 access 不延长其原期限；较晚签发的标签凭据继续有效。
    now = original_expiry + timedelta(seconds=1)
    assert read_business(credentials[0]).status_code == 401
    assert read_business(credentials[1]).status_code == 200
    assert read_business(credentials[2]).status_code == 200
    if terminal == "password":
        changed = browser_client.put(
            f"{BROWSER}/password",
            headers={**HEADERS, **auth_header(credentials[1])},
            json={"old_password": ADMIN_PASSWORD, "new_password": "changed-password"},
        )
        renewed = browser_access(changed)
        assert read_business(renewed["access_token"]).status_code == 200
    else:
        assert (
            browser_client.post(f"{BROWSER}/logout", headers=HEADERS).status_code == 200
        )
    assert [read_business(raw).status_code for raw in credentials] == [401, 401, 401]


@pytest.mark.parametrize("first_operation", ["refresh", "logout"])
def test_refresh_and_logout_serialize_both_lock_orders(
    browser_client: TestClient,
    sessions: sessionmaker[Session],
    admin: User,
    monkeypatch: pytest.MonkeyPatch,
    first_operation: str,
) -> None:
    _tokens, raw = sign_in(browser_client)
    acquired, contender, release = Event(), Event(), Event()
    original_lock = account_service._lock_session_user

    def ordered_lock(
        session: Session, user_id: str, *, allow_disabled: bool = False
    ) -> User:
        is_first = session.info["operation"] == first_operation
        if not is_first:
            contender.set()
        user = original_lock(session, user_id, allow_disabled=allow_disabled)
        if is_first:
            acquired.set()
            assert release.wait(timeout=5)
        return user

    def execute(operation: str) -> TokenPair | KGError | None:
        with sessions() as session:
            session.info["operation"] = operation
            try:
                if operation == "refresh":
                    result = browser_session_service.refresh_browser_session(
                        session, raw
                    )
                else:
                    browser_session_service.logout_browser_session(
                        session, raw, None, None
                    )
                    result = None
                session.commit()
                return result
            except KGError as error:
                session.rollback()
                return error

    with monkeypatch.context() as patch:
        patch.setattr(account_service, "_lock_session_user", ordered_lock)
        with ThreadPoolExecutor(max_workers=2) as pool:
            first = pool.submit(execute, first_operation)
            try:
                assert acquired.wait(timeout=5)
                second = pool.submit(
                    execute, "logout" if first_operation == "refresh" else "refresh"
                )
                assert contender.wait(timeout=5)
            finally:
                release.set()
            results = [first.result(timeout=10), second.result(timeout=10)]
    with sessions() as session:
        assert all(
            row.revoked_at is not None for row in session.scalars(select(AuthToken))
        )
        for result in results:
            if isinstance(result, TokenPair):
                with pytest.raises(KGError):
                    account_service.resolve_session(session, result.access_token)
    if first_operation == "logout":
        assert isinstance(results[1], KGError)


@pytest.mark.parametrize("operation", ["refresh", "password", "logout"])
def test_browser_mutations_rollback_credentials_and_password_together(
    browser_client: TestClient,
    sessions: sessionmaker[Session],
    admin: User,
    operation: str,
) -> None:
    tokens, raw = sign_in(browser_client)
    before = state(sessions)
    with sessions() as session:
        if operation == "refresh":
            browser_session_service.refresh_browser_session(session, raw)
        elif operation == "password":
            browser_session_service.change_browser_password(
                session,
                raw,
                tokens["access_token"],
                PasswordChange(
                    old_password=ADMIN_PASSWORD, new_password="changed-password"
                ),
                None,
            )
        else:
            browser_session_service.logout_browser_session(session, raw, None, None)
        session.flush()
        session.rollback()
    assert state(sessions) == before
    assert (
        browser_client.get(
            f"{API}/auth/me", headers=auth_header(tokens["access_token"])
        ).status_code
        == 200
    )
    assert browser_client.post(f"{BROWSER}/refresh", headers=HEADERS).status_code == 200


@pytest.mark.parametrize(("method", "operation"), OPERATIONS)
def test_browser_openapi_declares_access_only_and_required_headers(
    browser_client: TestClient,
    method: str,
    operation: str,
) -> None:
    document = json.loads(browser_client.get("/openapi.json").text)
    endpoint = document["paths"][f"{BROWSER}/{operation}"][method.lower()]
    parameters = {item["name"]: item for item in endpoint["parameters"]}
    assert parameters["Origin"]["required"] and parameters["X-KG-CSRF"]["required"]
    for status in ("400", "401", "403", "409", "422", "429"):
        assert endpoint["responses"][status]["content"]["application/json"][
            "schema"
        ] == {"$ref": "#/components/schemas/ErrorResponse"}
    schema = document["components"]["schemas"]["BrowserAccess"]
    assert (
        set(schema["properties"])
        == set(schema["required"])
        == {"access_token", "expires_in"}
    )
    status = "201" if operation == "register" else "200"
    response = endpoint["responses"][status]["content"]["application/json"]["schema"]
    assert response == {
        "$ref": "#/components/schemas/ApiResponse_NoneType_"
        if operation == "logout"
        else "#/components/schemas/ApiResponse_BrowserAccess_"
    }
