from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import User
from app.db.session import get_db
from app.schemas.schemas import ClassMetricsOut
from app.services.auth_service import require_professor
from app.services.teacher_service import get_class_metrics

router = APIRouter(prefix="/teacher", tags=["Teacher"])


@router.get("/metrics", response_model=ClassMetricsOut)
async def class_metrics(
    _: User = Depends(require_professor),
    db: AsyncSession = Depends(get_db),
):
    return await get_class_metrics(db)
