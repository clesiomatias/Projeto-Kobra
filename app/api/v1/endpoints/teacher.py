from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import User
from app.db.session import get_db
from app.schemas.schemas import ClassMetricsOut, TeacherClassOut
from app.services.auth_service import require_professor
from app.services.teacher_service import get_available_classes, get_class_metrics

router = APIRouter(prefix="/teacher", tags=["Teacher"])


@router.get("/metrics", response_model=ClassMetricsOut)
async def class_metrics(
    school_id: int | None = Query(default=None, gt=0),
    class_id: int | None = Query(default=None, gt=0),
    academic_year: int | None = Query(default=None, ge=2000, le=2100),
    user: User = Depends(require_professor),
    db: AsyncSession = Depends(get_db),
):
    return await get_class_metrics(db, user, school_id, class_id, academic_year)


@router.get("/classes", response_model=list[TeacherClassOut])
async def available_classes(
    user: User = Depends(require_professor),
    db: AsyncSession = Depends(get_db),
):
    return await get_available_classes(db, user)
