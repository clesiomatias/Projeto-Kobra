from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import User, UserProgress, Challenge
from app.db.session import get_db
from app.schemas.schemas import ProgressOut
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/progress", tags=["Progress"])


@router.get("/", response_model=list[ProgressOut])
async def my_progress(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = await db.scalars(
        select(UserProgress).where(UserProgress.user_id == user.id)
    )
    result = []
    for p in rows:
        challenge = await db.get(Challenge, p.challenge_id)
        result.append(ProgressOut(
            challenge_id=p.challenge_id,
            status=p.status,
            attempts=p.attempts,
            completed_at=p.completed_at,
            xp_earned=challenge.xp_reward if p.status == "concluido" else 0,
        ))
    return result
