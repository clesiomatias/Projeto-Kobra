from fastapi import APIRouter

from app.api.v1.endpoints import admin, auth, runner, modules, progress, docs, teacher

api_router = APIRouter(prefix="/api/v1")

api_router.include_router(auth.router)
api_router.include_router(admin.router)
api_router.include_router(runner.router)
api_router.include_router(modules.router)
api_router.include_router(progress.router)
api_router.include_router(docs.router)
api_router.include_router(teacher.router)
