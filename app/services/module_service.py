from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.models import Lesson, Module, UserProgress, User


async def get_modules_with_status(user: User, db: AsyncSession) -> list[dict]:
    modules = await db.scalars(
        select(Module)
        .where(Module.is_active == True)
        .options(
            selectinload(Module.lessons).selectinload(Lesson.challenges)
        )
        .order_by(Module.order)
    )

    # Mapa de progresso do usuário
    progress_rows = await db.scalars(
        select(UserProgress).where(UserProgress.user_id == user.id)
    )
    progress_map = {p.challenge_id: p.status for p in progress_rows}

    result = []
    for mod in modules:
        lessons_out = []
        for lesson in mod.lessons:
            challenges_out = []
            for ch in lesson.challenges:
                challenges_out.append({
                    "id": ch.id,
                    "title": ch.title,
                    "description": ch.description,
                    "initial_code": ch.initial_code,
                    "xp_reward": ch.xp_reward,
                    "status": progress_map.get(ch.id, "pendente"),
                })
            lessons_out.append({
                "id": lesson.id,
                "title": lesson.title,
                "theory_markdown": lesson.theory_markdown,
                "kobra_example": lesson.kobra_example,
                "order": lesson.order,
                "challenges": challenges_out,
            })
        result.append({
            "id": mod.id,
            "title": mod.title,
            "description": mod.description,
            "order": mod.order,
            "is_active": mod.is_active,
            "lessons": lessons_out,
        })
    return result
