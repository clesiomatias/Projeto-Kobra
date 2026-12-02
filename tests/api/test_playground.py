from __future__ import annotations

import hashlib
import hmac
import time
from uuid import uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.services.playground_service import consume_execution_quota

pytestmark = pytest.mark.asyncio


def _signed_headers(session_id: str, secret: str) -> dict[str, str]:
    timestamp = str(int(time.time()))
    signature = hmac.new(
        secret.encode("utf-8"),
        f"{session_id}:{timestamp}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return {
        "X-Playground-Session": session_id,
        "X-Playground-Timestamp": timestamp,
        "X-Playground-Signature": signature,
    }


async def test_playground_is_public_but_always_executes_kobra(
    client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
):
    secret = "local-playground-test-secret"
    monkeypatch.setattr(settings, "PLAYGROUND_PROXY_SECRET", secret)
    response = await client.post(
        "/api/v1/runner/playground",
        json={"code": 'imprimir("Teste visitante")', "language": "python"},
        headers=_signed_headers(str(uuid4()), secret),
    )

    assert response.status_code == 200
    assert response.json()["success"] is True
    assert "Teste visitante" in response.json()["output"]


async def test_playground_rejects_missing_or_invalid_proxy_signature(
    client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
):
    monkeypatch.setattr(settings, "PLAYGROUND_PROXY_SECRET", "local-playground-test-secret")
    response = await client.post(
        "/api/v1/runner/playground",
        json={"code": 'imprimir("Não autorizado")'},
        headers={"X-Playground-Session": str(uuid4())},
    )
    assert response.status_code == 401

    invalid_headers = _signed_headers(str(uuid4()), "local-playground-test-secret")
    invalid_headers["X-Playground-Signature"] = "invalid"
    invalid_response = await client.post(
        "/api/v1/runner/playground",
        json={"code": 'imprimir("Não autorizado")'},
        headers=invalid_headers,
    )
    assert invalid_response.status_code == 401


async def test_playground_quota_is_ten_per_minute_and_isolated_by_session(
    db_session: AsyncSession,
):
    first_session = str(uuid4())
    second_session = str(uuid4())

    for _ in range(10):
        allowed, _ = await consume_execution_quota(db_session, first_session)
        assert allowed is True

    allowed, retry_after = await consume_execution_quota(db_session, first_session)
    assert allowed is False
    assert 1 <= retry_after <= 60

    allowed, _ = await consume_execution_quota(db_session, second_session)
    assert allowed is True
