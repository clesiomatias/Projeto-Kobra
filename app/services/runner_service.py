from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.kobra.runtime.executor import execute
from app.kobra.runtime.compiler import compile_kobra
from app.db.models import Challenge, UserProgress, User, Badge, UserBadge, ChallengeStatus
from app.schemas.schemas import SubmitOut, TestCaseResult


async def run_code(code: str, language: str) -> dict:
    """Executa código e retorna resposta no formato §15.3."""
    if language != "kobra":
        raise HTTPException(status_code=422, detail="A execução Python não está habilitada.")
    return execute(code)


async def transpile_code(code: str) -> str:
    """Transpila Kobra → Python. Levanta KobraError em caso de falha."""
    return compile_kobra(code, web_mode=True)


async def submit_challenge(
    challenge_id: int,
    code: str,
    language: str,
    user: User,
    db: AsyncSession,
) -> SubmitOut:
    if language != "kobra":
        raise HTTPException(status_code=422, detail="A execução Python não está habilitada.")

    challenge = await db.get(Challenge, challenge_id)
    if not challenge:
        raise HTTPException(status_code=404, detail="Desafio não encontrado.")

    progress = await db.scalar(
        select(UserProgress).where(
            UserProgress.user_id == user.id,
            UserProgress.challenge_id == challenge_id,
        )
    )
    if not progress:
        progress = UserProgress(user_id=user.id, challenge_id=challenge_id, attempts=0)
        db.add(progress)
        await db.flush()  # garante que attempts seja inicializado pelo banco

    progress.attempts += 1
    progress.submitted_code = code

    test_results: list[TestCaseResult] = []
    all_passed = True

    for tc in challenge.test_cases:
        inputs = tc.get("input", "")
        expected = tc.get("expected_output", "").strip()

        # Entradas passadas via parâmetro — sem injeção de código
        result = execute(code, inputs=inputs or None)

        got = result.get("output", "").strip()
        passed = got == expected and bool(result.get("success", False))
        if not passed:
            all_passed = False
        test_results.append(TestCaseResult(passed=passed, expected=expected, got=got))

    xp_earned = 0
    if all_passed and progress.status != ChallengeStatus.concluido:
        progress.status = ChallengeStatus.concluido
        progress.completed_at = datetime.now(timezone.utc)
        xp_earned = challenge.xp_reward
        user.xp += xp_earned
        await _update_streak(user)
        await _check_badges(user, db)

    await db.commit()

    return SubmitOut(
        all_passed=all_passed,
        xp_earned=xp_earned,
        test_results=test_results,
        message="Parabéns! Desafio concluído!" if all_passed else "Alguns testes falharam. Continue tentando!",
    )


async def _update_streak(user: User) -> None:
    from datetime import date
    today = date.today()
    last = user.last_login.date() if user.last_login else None
    if last is None or (today - last).days > 1:
        user.streak_days = 1
    elif (today - last).days == 1:
        user.streak_days += 1


async def _check_badges(user: User, db: AsyncSession) -> None:
    badges = await db.scalars(select(Badge).where(Badge.xp_required <= user.xp))
    existing_ids = {ub.badge_id for ub in user.badges}
    for badge in badges:
        if badge.id not in existing_ids:
            db.add(UserBadge(user_id=user.id, badge_id=badge.id))
