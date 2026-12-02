import uuid
from datetime import datetime, timezone

from fastapi import Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import hash_password, verify_password, create_access_token, decode_access_token
from app.db.models import User, UserBadge, UserRole
from app.db.session import get_db
from app.schemas.schemas import RegisterIn

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")


async def register_user(data: RegisterIn, db: AsyncSession) -> User:
    existing = await db.scalar(select(User).where(User.email == data.email))
    if existing:
        raise HTTPException(status_code=400, detail="E-mail já cadastrado.")
    user = User(name=data.name, email=data.email, hashed_password=hash_password(data.password))
    db.add(user)
    await db.commit()
    await db.refresh(user)
    # Carrega badges explicitamente para evitar MissingGreenlet na serialização
    user = await db.scalar(
        select(User)
        .where(User.id == user.id)
        .options(selectinload(User.badges).selectinload(UserBadge.badge))
    )
    return user


async def authenticate_user(email: str, password: str, db: AsyncSession) -> str:
    user = await db.scalar(select(User).where(User.email == email))
    if not user or not user.is_active or not verify_password(password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Credenciais inválidas.")
    user.last_login = datetime.now(timezone.utc)
    await db.commit()
    return create_access_token(user.id)


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    user_id = decode_access_token(token)
    if not user_id:
        raise HTTPException(status_code=401, detail="Token inválido ou expirado.")
    user = await db.scalar(
        select(User)
        .where(User.id == uuid.UUID(user_id))
        .options(selectinload(User.badges).selectinload(UserBadge.badge))
    )
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado.")
    if not user.is_active:
        raise HTTPException(status_code=401, detail="Esta conta está desativada.")
    return user


async def require_professor(user: User = Depends(get_current_user)) -> User:
    if user.role not in (UserRole.professor, UserRole.admin):
        raise HTTPException(status_code=403, detail="Acesso restrito a professores.")
    return user


async def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != UserRole.admin:
        raise HTTPException(status_code=403, detail="Acesso restrito a administradores.")
    return user
