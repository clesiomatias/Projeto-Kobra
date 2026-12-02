from fastapi import APIRouter, Depends
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import User, UserBadge
from app.db.session import get_db
from app.schemas.schemas import RegisterIn, TokenOut, UserOut, BadgeOut
from app.services.auth_service import (
    authenticate_user,
    get_current_user,
    register_user,
    require_admin,
)

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/register", response_model=UserOut, status_code=201)
async def register(
    data: RegisterIn,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    return await register_user(data, db)


@router.post("/login", response_model=TokenOut)
async def login(form: OAuth2PasswordRequestForm = Depends(), db: AsyncSession = Depends(get_db)):
    token = await authenticate_user(form.username, form.password, db)
    return TokenOut(access_token=token)


@router.get("/me", response_model=UserOut)
async def me(user: User = Depends(get_current_user)):
    badges = [
        BadgeOut(
            id=ub.badge.id,
            name=ub.badge.name,
            description=ub.badge.description,
            icon_slug=ub.badge.icon_slug,
            xp_required=ub.badge.xp_required,
            unlocked_at=ub.unlocked_at,
        )
        for ub in user.badges
    ]
    return UserOut(
        id=user.id,
        name=user.name,
        email=user.email,
        role=user.role,
        is_active=user.is_active,
        xp=user.xp,
        streak_days=user.streak_days,
        created_at=user.created_at,
        badges=badges,
    )
