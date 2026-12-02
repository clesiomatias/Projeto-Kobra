import logging

from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import hash_password
from app.db.models import User, UserRole

logger = logging.getLogger(__name__)
email_adapter = TypeAdapter(EmailStr)


async def bootstrap_initial_admin(session: AsyncSession) -> bool:
    raw_email = (settings.BOOTSTRAP_ADMIN_EMAIL or "").strip()
    password = settings.BOOTSTRAP_ADMIN_PASSWORD or ""
    if not raw_email and not password:
        return False
    if not raw_email or not password:
        raise RuntimeError(
            "Configure BOOTSTRAP_ADMIN_EMAIL e BOOTSTRAP_ADMIN_PASSWORD juntos, "
            "ou remova ambos após provisionar o administrador."
        )
    if len(password) < 12 or len(password) > 72:
        raise RuntimeError("BOOTSTRAP_ADMIN_PASSWORD deve ter entre 12 e 72 caracteres.")
    try:
        email = str(email_adapter.validate_python(raw_email)).lower()
    except ValidationError as error:
        raise RuntimeError("BOOTSTRAP_ADMIN_EMAIL deve conter um e-mail válido.") from error

    existing_admin = await session.scalar(
        select(User.id).where(User.role == UserRole.admin).limit(1)
    )
    if existing_admin is not None:
        return False

    user = await session.scalar(
        select(User).where(func.lower(User.email) == email).limit(1)
    )
    if user is None:
        user = User(
            name="Administrador",
            email=email,
            hashed_password=hash_password(password),
            role=UserRole.admin,
        )
        session.add(user)
    else:
        user.role = UserRole.admin
        user.is_active = True
        user.hashed_password = hash_password(password)

    await session.commit()
    logger.info("Administrador inicial provisionado.")
    return True
