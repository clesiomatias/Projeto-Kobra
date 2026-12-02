from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import User, UserProgress, Challenge, ChallengeStatus
from app.schemas.schemas import ClassMetricsOut, StudentMetric


async def get_class_metrics(db: AsyncSession) -> ClassMetricsOut:
    students = await db.scalars(select(User).where(User.role == "aluno"))
    students = list(students)

    total_challenges = await db.scalar(select(func.count(Challenge.id))) or 1

    metrics: list[StudentMetric] = []
    for student in students:
        completed = await db.scalar(
            select(func.count(UserProgress.id)).where(
                UserProgress.user_id == student.id,
                UserProgress.status == ChallengeStatus.concluido,
            )
        ) or 0
        total_attempts = await db.scalar(
            select(func.sum(UserProgress.attempts)).where(
                UserProgress.user_id == student.id
            )
        ) or 0
        metrics.append(StudentMetric(
            user_id=student.id,
            name=student.name,
            email=student.email,
            xp=student.xp,
            streak_days=student.streak_days,
            completed_challenges=completed,
            total_attempts=total_attempts,
            last_login=student.last_login,
            progress_pct=round((completed / total_challenges) * 100, 1),
        ))

    avg_completion = round(sum(m.progress_pct for m in metrics) / len(metrics), 1) if metrics else 0.0
    avg_xp = round(sum(m.xp for m in metrics) / len(metrics), 1) if metrics else 0.0

    return ClassMetricsOut(
        total_students=len(metrics),
        avg_completion_pct=avg_completion,
        avg_xp=avg_xp,
        students=metrics,
    )
