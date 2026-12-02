"""Testes de integração — /api/v1/runner

Cobre:
- execução Kobra com sucesso
- execução Python com sucesso
- erros KOBRA-001, KOBRA-005, KOBRA-101
- timeout (KOBRA-105)
- submissão de desafio com XP
- autenticação obrigatória
- linguagem inválida
"""

from __future__ import annotations

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Challenge, Lesson, Module

pytestmark = pytest.mark.asyncio

# ── Helpers ───────────────────────────────────────────────────────────────────

async def _create_challenge(db: AsyncSession, test_cases: list) -> int:
    """Cria módulo → lição → desafio e retorna o id do desafio."""
    module = Module(title="Módulo Teste", description="Teste", order=1)
    db.add(module)
    await db.flush()

    lesson = Lesson(
        module_id=module.id,
        title="Lição Teste",
        theory_markdown="# Teste",
        order=1,
    )
    db.add(lesson)
    await db.flush()

    challenge = Challenge(
        lesson_id=lesson.id,
        title="Desafio Teste",
        description="Teste",
        test_cases=test_cases,
        xp_reward=50,
    )
    db.add(challenge)
    await db.flush()
    return challenge.id


# ── /runner/run — sucesso ─────────────────────────────────────────────────────

async def test_run_imprimir(client: AsyncClient, auth_headers: dict):
    resp = await client.post(
        "/api/v1/runner/run",
        json={"code": 'imprimir("Olá Kobra")', "language": "kobra"},
        headers=auth_headers,
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is True
    assert "Olá Kobra" in data["output"]


async def test_run_condicional(client: AsyncClient, auth_headers: dict):
    code = "idade = 20\nse idade >= 18:\n    imprimir(\"Maior\")"
    resp = await client.post(
        "/api/v1/runner/run",
        json={"code": code, "language": "kobra"},
        headers=auth_headers,
    )
    assert resp.status_code == 200
    assert resp.json()["success"] is True
    assert "Maior" in resp.json()["output"]


async def test_run_funcao(client: AsyncClient, auth_headers: dict):
    code = "definir somar(a, b):\n    retornar a + b\nresultado = somar(5, 3)\nimprimir(resultado)"
    resp = await client.post(
        "/api/v1/runner/run",
        json={"code": code, "language": "kobra"},
        headers=auth_headers,
    )
    assert resp.status_code == 200
    assert resp.json()["success"] is True
    assert "8" in resp.json()["output"]


async def test_run_python_mode_rejected(client: AsyncClient, auth_headers: dict):
    resp = await client.post(
        "/api/v1/runner/run",
        json={"code": 'print("Python OK")', "language": "python"},
        headers=auth_headers,
    )
    assert resp.status_code == 422


async def test_submit_python_mode_rejected(client: AsyncClient, auth_headers: dict):
    resp = await client.post(
        "/api/v1/runner/submit-challenge/1",
        json={"code": 'print("Python OK")', "language": "python"},
        headers=auth_headers,
    )
    assert resp.status_code == 422


# ── /runner/run — erros KOBRA ─────────────────────────────────────────────────

async def test_run_kobra005_palavra_proibida(client: AsyncClient, auth_headers: dict):
    resp = await client.post(
        "/api/v1/runner/run",
        json={"code": "funcao teste():", "language": "kobra"},
        headers=auth_headers,
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is False
    assert data["code"] == "KOBRA-005"


async def test_run_kobra001_variavel_inexistente(client: AsyncClient, auth_headers: dict):
    resp = await client.post(
        "/api/v1/runner/run",
        json={"code": "imprimir(variavel_inexistente)", "language": "kobra"},
        headers=auth_headers,
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is False
    assert data["code"] == "KOBRA-001"


async def test_run_kobra101_divisao_zero(client: AsyncClient, auth_headers: dict):
    resp = await client.post(
        "/api/v1/runner/run",
        json={"code": "x = 10 / 0", "language": "kobra"},
        headers=auth_headers,
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is False
    assert data["code"] == "KOBRA-101"


async def test_run_kobra105_timeout(client: AsyncClient, auth_headers: dict):
    code = "enquanto Verdadeiro:\n    imprimir(1)"
    resp = await client.post(
        "/api/v1/runner/run",
        json={"code": code, "language": "kobra"},
        headers=auth_headers,
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is False
    assert data.get("code") in ("KOBRA-105", "KOBRA-002")


async def test_run_kobra005_import_bloqueado(client: AsyncClient, auth_headers: dict):
    resp = await client.post(
        "/api/v1/runner/run",
        json={"code": "importar os", "language": "kobra"},
        headers=auth_headers,
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is False
    assert data["code"] == "KOBRA-005"


# ── /runner/run — validação de entrada ───────────────────────────────────────

async def test_run_sem_autenticacao(client: AsyncClient):
    resp = await client.post(
        "/api/v1/runner/run",
        json={"code": 'imprimir("x")', "language": "kobra"},
    )
    assert resp.status_code == 401


async def test_run_linguagem_invalida(client: AsyncClient, auth_headers: dict):
    resp = await client.post(
        "/api/v1/runner/run",
        json={"code": 'imprimir("x")', "language": "javascript"},
        headers=auth_headers,
    )
    assert resp.status_code == 422


# ── /runner/submit-challenge — XP e progresso ────────────────────────────────

async def test_submit_challenge_aprovado_ganha_xp(
    client: AsyncClient, auth_headers: dict, db_session: AsyncSession
):
    challenge_id = await _create_challenge(db_session, [
        {"input": "", "expected_output": "8"},
    ])

    code = "definir somar(a, b):\n    retornar a + b\nresultado = somar(5, 3)\nimprimir(resultado)"
    resp = await client.post(
        f"/api/v1/runner/submit-challenge/{challenge_id}",
        json={"code": code, "language": "kobra"},
        headers=auth_headers,
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["all_passed"] is True
    assert data["xp_earned"] == 50


async def test_submit_challenge_reprovado_sem_xp(
    client: AsyncClient, auth_headers: dict, db_session: AsyncSession
):
    challenge_id = await _create_challenge(db_session, [
        {"input": "", "expected_output": "999"},
    ])

    resp = await client.post(
        f"/api/v1/runner/submit-challenge/{challenge_id}",
        json={"code": 'imprimir("errado")', "language": "kobra"},
        headers=auth_headers,
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["all_passed"] is False
    assert data["xp_earned"] == 0


async def test_submit_challenge_inexistente(client: AsyncClient, auth_headers: dict):
    resp = await client.post(
        "/api/v1/runner/submit-challenge/99999",
        json={"code": 'imprimir("x")', "language": "kobra"},
        headers=auth_headers,
    )
    assert resp.status_code == 404
