"""账号模块：注册开关、会话令牌、口令维护、用户管理与审计留痕。

重点覆盖三类容易做错的边界：

- **会话**：刷新轮转（旧刷新令牌用一次就废）、登出真吊销、改密只保留当前会话；
- **口令**：强度不足要走 `AUTH.WEAK_PASSWORD` 而不是泛化的 422，重置令牌一次性；
- **越权**：非管理员进不了系统管理，管理员不能把自己降级或禁用。
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Barrier, Event
from typing import Any

import httpx
import pytest
from app.api.errors import install_error_handler
from app.api.v1.accounts import router as accounts_router
from app.api.v1.auth import router as auth_router
from app.core.config import get_settings
from app.core.db import Base, get_session
from app.core.error_codes import ErrorCode
from app.core.errors import KGError
from app.domain import account_service
from app.models.account import AuditLog, AuthToken, PasswordResetToken, User
from app.models.enums import (
    AuditAction,
    AuditResult,
    AuthTokenKind,
    UserRole,
    UserStatus,
)
from app.schemas.account import PasswordChange, TokenPair
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, inspect, select, text
from sqlalchemy.orm import Session, sessionmaker

ROOT = Path(__file__).resolve().parents[1]
API = "/api/v1"
ADMIN_PASSWORD = "admin-password-1"
MEMBER_PASSWORD = "member-password-1"


@pytest.fixture(autouse=True)
def fast_password_hashing(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    """把派生迭代次数压到 1000，否则每条用例都要为 PBKDF2 付几百毫秒。

    清缓存是必须的：`get_settings` 是 lru_cache 单例，别处已经读过一次，
    只设环境变量不生效。
    """
    monkeypatch.setenv("KG_PASSWORD_ITERATIONS", "1000")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.fixture()
def sessions(tmp_path: Path) -> Iterator[sessionmaker[Session]]:
    engine = create_engine(
        f"sqlite:///{tmp_path}/accounts.db", connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    yield sessionmaker(engine, expire_on_commit=False)
    engine.dispose()


@pytest.fixture()
def client(sessions: sessionmaker[Session]) -> Iterator[TestClient]:
    app = FastAPI()
    app.include_router(auth_router, prefix=API)
    app.include_router(accounts_router, prefix=API)
    install_error_handler(app)

    def session_override() -> Iterator[Session]:
        with sessions() as session:
            yield session

    app.dependency_overrides[get_session] = session_override
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def json_client(client: TestClient) -> TestClient:
    """旧 JSON 客户端逐次省略 Cookie，使用请求体与 Bearer 凭据维护会话。"""

    def omit_cookies(request: httpx.Request) -> None:
        request.headers.pop("cookie", None)

    client.event_hooks["request"].append(omit_cookies)
    return client


@pytest.fixture()
def admin(sessions: sessionmaker[Session]) -> User:
    with sessions() as session:
        user = account_service.bootstrap_admin(
            session,
            username="root",
            email="root@example.org",
            password=ADMIN_PASSWORD,
            display_name="平台管理员",
        )
        session.commit()
        return user


def auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def token_payload(response: httpx.Response, status_code: int = 200) -> dict[str, Any]:
    """读取原始 HTTP JSON，校验旧客户端消费的外壳和双令牌字段。"""
    assert response.status_code == status_code, response.text
    body = json.loads(response.text)
    assert body["code"] == "KG.OK"
    assert body["message"] == "OK"
    tokens = body["data"]
    assert isinstance(tokens, dict)
    assert {"access_token", "refresh_token", "expires_in"} <= tokens.keys()
    assert isinstance(tokens["access_token"], str) and tokens["access_token"]
    assert isinstance(tokens["refresh_token"], str) and tokens["refresh_token"]
    assert tokens["access_token"] != tokens["refresh_token"]
    assert type(tokens["expires_in"]) is int and tokens["expires_in"] > 0
    return tokens


def login(client: TestClient, account: str, password: str) -> dict[str, Any]:
    response = client.post(
        f"{API}/auth/login", json={"account": account, "password": password}
    )
    return token_payload(response)


def make_member(
    sessions: sessionmaker[Session],
    admin: User,
    username: str = "editor",
    role: UserRole = UserRole.EDITOR,
) -> User:
    with sessions() as session:
        actor = session.get(User, admin.id)
        assert actor is not None
        user = account_service.create_user(
            session,
            actor,
            _create_payload(username, role),
            "127.0.0.1",
        )
        session.commit()
        return user


def _create_payload(username: str, role: UserRole) -> Any:
    from app.schemas.account import UserCreate

    return UserCreate(
        username=username,
        email=f"{username}@example.org",
        password=MEMBER_PASSWORD,
        role=role,
        display_name=username.title(),
    )


# ---------------------------------------------------------------------------
# 注册开关
# ---------------------------------------------------------------------------


@pytest.mark.usefixtures("json_client")
def test_public_registration_is_closed_by_default(client: TestClient) -> None:
    """默认配置下注册入口关闭，且没有任何账号被建出来。"""
    assert client.get(f"{API}/auth/config").json()["registration_enabled"] is False
    response = client.post(
        f"{API}/auth/register",
        json={
            "username": "newcomer",
            "email": "newcomer@example.org",
            "password": "newcomer-password",
        },
    )
    assert response.status_code == 403
    body = json.loads(response.text)
    assert body["code"] == "AUTH.REGISTRATION_CLOSED"
    assert body["data"] is None and isinstance(body["params"], dict)


@pytest.mark.usefixtures("json_client")
def test_public_registration_creates_viewer_when_enabled(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("KG_ALLOW_PUBLIC_REGISTRATION", "1")
    get_settings.cache_clear()
    assert client.get(f"{API}/auth/config").json()["registration_enabled"] is True

    response = client.post(
        f"{API}/auth/register",
        json={
            "username": "newcomer",
            "email": "newcomer@example.org",
            "password": "newcomer-password",
        },
    )
    tokens = token_payload(response, status_code=201)
    response = client.get(f"{API}/auth/me", headers=auth_header(tokens["access_token"]))
    assert response.status_code == 200
    body = json.loads(response.text)
    assert body["code"] == "KG.OK" and body["message"] == "OK"
    me = body["data"]
    # 注册不能提权：新账号一律只读
    assert me["role"] == "VIEWER"
    assert me["username"] == "newcomer"


def test_bootstrap_admin_refuses_when_accounts_exist(
    sessions: sessionmaker[Session], admin: User
) -> None:
    """种子脚本不能变成第二个提权入口。"""
    from app.core.error_codes import ErrorCode
    from app.core.errors import KGError

    with sessions() as session:
        with pytest.raises(KGError) as caught:
            account_service.bootstrap_admin(
                session,
                username="root2",
                email="root2@example.org",
                password=ADMIN_PASSWORD,
            )
    assert caught.value.code == ErrorCode.ALREADY_EXISTS


# ---------------------------------------------------------------------------
# 登录与会话
# ---------------------------------------------------------------------------


@pytest.mark.usefixtures("json_client")
def test_login_accepts_username_or_email_case_insensitively(
    client: TestClient, admin: User
) -> None:
    tokens = login(client, "ROOT", ADMIN_PASSWORD)
    assert tokens["expires_in"] == 3600
    assert tokens["access_token"] != tokens["refresh_token"]

    me = client.get(f"{API}/auth/me", headers=auth_header(tokens["access_token"]))
    assert me.status_code == 200
    body = json.loads(me.text)
    assert body == {
        "code": "KG.OK",
        "message": "OK",
        "data": {
            "id": admin.id,
            "username": "root",
            "email": "root@example.org",
            "role": "ADMIN",
            "status": "ACTIVE",
            "display_name": "平台管理员",
            "avatar_url": None,
            "last_login_at": body["data"]["last_login_at"],
        },
    }
    assert body["data"]["last_login_at"] is not None

    assert login(client, "root@example.org", ADMIN_PASSWORD)["access_token"]


def test_login_does_not_leak_password_hash(client: TestClient, admin: User) -> None:
    """响应里不允许出现口令哈希。"""
    response = client.post(
        f"{API}/auth/login", json={"account": "root", "password": ADMIN_PASSWORD}
    )
    assert "password_hash" not in response.text
    assert "pbkdf2" not in response.text


def test_unknown_account_and_wrong_password_are_indistinguishable(
    client: TestClient, admin: User, sessions: sessionmaker[Session]
) -> None:
    unknown = client.post(
        f"{API}/auth/login", json={"account": "nobody", "password": "whatever-1"}
    )
    wrong = client.post(
        f"{API}/auth/login", json={"account": "root", "password": "wrong-password"}
    )
    for response in (unknown, wrong):
        assert response.status_code == 401
        assert response.json()["code"] == "AUTH.INVALID_CREDENTIALS"
        assert response.json()["data"] is None

    # 失败也留痕：两条 LOGIN/FAILED
    with sessions() as session:
        failed = session.scalars(
            select(AuditLog).where(AuditLog.result == AuditResult.FAILED)
        ).all()
    assert {entry.actor for entry in failed} == {"nobody", "root"}


def test_disabled_account_cannot_login(
    client: TestClient, sessions: sessionmaker[Session], admin: User
) -> None:
    make_member(sessions, admin)
    with sessions() as session:
        member = session.scalar(select(User).where(User.username == "editor"))
        assert member is not None
        account_service.patch_user(
            session,
            session.get(User, admin.id),  # type: ignore[arg-type]
            member.id,
            _user_patch(status=UserStatus.DISABLED),
            "127.0.0.1",
        )
        session.commit()

    response = client.post(
        f"{API}/auth/login", json={"account": "editor", "password": MEMBER_PASSWORD}
    )
    assert response.status_code == 403
    assert response.json()["code"] == "AUTH.USER_DISABLED"


def _user_patch(**kwargs: Any) -> Any:
    from app.schemas.account import UserPatch

    return UserPatch(**kwargs)


def test_disabling_account_kills_its_live_session(
    client: TestClient, sessions: sessionmaker[Session], admin: User
) -> None:
    make_member(sessions, admin)
    tokens = login(client, "editor", MEMBER_PASSWORD)
    assert (
        client.get(
            f"{API}/auth/me", headers=auth_header(tokens["access_token"])
        ).status_code
        == 200
    )

    with sessions() as session:
        member = session.scalar(select(User).where(User.username == "editor"))
        assert member is not None
        account_service.patch_user(
            session,
            session.get(User, admin.id),  # type: ignore[arg-type]
            member.id,
            _user_patch(status=UserStatus.DISABLED),
            "127.0.0.1",
        )
        session.commit()

    # 禁用即吊销令牌：在线会话直接作废（401），重新登录才给出 403 的具体原因
    blocked = client.get(f"{API}/auth/me", headers=auth_header(tokens["access_token"]))
    assert blocked.status_code == 401
    assert blocked.json()["code"] == "AUTH.TOKEN_EXPIRED"
    relogin = client.post(
        f"{API}/auth/login", json={"account": "editor", "password": MEMBER_PASSWORD}
    )
    assert relogin.status_code == 403
    assert relogin.json()["code"] == "AUTH.USER_DISABLED"


def test_missing_or_bogus_token_is_rejected(client: TestClient, admin: User) -> None:
    missing = client.get(f"{API}/auth/me")
    assert missing.status_code == 401
    assert missing.json()["code"] == "AUTH.TOKEN_EXPIRED"

    bogus = client.get(f"{API}/auth/me", headers=auth_header("not-a-real-token"))
    assert bogus.status_code == 401
    assert bogus.json()["code"] == "AUTH.TOKEN_EXPIRED"


@pytest.mark.usefixtures("json_client")
def test_refresh_rotates_and_replay_is_rejected(
    client: TestClient, admin: User
) -> None:
    first = login(client, "root", ADMIN_PASSWORD)
    rotated = client.post(
        f"{API}/auth/refresh", json={"refresh_token": first["refresh_token"]}
    )
    second = token_payload(rotated)
    assert second["access_token"] != first["access_token"]
    assert second["refresh_token"] != first["refresh_token"]
    restored = client.get(f"{API}/auth/me", headers=auth_header(second["access_token"]))
    assert restored.status_code == 200
    assert json.loads(restored.text)["data"]["id"] == admin.id

    replayed = client.post(
        f"{API}/auth/refresh", json={"refresh_token": first["refresh_token"]}
    )
    assert replayed.status_code == 401
    body = json.loads(replayed.text)
    assert body["code"] == "AUTH.TOKEN_EXPIRED"
    assert body["data"] is None and isinstance(body["params"], dict)


def test_refresh_is_consumed_once_across_independent_connections(
    sessions: sessionmaker[Session], admin: User, monkeypatch: pytest.MonkeyPatch
) -> None:
    with sessions() as session:
        first = account_service.issue_session(session, admin)
        session.commit()

    # 两个真实连接先都读到有效旧令牌，再竞争消费；不共享 StaticPool 连接。
    checked = Barrier(2)
    connections: list[object] = []
    load_token = account_service._load_token

    def load_then_wait(session: Session, raw: str, kind: AuthTokenKind) -> AuthToken:
        record = load_token(session, raw, kind)
        connections.append(session.connection().connection.driver_connection)
        checked.wait(timeout=5)
        return record

    def rotate() -> TokenPair | KGError:
        with sessions() as session:
            try:
                tokens = account_service.refresh_session(session, first.refresh_token)
                session.commit()
                return tokens
            except KGError as error:
                session.rollback()
                return error

    with monkeypatch.context() as patch:
        patch.setattr(account_service, "_load_token", load_then_wait)
        with ThreadPoolExecutor(max_workers=2) as pool:
            attempts = [pool.submit(rotate) for _ in range(2)]
            results = [attempt.result(timeout=10) for attempt in attempts]

    assert len(connections) == 2
    assert connections[0] is not connections[1]
    winners = [result for result in results if isinstance(result, TokenPair)]
    failures = [result for result in results if isinstance(result, KGError)]
    assert len(winners) == len(failures) == 1
    assert failures[0].code == ErrorCode.TOKEN_EXPIRED
    with sessions() as session:
        assert (
            account_service.resolve_session(session, winners[0].access_token).id
            == admin.id
        )
        records = session.scalars(select(AuthToken)).all()
        assert len(records) == 4  # 原始一对 + 唯一成功的后继一对
        assert sum(row.revoked_at is not None for row in records) == 1
        assert (
            sum(
                row.kind == AuthTokenKind.REFRESH and row.revoked_at is None
                for row in records
            )
            == 1
        )
        with pytest.raises(KGError) as caught:
            account_service.refresh_session(session, first.refresh_token)
        assert caught.value.code == ErrorCode.TOKEN_EXPIRED


def test_refresh_consumption_and_successors_rollback_together(
    sessions: sessionmaker[Session], admin: User
) -> None:
    with sessions() as session:
        first = account_service.issue_session(session, admin)
        session.commit()

    with sessions() as session:
        discarded = account_service.refresh_session(session, first.refresh_token)
        session.flush()
        session.rollback()

    with sessions() as session:
        with pytest.raises(KGError):
            account_service.resolve_session(session, discarded.access_token)
        assert session.scalar(select(func.count()).select_from(AuthToken)) == 2
        successor = account_service.refresh_session(session, first.refresh_token)
        session.commit()
        assert (
            account_service.resolve_session(session, successor.access_token).id
            == admin.id
        )


@pytest.mark.usefixtures("json_client")
def test_logout_revokes_both_tokens(client: TestClient, admin: User) -> None:
    tokens = login(client, "root", ADMIN_PASSWORD)
    logged_out = client.post(
        f"{API}/auth/logout",
        json={"refresh_token": tokens["refresh_token"]},
        headers=auth_header(tokens["access_token"]),
    )
    assert logged_out.status_code == 200
    assert json.loads(logged_out.text) == {
        "code": "KG.OK",
        "message": "OK",
        "data": None,
    }

    expired_access = client.get(
        f"{API}/auth/me", headers=auth_header(tokens["access_token"])
    )
    expired_refresh = client.post(
        f"{API}/auth/refresh", json={"refresh_token": tokens["refresh_token"]}
    )
    for response in (expired_access, expired_refresh):
        assert response.status_code == 401
        body = json.loads(response.text)
        assert body["code"] == "AUTH.TOKEN_EXPIRED"
        assert body["data"] is None and isinstance(body["params"], dict)


@pytest.mark.usefixtures("json_client")
def test_logout_without_body_still_revokes_access_token(
    client: TestClient, admin: User
) -> None:
    """M1 前端登出时还没带请求体，接口不能因此报 422。"""
    tokens = login(client, "root", ADMIN_PASSWORD)
    logged_out = client.post(
        f"{API}/auth/logout", headers=auth_header(tokens["access_token"])
    )
    assert logged_out.status_code == 200
    assert json.loads(logged_out.text) == {
        "code": "KG.OK",
        "message": "OK",
        "data": None,
    }
    expired = client.get(f"{API}/auth/me", headers=auth_header(tokens["access_token"]))
    assert expired.status_code == 401
    body = json.loads(expired.text)
    assert body["code"] == "AUTH.TOKEN_EXPIRED" and body["data"] is None


# ---------------------------------------------------------------------------
# 口令维护
# ---------------------------------------------------------------------------


def test_weak_password_is_reported_as_auth_error(
    client: TestClient, sessions: sessionmaker[Session], admin: User
) -> None:
    """强度不足必须是 AUTH.WEAK_PASSWORD，前端才能给出「至少 8 位」的提示。"""
    with sessions() as session:
        actor = session.get(User, admin.id)
        assert actor is not None
        from app.core.error_codes import ErrorCode
        from app.core.errors import KGError
        from app.schemas.account import UserCreate

        with pytest.raises(KGError) as caught:
            account_service.create_user(
                session,
                actor,
                UserCreate(
                    username="shorty",
                    email="shorty@example.org",
                    password="1234567",
                ),
                None,
            )
    assert caught.value.code == ErrorCode.WEAK_PASSWORD
    assert caught.value.params == {"min_length": 8}


@pytest.mark.usefixtures("json_client")
def test_change_password_keeps_current_session_and_kills_others(
    client: TestClient, admin: User
) -> None:
    stale = login(client, "root", ADMIN_PASSWORD)
    current = login(client, "root", ADMIN_PASSWORD)

    wrong_old = client.put(
        f"{API}/users/me/password",
        json={"old_password": "not-the-password", "new_password": "brand-new-1"},
        headers=auth_header(current["access_token"]),
    )
    assert wrong_old.status_code == 400
    body = json.loads(wrong_old.text)
    assert body["code"] == "AUTH.OLD_PASSWORD_INVALID" and body["data"] is None

    changed = client.put(
        f"{API}/users/me/password",
        json={"old_password": ADMIN_PASSWORD, "new_password": "brand-new-1"},
        headers=auth_header(current["access_token"]),
    )
    renewed = token_payload(changed)
    assert renewed["access_token"] != current["access_token"]
    assert renewed["refresh_token"] != current["refresh_token"]

    # 当前会话保留，其他会话失效
    assert (
        client.get(
            f"{API}/auth/me", headers=auth_header(current["access_token"])
        ).status_code
        == 200
    )
    assert (
        client.get(
            f"{API}/auth/me", headers=auth_header(stale["access_token"])
        ).status_code
        == 401
    )
    for old in (stale, current):
        assert (
            client.post(
                f"{API}/auth/refresh", json={"refresh_token": old["refresh_token"]}
            ).status_code
            == 401
        )
    assert (
        client.get(
            f"{API}/auth/me", headers=auth_header(renewed["access_token"])
        ).status_code
        == 200
    )
    refreshed = client.post(
        f"{API}/auth/refresh", json={"refresh_token": renewed["refresh_token"]}
    )
    restored = token_payload(refreshed)
    assert restored["access_token"] != renewed["access_token"]
    assert restored["refresh_token"] != renewed["refresh_token"]
    assert (
        client.get(
            f"{API}/auth/me", headers=auth_header(restored["access_token"])
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"{API}/auth/refresh", json={"refresh_token": renewed["refresh_token"]}
        ).status_code
        == 401
    )

    # 旧口令失效，新口令可用
    assert (
        client.post(
            f"{API}/auth/login", json={"account": "root", "password": ADMIN_PASSWORD}
        ).status_code
        == 401
    )
    assert login(client, "root", "brand-new-1")["access_token"]


def test_change_password_rolls_back_rotation_and_password_together(
    sessions: sessionmaker[Session], client: TestClient, admin: User
) -> None:
    current = login(client, "root", ADMIN_PASSWORD)
    with sessions() as session:
        user = session.get(User, admin.id)
        assert user is not None
        replacement = account_service.change_password(
            session,
            user,
            PasswordChange(old_password=ADMIN_PASSWORD, new_password="brand-new-1"),
            current["access_token"],
            None,
        )
        session.flush()
        session.rollback()
    with sessions() as session:
        user = session.get(User, admin.id)
        assert user is not None
        assert account_service.verify_password(ADMIN_PASSWORD, user.password_hash)
        assert (
            session.scalar(
                select(func.count())
                .select_from(AuditLog)
                .where(AuditLog.action == AuditAction.PASSWORD_CHANGED)
            )
            == 0
        )
    assert (
        client.get(
            f"{API}/auth/me", headers=auth_header(replacement.access_token)
        ).status_code
        == 401
    )
    assert (
        client.post(
            f"{API}/auth/refresh", json={"refresh_token": current["refresh_token"]}
        ).status_code
        == 200
    )


def test_rejected_password_change_keeps_refresh_available(
    client: TestClient, admin: User
) -> None:
    for payload in (
        {"old_password": "wrong-password", "new_password": "brand-new-1"},
        {"old_password": ADMIN_PASSWORD, "new_password": "short"},
    ):
        tokens = login(client, "root", ADMIN_PASSWORD)
        response = client.put(
            f"{API}/users/me/password",
            json=payload,
            headers=auth_header(tokens["access_token"]),
        )
        assert response.status_code == 400
        assert (
            client.post(
                f"{API}/auth/refresh", json={"refresh_token": tokens["refresh_token"]}
            ).status_code
            == 200
        )


def test_preloaded_old_password_cannot_overwrite_a_committed_password(
    sessions: sessionmaker[Session], admin: User
) -> None:
    with sessions() as seed:
        first = account_service.issue_session(seed, admin)
        second = account_service.issue_session(seed, admin)
        seed.commit()
    with sessions() as first_session, sessions() as stale_session:
        user = first_session.get(User, admin.id)
        stale_user = stale_session.get(User, admin.id)
        assert user is not None and stale_user is not None
        account_service.change_password(
            first_session,
            user,
            PasswordChange(
                old_password=ADMIN_PASSWORD, new_password="first-new-password"
            ),
            first.access_token,
            None,
        )
        first_session.commit()
        with pytest.raises(KGError) as error:
            account_service.change_password(
                stale_session,
                stale_user,
                PasswordChange(
                    old_password=ADMIN_PASSWORD, new_password="second-new-password"
                ),
                second.access_token,
                None,
            )
        assert error.value.code == ErrorCode.OLD_PASSWORD_INVALID
        stale_session.rollback()
    with sessions() as session:
        saved = session.get(User, admin.id)
        assert saved is not None
        assert account_service.verify_password(
            "first-new-password", saved.password_hash
        )
        assert not account_service.verify_password(
            "second-new-password", saved.password_hash
        )


@pytest.mark.parametrize("first_operation", ["refresh", "change"])
def test_password_change_and_refresh_serialize_both_lock_orders(
    sessions: sessionmaker[Session],
    admin: User,
    monkeypatch: pytest.MonkeyPatch,
    first_operation: str,
) -> None:
    with sessions() as seed:
        current = account_service.issue_session(seed, admin)
        other = account_service.issue_session(seed, admin)
        seed.commit()
    acquired, contender, release = Event(), Event(), Event()
    original_lock = account_service._lock_session_user

    def ordered_lock(session: Session, user_id: str) -> User:
        is_first = session.info["operation"] == first_operation
        if not is_first:
            contender.set()
        user = original_lock(session, user_id)
        if is_first:
            acquired.set()
            assert release.wait(timeout=5)
        return user

    def execute(operation: str) -> TokenPair | KGError:
        with sessions() as session:
            session.info["operation"] = operation
            try:
                if operation == "refresh":
                    result = account_service.refresh_session(
                        session, other.refresh_token
                    )
                else:
                    user = session.get(User, admin.id)
                    assert user is not None
                    result = account_service.change_password(
                        session,
                        user,
                        PasswordChange(
                            old_password=ADMIN_PASSWORD, new_password="changed-password"
                        ),
                        current.access_token,
                        None,
                    )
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
                second_operation = (
                    "change" if first_operation == "refresh" else "refresh"
                )
                second = pool.submit(execute, second_operation)
                assert contender.wait(timeout=5)
            finally:
                release.set()
            results = {
                first_operation: first.result(timeout=10),
                second_operation: second.result(timeout=10),
            }
    changed = results["change"]
    assert isinstance(changed, TokenPair)
    with sessions() as session:
        user = account_service.resolve_session(session, changed.access_token)
        assert user.id == admin.id
        active = list(
            session.scalars(select(AuthToken).where(AuthToken.revoked_at.is_(None)))
        )
        assert {record.token_hash for record in active} == {
            account_service._hash_token(current.access_token),
            account_service._hash_token(changed.access_token),
            account_service._hash_token(changed.refresh_token),
        }
        refresh_result = results["refresh"]
        if first_operation == "change":
            assert isinstance(refresh_result, KGError)
            assert refresh_result.code == ErrorCode.TOKEN_EXPIRED
        else:
            assert isinstance(refresh_result, TokenPair)
            with pytest.raises(KGError):
                account_service.resolve_session(session, refresh_result.access_token)
        assert isinstance(
            account_service.refresh_session(session, changed.refresh_token), TokenPair
        )
        session.rollback()


def test_profile_update_only_touches_sent_fields(
    client: TestClient, admin: User
) -> None:
    tokens = login(client, "root", ADMIN_PASSWORD)
    updated = client.patch(
        f"{API}/users/me/profile",
        json={"display_name": "改名了"},
        headers=auth_header(tokens["access_token"]),
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["display_name"] == "改名了"
    assert updated.json()["avatar_url"] is None

    fetched = client.get(
        f"{API}/users/me/profile", headers=auth_header(tokens["access_token"])
    )
    assert fetched.json()["display_name"] == "改名了"


# ---------------------------------------------------------------------------
# 忘记与重置口令
# ---------------------------------------------------------------------------


@pytest.fixture()
def exposed_reset_tokens(monkeypatch: pytest.MonkeyPatch) -> None:
    """需要可用令牌的开发流程必须显式开启调试开关。"""
    monkeypatch.setattr(get_settings(), "expose_reset_token", True)


@pytest.mark.usefixtures("exposed_reset_tokens")
def test_development_reset_token_requires_explicit_opt_in(
    client: TestClient, admin: User
) -> None:
    unknown = client.post(
        f"{API}/auth/forgot-password", json={"email": "nobody@example.org"}
    )
    assert unknown.status_code == 200
    assert unknown.json() == {"reset_token": None, "expires_in": 0}

    known = client.post(
        f"{API}/auth/forgot-password", json={"email": "root@example.org"}
    )
    assert known.status_code == 200
    assert known.json()["reset_token"]
    assert known.json()["expires_in"] == 3600


@pytest.mark.usefixtures("exposed_reset_tokens")
def test_reset_password_consumes_token_and_revokes_sessions(
    client: TestClient, admin: User, sessions: sessionmaker[Session]
) -> None:
    live = login(client, "root", ADMIN_PASSWORD)
    token = client.post(
        f"{API}/auth/forgot-password", json={"email": "root@example.org"}
    ).json()["reset_token"]

    reset = client.post(
        f"{API}/auth/reset-password",
        json={"token": token, "password": "reset-password-1"},
    )
    assert reset.status_code == 200, reset.text

    # 令牌一次性
    replay = client.post(
        f"{API}/auth/reset-password",
        json={"token": token, "password": "another-password-1"},
    )
    assert replay.status_code == 400
    assert replay.json()["code"] == "AUTH.RESET_TOKEN_INVALID"

    # 重置即踢下线，新口令可用
    assert (
        client.get(
            f"{API}/auth/me", headers=auth_header(live["access_token"])
        ).status_code
        == 401
    )
    assert login(client, "root", "reset-password-1")["access_token"]

    with sessions() as session:
        entry = session.scalar(
            select(AuditLog).where(AuditLog.action == AuditAction.PASSWORD_RESET)
        )
    assert entry is not None and entry.result == AuditResult.OK


def test_reset_is_consumed_once_across_independent_connections(
    sessions: sessionmaker[Session], admin: User, monkeypatch: pytest.MonkeyPatch
) -> None:
    with sessions() as session:
        token = account_service._issue_reset_token(session, admin)
        session.commit()

    checked = Barrier(2)
    connections: list[object] = []
    validate = account_service._validate_password

    def validate_then_wait(password: str) -> None:
        validate(password)
        checked.wait(timeout=5)

    def reset(index: int) -> tuple[int, ErrorCode | None]:
        with sessions() as session:
            connections.append(session.connection().connection.driver_connection)
            try:
                account_service.reset_password(
                    session, token, f"winner-password-{index}", None
                )
                session.commit()
                return index, None
            except KGError as error:
                session.rollback()
                return index, error.code

    with monkeypatch.context() as patch:
        patch.setattr(account_service, "_validate_password", validate_then_wait)
        with ThreadPoolExecutor(max_workers=2) as pool:
            outcomes = list(pool.map(reset, (1, 2)))

    assert len(connections) == 2 and connections[0] is not connections[1]
    winners = [index for index, error in outcomes if error is None]
    assert len(winners) == 1
    assert [error for _, error in outcomes if error] == [ErrorCode.RESET_TOKEN_INVALID]
    with sessions() as session:
        user = session.get(User, admin.id)
        assert user is not None
        assert account_service.verify_password(
            f"winner-password-{winners[0]}", user.password_hash
        )
        assert (
            session.scalar(
                select(func.count())
                .select_from(AuditLog)
                .where(AuditLog.action == AuditAction.PASSWORD_RESET)
            )
            == 1
        )


def test_reset_consumption_password_and_revocation_rollback_together(
    sessions: sessionmaker[Session], admin: User
) -> None:
    with sessions() as session:
        token = account_service._issue_reset_token(session, admin)
        live = account_service.issue_session(session, admin)
        session.commit()

    with sessions() as session:
        account_service.reset_password(session, token, "discarded-password", None)
        session.flush()
        session.rollback()

    with sessions() as session:
        user = account_service.resolve_session(session, live.access_token)
        assert account_service.verify_password(ADMIN_PASSWORD, user.password_hash)
        assert (
            session.scalar(
                select(func.count())
                .select_from(AuditLog)
                .where(AuditLog.action == AuditAction.PASSWORD_RESET)
            )
            == 0
        )
        account_service.reset_password(session, token, "committed-password", None)
        session.commit()
        assert account_service.verify_password("committed-password", user.password_hash)
        with pytest.raises(KGError) as caught:
            account_service.resolve_session(session, live.access_token)
        assert caught.value.code == ErrorCode.TOKEN_EXPIRED


def test_reset_is_unavailable_when_tokens_are_not_exposed(
    client: TestClient, admin: User, sessions: sessionmaker[Session]
) -> None:
    """默认没有送达渠道：如实报不可用，不生成令牌，也不区分邮箱是否存在。"""
    assert client.get(f"{API}/auth/config").json()["password_reset_enabled"] is False
    for email in ("root@example.org", "nobody@example.org"):
        response = client.post(f"{API}/auth/forgot-password", json={"email": email})
        assert response.status_code == 503
        assert response.json()["code"] == "AUTH.RESET_UNAVAILABLE"
    with sessions() as session:
        assert session.scalar(select(func.count()).select_from(PasswordResetToken)) == 0


@pytest.mark.usefixtures("exposed_reset_tokens")
def test_weak_password_on_reset_is_rejected_before_consuming_token(
    client: TestClient, admin: User
) -> None:
    token = client.post(
        f"{API}/auth/forgot-password", json={"email": "root@example.org"}
    ).json()["reset_token"]
    weak = client.post(
        f"{API}/auth/reset-password", json={"token": token, "password": "short"}
    )
    assert weak.status_code == 400
    assert weak.json()["code"] == "AUTH.WEAK_PASSWORD"
    # 令牌没被消耗，仍可用
    assert (
        client.post(
            f"{API}/auth/reset-password",
            json={"token": token, "password": "long-enough-1"},
        ).status_code
        == 200
    )


def test_admin_issues_one_time_reset_link_for_member(
    client: TestClient, admin: User, sessions: sessionmaker[Session]
) -> None:
    """没有邮件服务时由管理员签发重置链接；成员用它改密，旧会话随之失效。"""
    member = make_member(sessions, admin)
    member_session = login(client, "editor", MEMBER_PASSWORD)
    admin_tokens = login(client, "root", ADMIN_PASSWORD)

    issued = client.post(
        f"{API}/users/{member.id}/password-reset",
        headers=auth_header(admin_tokens["access_token"]),
    )
    assert issued.status_code == 201
    assert issued.json()["expires_in"] == 3600
    reset = client.post(
        f"{API}/auth/reset-password",
        json={"token": issued.json()["reset_token"], "password": "fresh-password-1"},
    )
    assert reset.status_code == 200
    assert (
        client.get(
            f"{API}/auth/me", headers=auth_header(member_session["access_token"])
        ).status_code
        == 401
    )
    assert login(client, "editor", "fresh-password-1")["access_token"]

    with sessions() as session:
        entry = session.scalar(
            select(AuditLog).where(
                AuditLog.action == AuditAction.RESET_REQUESTED,
                AuditLog.target == "editor",
            )
        )
    assert entry is not None and entry.actor == "root"


def test_reset_link_requires_admin_and_excludes_self(
    client: TestClient, admin: User, sessions: sessionmaker[Session]
) -> None:
    make_member(sessions, admin)
    member_tokens = login(client, "editor", MEMBER_PASSWORD)
    admin_tokens = login(client, "root", ADMIN_PASSWORD)

    by_member = client.post(
        f"{API}/users/{admin.id}/password-reset",
        headers=auth_header(member_tokens["access_token"]),
    )
    assert by_member.status_code == 403
    self_reset = client.post(
        f"{API}/users/{admin.id}/password-reset",
        headers=auth_header(admin_tokens["access_token"]),
    )
    assert self_reset.status_code == 403
    assert self_reset.json()["params"] == {"reason": "self_reset"}
    with sessions() as session:
        assert session.scalar(select(func.count()).select_from(PasswordResetToken)) == 0


# ---------------------------------------------------------------------------
# 登录限流与来源地址
# ---------------------------------------------------------------------------


def _attempt(
    client: TestClient, account: str, password: str, **headers: str
) -> tuple[int, str]:
    response = client.post(
        f"{API}/auth/login",
        json={"account": account, "password": password},
        headers=headers,
    )
    return response.status_code, response.json().get("code", "")


def test_repeated_failures_block_login_even_with_correct_password(
    client: TestClient, admin: User, sessions: sessionmaker[Session]
) -> None:
    for _ in range(5):
        assert _attempt(client, "root", "wrong-password") == (
            401,
            "AUTH.INVALID_CREDENTIALS",
        )
    blocked = client.post(
        f"{API}/auth/login", json={"account": "root", "password": ADMIN_PASSWORD}
    )
    assert blocked.status_code == 429
    assert blocked.json()["code"] == "AUTH.TOO_MANY_ATTEMPTS"
    assert blocked.json()["params"] == {"retry_after": 900, "retry_after_minutes": 15}

    # 被拦下的尝试不校验口令，也不再追加失败记录
    with sessions() as session:
        failed = session.scalar(
            select(func.count())
            .select_from(AuditLog)
            .where(AuditLog.result == AuditResult.FAILED)
        )
    assert failed == 5


def test_unknown_accounts_are_throttled_per_account(
    client: TestClient, admin: User
) -> None:
    for _ in range(5):
        assert _attempt(client, "ghost", "whatever-1")[0] == 401
    assert _attempt(client, "ghost", "whatever-1") == (429, "AUTH.TOO_MANY_ATTEMPTS")
    # 同一来源换一个账号仍可尝试：来源总上限远高于单账号上限
    assert _attempt(client, "root", ADMIN_PASSWORD)[0] == 200


def test_successful_login_resets_the_failure_count(
    client: TestClient, admin: User
) -> None:
    for _ in range(4):
        assert _attempt(client, "root", "wrong-password")[0] == 401
    assert _attempt(client, "root", ADMIN_PASSWORD)[0] == 200
    for _ in range(4):
        assert _attempt(client, "root", "wrong-password")[0] == 401
    assert _attempt(client, "root", ADMIN_PASSWORD)[0] == 200


def test_failures_outside_the_window_are_forgotten(
    client: TestClient, admin: User, sessions: sessionmaker[Session]
) -> None:
    for _ in range(5):
        assert _attempt(client, "root", "wrong-password")[0] == 401
    with sessions() as session:
        session.execute(
            text("UPDATE audit_log SET created_at = :old"),
            {"old": "2000-01-01 00:00:00"},
        )
        session.commit()
    assert _attempt(client, "root", ADMIN_PASSWORD)[0] == 200


def test_per_source_cap_spans_accounts(
    client: TestClient, admin: User, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(get_settings(), "login_max_failures_per_ip", 3)
    for name in ("alpha", "bravo", "charlie"):
        assert _attempt(client, name, "whatever-1")[0] == 401
    assert _attempt(client, "root", ADMIN_PASSWORD) == (429, "AUTH.TOO_MANY_ATTEMPTS")


def test_forwarded_for_is_ignored_without_trusted_proxy(
    client: TestClient, admin: User, sessions: sessionmaker[Session]
) -> None:
    """直连部署里伪造 X-Forwarded-For 既不能绕过限流，也不能改写审计地址。"""
    for index in range(5):
        status, _ = _attempt(
            client,
            "root",
            "wrong-password",
            **{"X-Forwarded-For": f"203.0.113.{index}"},
        )
        assert status == 401
    assert _attempt(
        client, "root", ADMIN_PASSWORD, **{"X-Forwarded-For": "198.51.100.9"}
    ) == (429, "AUTH.TOO_MANY_ATTEMPTS")
    with sessions() as session:
        ips = set(session.scalars(select(AuditLog.ip)))
    assert ips == {"testclient"}


def test_trusted_proxy_hop_selects_the_address_it_saw(
    client: TestClient,
    admin: User,
    sessions: sessionmaker[Session],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(get_settings(), "trusted_proxy_count", 1)
    login_response = client.post(
        f"{API}/auth/login",
        json={"account": "root", "password": ADMIN_PASSWORD},
        headers={"X-Forwarded-For": "10.0.0.1, 198.51.100.7"},
    )
    assert login_response.status_code == 200
    with sessions() as session:
        entry = session.scalar(
            select(AuditLog).where(AuditLog.action == AuditAction.LOGIN)
        )
    assert entry is not None and entry.ip == "198.51.100.7"


# ---------------------------------------------------------------------------
# 系统管理
# ---------------------------------------------------------------------------


def test_duplicate_username_and_email_conflict(client: TestClient, admin: User) -> None:
    tokens = login(client, "root", ADMIN_PASSWORD)
    first = client.post(
        f"{API}/users",
        json={
            "username": "editor",
            "email": "editor@example.org",
            "password": MEMBER_PASSWORD,
            "role": "EDITOR",
        },
        headers=auth_header(tokens["access_token"]),
    )
    assert first.status_code == 201, first.text
    assert first.json()["role"] == "EDITOR"
    assert first.json()["status"] == "ACTIVE"

    same_username = client.post(
        f"{API}/users",
        json={
            "username": "Editor",
            "email": "other@example.org",
            "password": MEMBER_PASSWORD,
        },
        headers=auth_header(tokens["access_token"]),
    )
    assert same_username.status_code == 409
    assert same_username.json()["code"] == "AUTH.USERNAME_TAKEN"

    same_email = client.post(
        f"{API}/users",
        json={
            "username": "other",
            "email": "editor@example.org",
            "password": MEMBER_PASSWORD,
        },
        headers=auth_header(tokens["access_token"]),
    )
    assert same_email.status_code == 409
    assert same_email.json()["code"] == "AUTH.EMAIL_TAKEN"


def test_non_admin_is_forbidden_from_system_endpoints(
    client: TestClient, sessions: sessionmaker[Session], admin: User
) -> None:
    make_member(sessions, admin)
    tokens = login(client, "editor", MEMBER_PASSWORD)
    headers = auth_header(tokens["access_token"])

    for method, path in (
        ("get", f"{API}/users"),
        ("get", f"{API}/roles"),
        ("get", f"{API}/audit-logs"),
    ):
        response = getattr(client, method)(path, headers=headers)
        assert response.status_code == 403, path
        assert response.json()["code"] == "AUTH.FORBIDDEN"

    # 编辑者改自己的资料仍然允许
    assert (
        client.patch(
            f"{API}/users/me/profile", json={"display_name": "编辑"}, headers=headers
        ).status_code
        == 200
    )


def test_user_list_paging_search_and_filters(
    client: TestClient, sessions: sessionmaker[Session], admin: User
) -> None:
    make_member(sessions, admin, "editor")
    make_member(sessions, admin, "auditor", UserRole.VIEWER)
    headers = auth_header(login(client, "root", ADMIN_PASSWORD)["access_token"])

    page = client.get(f"{API}/users", params={"page_size": 2}, headers=headers)
    assert page.status_code == 200
    assert page.json()["total"] == 3
    assert len(page.json()["items"]) == 2

    searched = client.get(f"{API}/users", params={"q": "audit"}, headers=headers)
    assert [item["username"] for item in searched.json()["items"]] == ["auditor"]

    by_role = client.get(f"{API}/users", params={"role": "VIEWER"}, headers=headers)
    assert [item["username"] for item in by_role.json()["items"]] == ["auditor"]

    by_status = client.get(
        f"{API}/users", params={"status": "DISABLED"}, headers=headers
    )
    assert by_status.json()["total"] == 0


def test_admin_cannot_lock_itself_out(client: TestClient, admin: User) -> None:
    """最后一个管理员自锁后没有任何界面入口能恢复，必须挡住。"""
    headers = auth_header(login(client, "root", ADMIN_PASSWORD)["access_token"])
    demote = client.patch(
        f"{API}/users/{admin.id}", json={"role": "VIEWER"}, headers=headers
    )
    assert demote.status_code == 403
    assert demote.json()["code"] == "AUTH.FORBIDDEN"

    disable = client.patch(
        f"{API}/users/{admin.id}", json={"status": "DISABLED"}, headers=headers
    )
    assert disable.status_code == 403

    # 自己的角色与状态都没变
    me = client.get(f"{API}/auth/me", headers=headers).json()
    assert me["role"] == "ADMIN" and me["status"] == "ACTIVE"


def test_admin_can_change_other_role_and_status(
    client: TestClient, sessions: sessionmaker[Session], admin: User
) -> None:
    member = make_member(sessions, admin, "editor")
    headers = auth_header(login(client, "root", ADMIN_PASSWORD)["access_token"])

    promoted = client.patch(
        f"{API}/users/{member.id}", json={"role": "ADMIN"}, headers=headers
    )
    assert promoted.status_code == 200, promoted.text
    assert promoted.json()["role"] == "ADMIN"

    missing = client.patch(
        f"{API}/users/does-not-exist", json={"role": "VIEWER"}, headers=headers
    )
    assert missing.status_code == 404
    assert missing.json()["code"] == "KG.RESOURCE_NOT_FOUND"


def test_roles_report_member_counts(
    client: TestClient, sessions: sessionmaker[Session], admin: User
) -> None:
    make_member(sessions, admin, "editor")
    headers = auth_header(login(client, "root", ADMIN_PASSWORD)["access_token"])

    roles = client.get(f"{API}/roles", headers=headers)
    assert roles.status_code == 200
    # 角色名与说明是界面文案，后端只给码和人数
    assert roles.json() == [
        {"code": "ADMIN", "member_count": 1},
        {"code": "EDITOR", "member_count": 1},
        {"code": "VIEWER", "member_count": 0},
    ]


def test_audit_logs_are_paged_newest_first_and_filterable(
    client: TestClient, sessions: sessionmaker[Session], admin: User
) -> None:
    login(client, "root", ADMIN_PASSWORD)
    login(client, "root", ADMIN_PASSWORD)
    headers = auth_header(login(client, "root", ADMIN_PASSWORD)["access_token"])

    page = client.get(f"{API}/audit-logs", params={"page_size": 2}, headers=headers)
    assert page.status_code == 200
    assert page.json()["total"] == 3
    assert [item["action"] for item in page.json()["items"]] == ["LOGIN", "LOGIN"]

    filtered = client.get(
        f"{API}/audit-logs", params={"action": "LOGOUT"}, headers=headers
    )
    assert filtered.json()["total"] == 0

    by_actor = client.get(f"{API}/audit-logs", params={"q": "root"}, headers=headers)
    assert by_actor.json()["total"] == 3
    # 时间带 UTC 标记，前端 new Date() 才不会按本地时区误读
    assert by_actor.json()["items"][0]["created_at"].endswith(("Z", "+00:00"))


def test_invalid_query_enum_is_rejected(client: TestClient, admin: User) -> None:
    headers = auth_header(login(client, "root", ADMIN_PASSWORD)["access_token"])
    response = client.get(f"{API}/users", params={"role": "SUPERUSER"}, headers=headers)
    assert response.status_code == 422
    assert response.json()["code"] == "KG.INVALID_REQUEST"


def test_username_and_email_format_are_validated(
    client: TestClient, admin: User
) -> None:
    headers = auth_header(login(client, "root", ADMIN_PASSWORD)["access_token"])
    bad_username = client.post(
        f"{API}/users",
        json={
            "username": "ab",
            "email": "ok@example.org",
            "password": MEMBER_PASSWORD,
        },
        headers=headers,
    )
    assert bad_username.status_code == 422

    bad_email = client.post(
        f"{API}/users",
        json={
            "username": "goodname",
            "email": "not-an-email",
            "password": MEMBER_PASSWORD,
        },
        headers=headers,
    )
    assert bad_email.status_code == 422


# ---------------------------------------------------------------------------
# 迁移
# ---------------------------------------------------------------------------


def test_account_migration_upgrade_downgrade_replays(tmp_path: Path) -> None:
    """0007 须能在已有部署上升级、降级并重放，且不触碰既有数据。"""
    database_url = f"sqlite:///{tmp_path}/account-migration.db"
    environment = {**os.environ, "KG_DATABASE_URL": database_url}

    def migrate(*args: str) -> None:
        result = subprocess.run(
            [sys.executable, "-m", "alembic", *args],
            cwd=ROOT,
            env=environment,
            capture_output=True,
            text=True,
            timeout=60,
            check=False,
        )
        assert result.returncode == 0, result.stderr

    migrate("upgrade", "head")
    engine = create_engine(database_url)
    tables = inspect(engine).get_table_names()
    assert {
        "app_user",
        "auth_token",
        "password_reset_token",
        "audit_log",
    } <= set(tables)
    with engine.begin() as connection:
        connection.execute(
            text("INSERT INTO namespace (prefix, iri, protected) VALUES (:p, :i, 0)"),
            {"p": "example", "i": "https://example.org/"},
        )

    migrate("downgrade", "0006_prop_constraints")
    remaining = inspect(engine).get_table_names()
    assert "app_user" not in remaining
    with engine.connect() as connection:
        assert connection.scalar(text("SELECT prefix FROM namespace")) == "example"

    migrate("upgrade", "head")
    assert "app_user" in inspect(engine).get_table_names()
    with Session(engine) as session:
        account_service.bootstrap_admin(
            session,
            username="root",
            email="root@example.org",
            password=ADMIN_PASSWORD,
        )
        session.commit()
        assert session.scalar(select(User.username)) == "root"
        assert session.scalar(select(AuthToken.id)) is None
    engine.dispose()
