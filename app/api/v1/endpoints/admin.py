from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import hash_password
from app.db.models import User, UserRole
from app.db.session import get_db
from app.schemas.schemas import (
    AdminSummaryOut,
    AdminUserCreate,
    AdminUserOut,
    AdminUserPageOut,
    AdminUserUpdate,
)
from app.services.auth_service import require_admin

router = APIRouter(prefix="/admin", tags=["Administração"])
MANAGED_ROLES = (UserRole.aluno, UserRole.professor)


@router.get("/summary", response_model=AdminSummaryOut)
async def get_summary(
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    total = await db.scalar(
        select(func.count(User.id)).where(User.role.in_(MANAGED_ROLES))
    )
    students = await db.scalar(
        select(func.count(User.id)).where(User.role == UserRole.aluno)
    )
    teachers = await db.scalar(
        select(func.count(User.id)).where(User.role == UserRole.professor)
    )
    inactive = await db.scalar(
        select(func.count(User.id)).where(
            User.role.in_(MANAGED_ROLES),
            User.is_active.is_(False),
        )
    )
    return AdminSummaryOut(
        total_users=total or 0,
        students=students or 0,
        teachers=teachers or 0,
        inactive_users=inactive or 0,
    )


@router.get("/users", response_model=AdminUserPageOut)
async def list_users(
    search: str | None = Query(default=None, max_length=200),
    role: Literal["aluno", "professor"] | None = None,
    is_active: bool | None = None,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    filters = [User.role.in_(MANAGED_ROLES)]
    if search and search.strip():
        term = f"%{search.strip()}%"
        filters.append(or_(User.name.ilike(term), User.email.ilike(term)))
    if role:
        filters.append(User.role == UserRole(role))
    if is_active is not None:
        filters.append(User.is_active.is_(is_active))

    total = await db.scalar(select(func.count(User.id)).where(*filters))
    users = await db.scalars(
        select(User)
        .where(*filters)
        .order_by(User.created_at.desc(), User.id)
        .offset(offset)
        .limit(limit)
    )
    return AdminUserPageOut(items=list(users.all()), total=total or 0)


@router.post("/users", response_model=AdminUserOut, status_code=201)
async def create_user(
    data: AdminUserCreate,
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    email = str(data.email).lower()
    name = data.name.strip()
    if not name:
        raise HTTPException(status_code=422, detail="O nome não pode ficar vazio.")
    existing = await db.scalar(
        select(User.id).where(func.lower(User.email) == email).limit(1)
    )
    if existing is not None:
        raise HTTPException(status_code=409, detail="E-mail já cadastrado.")

    user = User(
        name=name,
        email=email,
        hashed_password=hash_password(data.password),
        role=UserRole(data.role),
        is_active=True,
    )
    db.add(user)
    try:
        await db.commit()
    except IntegrityError as error:
        await db.rollback()
        raise HTTPException(status_code=409, detail="E-mail já cadastrado.") from error
    await db.refresh(user)
    return user


@router.patch("/users/{user_id}", response_model=AdminUserOut)
async def update_user(
    user_id: UUID,
    data: AdminUserUpdate,
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    user = await db.scalar(
        select(User)
        .where(User.id == user_id, User.role.in_(MANAGED_ROLES))
        .limit(1)
    )
    if user is None:
        raise HTTPException(status_code=404, detail="Conta não encontrada.")

    changes = data.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(status_code=422, detail="Informe ao menos um campo para atualizar.")
    if any(value is None for value in changes.values()):
        raise HTTPException(status_code=422, detail="Os campos enviados não podem ser nulos.")

    if "name" in changes:
        name = changes["name"].strip()
        if not name:
            raise HTTPException(status_code=422, detail="O nome não pode ficar vazio.")
        user.name = name
    if "email" in changes:
        email = str(changes["email"]).lower()
        duplicate = await db.scalar(
            select(User.id)
            .where(func.lower(User.email) == email, User.id != user.id)
            .limit(1)
        )
        if duplicate is not None:
            raise HTTPException(status_code=409, detail="E-mail já cadastrado.")
        user.email = email
    if "role" in changes:
        user.role = UserRole(changes["role"])
    if "is_active" in changes:
        user.is_active = changes["is_active"]
    if "password" in changes:
        user.hashed_password = hash_password(changes["password"])

    try:
        await db.commit()
    except IntegrityError as error:
        await db.rollback()
        raise HTTPException(status_code=409, detail="E-mail já cadastrado.") from error
    await db.refresh(user)
    return user


@router.delete("/users/{user_id}")
async def delete_user(
    user_id: UUID,
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    user = await db.scalar(
        select(User)
        .where(User.id == user_id, User.role.in_(MANAGED_ROLES))
        .limit(1)
    )
    if user is None:
        raise HTTPException(status_code=404, detail="Conta não encontrada.")

    await db.delete(user)
    await db.commit()
    return {"message": "Conta excluída permanentemente."}
