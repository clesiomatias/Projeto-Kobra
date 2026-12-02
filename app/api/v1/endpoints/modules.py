from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import User
from app.db.session import get_db
from app.services.auth_service import get_current_user
from app.services.module_service import get_modules_with_status

router = APIRouter(prefix="/modules", tags=["Modules"])


@router.get("/")
async def list_modules(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await get_modules_with_status(user, db)
