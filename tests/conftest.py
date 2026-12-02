"""Configuração dos testes de integração do backend Kobra.

Estratégia: nested transaction (SAVEPOINT) por teste.
Todos os fixtures em scope=function para compatibilidade com pytest-asyncio 1.4.0.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

_ROOT = str(Path(__file__).resolve().parent.parent)
if _ROOT not in sys.path:
    sys.path.insert(0, _ROOT)

_env_test = Path(_ROOT) / ".env.test"
_env_file = str(_env_test) if _env_test.exists() else str(Path(_ROOT) / ".env")
os.environ.setdefault("ENV_FILE", _env_file)

import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

from app.core.config import settings
from app.db.session import get_db
from app.main import app


@pytest_asyncio.fixture
async def db_session():
    """Engine + conexão + SAVEPOINT criados por teste — mesmo event loop."""
    engine = create_async_engine(
        settings.DATABASE_URL,
        pool_size=2,
        max_overflow=0,
        pool_pre_ping=False,
    )

    # Garante que as tabelas existam
    from app.db.base import Base
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    # Abre conexão e transação externa
    conn = await engine.connect()
    transaction = await conn.begin()

    # Sessão com SAVEPOINT — flush() funciona sem commit real
    session = AsyncSession(
        bind=conn,
        expire_on_commit=False,
        join_transaction_mode="create_savepoint",
    )

    try:
        yield session
    finally:
        await session.close()
        if transaction.is_active:
            await transaction.rollback()
        await conn.close()
        await engine.dispose()


@pytest_asyncio.fixture
async def client(db_session: AsyncSession) -> AsyncClient:
    """Cliente HTTP com sessão de banco substituída pela sessão de teste."""

    async def _override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db

    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as ac:
        yield ac

    app.dependency_overrides.pop(get_db, None)


@pytest_asyncio.fixture
async def auth_headers(client: AsyncClient) -> dict:
    """Registra e autentica um usuário de teste, retorna headers com JWT."""
    await client.post("/api/v1/auth/register", json={
        "name": "Teste Kobra",
        "email": "teste@kobra.dev",
        "password": "kobra@2026",
    })
    # OAuth2PasswordRequestForm exige form data, não JSON
    resp = await client.post("/api/v1/auth/login", data={
        "username": "teste@kobra.dev",
        "password": "kobra@2026",
    })
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
