"""治理依赖复用请求会话，成功和失败都只由创建者关闭一次。"""

from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

import pytest
from app.api.v1.governance_common import governance_session
from app.core.db import get_session
from fastapi import Depends, FastAPI, HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session


@pytest.mark.parametrize("fail", [False, True])
def test_request_session_has_one_owner(tmp_path: Path, fail: bool) -> None:
    engine = create_engine(f"sqlite:///{tmp_path}/session.sqlite")
    closed: list[Session] = []
    created: list[Session] = []

    class OwnedSession(Session):
        def close(self) -> None:
            closed.append(self)
            super().close()

    def owner() -> Iterator[Session]:
        session = OwnedSession(engine)
        created.append(session)
        try:
            yield session
        finally:
            session.close()

    app = FastAPI()
    app.dependency_overrides[get_session] = owner

    @app.get("/probe")
    def probe(
        session: Session = Depends(governance_session),
        same: Session = Depends(get_session),
    ) -> dict[str, bool]:
        assert session is same
        assert session.scalar(text("SELECT 1")) == 1
        assert not closed
        if fail:
            raise HTTPException(409, "conflict")
        return {"ok": True}

    try:
        with TestClient(app) as client:
            response = client.get("/probe")
        assert response.status_code == (409 if fail else 200)
        assert len(created) == 1
        assert closed == created
        assert not created[0].in_transaction()
    finally:
        engine.dispose()
