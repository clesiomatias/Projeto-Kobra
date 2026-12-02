from __future__ import annotations

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import create_access_token, hash_password
from app.db.models import User, UserRole

pytestmark = pytest.mark.asyncio


async def _create_user(
    db: AsyncSession,
    name: str,
    email: str,
    role: UserRole,
) -> User:
    user = User(
        name=name,
        email=email,
        hashed_password=hash_password("test-password-2026"),
        role=role,
    )
    db.add(user)
    await db.flush()
    return user


async def test_admin_manages_school_class_and_memberships(
    client: AsyncClient,
    admin_headers: dict,
    db_session: AsyncSession,
):
    student = await _create_user(
        db_session, "Aluno da Turma", "aluno-turma@kobra.dev", UserRole.aluno
    )
    teacher = await _create_user(
        db_session, "Professora da Turma", "prof-turma@kobra.dev", UserRole.professor
    )

    school_response = await client.post(
        "/api/v1/admin/schools",
        json={"name": "Escola Municipal"},
        headers=admin_headers,
    )
    assert school_response.status_code == 201
    school_id = school_response.json()["id"]

    class_response = await client.post(
        "/api/v1/admin/classes",
        json={"school_id": school_id, "name": "6º ano A", "academic_year": 2026},
        headers=admin_headers,
    )
    assert class_response.status_code == 201
    classroom_id = class_response.json()["id"]

    enrollment = await client.put(
        f"/api/v1/admin/classes/{classroom_id}/students/{student.id}",
        headers=admin_headers,
    )
    assignment = await client.put(
        f"/api/v1/admin/classes/{classroom_id}/teachers/{teacher.id}",
        headers=admin_headers,
    )
    assert enrollment.status_code == 204
    assert assignment.status_code == 204

    members = await client.get(
        f"/api/v1/admin/classes/{classroom_id}/members",
        headers=admin_headers,
    )
    assert members.status_code == 200
    assert [member["id"] for member in members.json()["students"]] == [str(student.id)]
    assert [member["id"] for member in members.json()["teachers"]] == [str(teacher.id)]

    teacher_headers = {
        "Authorization": f"Bearer {create_access_token(teacher.id)}",
    }
    teacher_classes = await client.get(
        "/api/v1/teacher/classes",
        headers=teacher_headers,
    )
    assert teacher_classes.status_code == 200
    assert [class_item["id"] for class_item in teacher_classes.json()] == [classroom_id]

    metrics = await client.get(
        "/api/v1/teacher/metrics?academic_year=2026",
        headers=teacher_headers,
    )
    assert metrics.status_code == 200
    assert [item["user_id"] for item in metrics.json()["students"]] == [str(student.id)]


async def test_enrollment_moves_student_and_teacher_cannot_read_unassigned_class(
    client: AsyncClient,
    admin_headers: dict,
    db_session: AsyncSession,
):
    school = await client.post(
        "/api/v1/admin/schools",
        json={"name": "Escola de Teste"},
        headers=admin_headers,
    )
    school_id = school.json()["id"]
    class_ids = []
    for name in ("6º ano A", "6º ano B"):
        response = await client.post(
            "/api/v1/admin/classes",
            json={"school_id": school_id, "name": name, "academic_year": 2026},
            headers=admin_headers,
        )
        class_ids.append(response.json()["id"])

    student = await _create_user(
        db_session, "Aluno Transferido", "transferido@kobra.dev", UserRole.aluno
    )
    teacher = await _create_user(
        db_session, "Professor Atribuído", "atribuido@kobra.dev", UserRole.professor
    )
    await client.put(
        f"/api/v1/admin/classes/{class_ids[0]}/students/{student.id}",
        headers=admin_headers,
    )
    duplicate_enrollment = await client.put(
        f"/api/v1/admin/classes/{class_ids[1]}/students/{student.id}",
        headers=admin_headers,
    )
    assert duplicate_enrollment.status_code == 409
    await client.delete(
        f"/api/v1/admin/classes/{class_ids[0]}/students/{student.id}",
        headers=admin_headers,
    )
    moved_enrollment = await client.put(
        f"/api/v1/admin/classes/{class_ids[1]}/students/{student.id}",
        headers=admin_headers,
    )
    assert moved_enrollment.status_code == 204
    await client.put(
        f"/api/v1/admin/classes/{class_ids[0]}/teachers/{teacher.id}",
        headers=admin_headers,
    )

    old_members = await client.get(
        f"/api/v1/admin/classes/{class_ids[0]}/members",
        headers=admin_headers,
    )
    new_members = await client.get(
        f"/api/v1/admin/classes/{class_ids[1]}/members",
        headers=admin_headers,
    )
    assert old_members.json()["students"] == []
    assert [member["id"] for member in new_members.json()["students"]] == [str(student.id)]

    teacher_headers = {
        "Authorization": f"Bearer {create_access_token(teacher.id)}",
    }
    forbidden_metrics = await client.get(
        f"/api/v1/teacher/metrics?class_id={class_ids[1]}",
        headers=teacher_headers,
    )
    assert forbidden_metrics.status_code == 404


async def test_school_and_class_management_requires_admin(client: AsyncClient):
    response = await client.get("/api/v1/admin/schools")
    assert response.status_code == 401
