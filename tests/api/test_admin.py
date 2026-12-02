from __future__ import annotations

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import verify_password
from app.db.models import User, UserRole
from app.services.bootstrap_service import bootstrap_initial_admin

pytestmark = pytest.mark.asyncio


async def test_admin_can_create_edit_and_deactivate_accounts(
    client: AsyncClient,
    admin_headers: dict,
):
    created = await client.post(
        "/api/v1/admin/users",
        headers=admin_headers,
        json={
            "name": "Nova Aluna",
            "email": "nova-aluna@kobra.dev",
            "role": "aluno",
            "password": "senha-inicial-forte-123",
        },
    )
    assert created.status_code == 201
    user_id = created.json()["id"]
    assert created.json()["role"] == "aluno"
    assert created.json()["is_active"] is True
    assert "hashed_password" not in created.json()

    listed = await client.get(
        "/api/v1/admin/users",
        headers=admin_headers,
        params={"search": "nova-aluna"},
    )
    assert listed.status_code == 200
    assert listed.json()["total"] == 1
    assert listed.json()["items"][0]["id"] == user_id

    updated = await client.patch(
        f"/api/v1/admin/users/{user_id}",
        headers=admin_headers,
        json={"name": "Aluna Atualizada", "role": "professor", "is_active": False},
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "Aluna Atualizada"
    assert updated.json()["role"] == "professor"
    assert updated.json()["is_active"] is False

    summary = await client.get("/api/v1/admin/summary", headers=admin_headers)
    assert summary.status_code == 200
    assert summary.json()["total_users"] == 1
    assert summary.json()["teachers"] == 1
    assert summary.json()["inactive_users"] == 1

    login = await client.post(
        "/api/v1/auth/login",
        data={"username": "nova-aluna@kobra.dev", "password": "senha-inicial-forte-123"},
    )
    assert login.status_code == 401


async def test_only_admins_can_manage_accounts(
    client: AsyncClient,
    auth_headers: dict,
):
    response = await client.get("/api/v1/admin/users", headers=auth_headers)
    assert response.status_code == 403

    register = await client.post(
        "/api/v1/auth/register",
        headers=auth_headers,
        json={"name": "Cadastro Público", "email": "publico@kobra.dev", "password": "senha-segura-123"},
    )
    assert register.status_code == 403


async def test_admin_cannot_create_another_admin(
    client: AsyncClient,
    admin_headers: dict,
):
    response = await client.post(
        "/api/v1/admin/users",
        headers=admin_headers,
        json={
            "name": "Outro Admin",
            "email": "outro-admin@kobra.dev",
            "role": "admin",
            "password": "senha-inicial-forte-123",
        },
    )
    assert response.status_code == 422


async def test_bootstrap_creates_admin_once(
    db_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
):
    email = "bootstrap-admin@kobra.dev"
    password = "senha-bootstrap-muito-forte-123"
    monkeypatch.setattr(settings, "BOOTSTRAP_ADMIN_EMAIL", email)
    monkeypatch.setattr(settings, "BOOTSTRAP_ADMIN_PASSWORD", password)

    assert await bootstrap_initial_admin(db_session) is True
    admin = await db_session.scalar(select(User).where(User.email == email))
    assert admin is not None
    assert admin.role == UserRole.admin
    assert admin.is_active is True
    assert verify_password(password, admin.hashed_password)

    monkeypatch.setattr(settings, "BOOTSTRAP_ADMIN_EMAIL", "other-admin@kobra.dev")
    monkeypatch.setattr(settings, "BOOTSTRAP_ADMIN_PASSWORD", "different-bootstrap-password")
    assert await bootstrap_initial_admin(db_session) is False
    assert await db_session.scalar(
        select(User.id).where(User.email == "other-admin@kobra.dev")
    ) is None
