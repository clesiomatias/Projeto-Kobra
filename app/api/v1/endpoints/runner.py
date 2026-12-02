from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import User
from app.db.session import get_db
from app.schemas.schemas import RunIn, RunOut, TranspileIn, TranspileOut, SubmitIn, SubmitOut
from app.services.auth_service import get_current_user
from app.services.runner_service import run_code, transpile_code, submit_challenge

router = APIRouter(prefix="/runner", tags=["Runner"])


@router.post("/run", response_model=RunOut)
async def run(data: RunIn, _: User = Depends(get_current_user)):
    result = await run_code(data.code, data.language)
    return RunOut(**result)


@router.post("/transpile", response_model=TranspileOut)
async def transpile(data: TranspileIn, _: User = Depends(get_current_user)):
    python_code = await transpile_code(data.code)
    return TranspileOut(python_code=python_code)


@router.post("/submit-challenge/{challenge_id}", response_model=SubmitOut)
async def submit(
    challenge_id: int,
    data: SubmitIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await submit_challenge(challenge_id, data.code, data.language, user, db)
