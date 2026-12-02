from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.api import api_router
from app.core.config import settings
from app.db.base import Base
from app.db.session import AsyncSessionLocal, engine
from app.services.bootstrap_service import bootstrap_initial_admin


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Cria tabelas se não existirem (útil em dev; em prod use Alembic)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with AsyncSessionLocal() as session:
        await bootstrap_initial_admin(session)
    yield
    await engine.dispose()


app = FastAPI(
    title="Projeto Kobra API",
    description="Backend da plataforma educacional Kobra — execução de código, trilhas e gamificação.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)


@app.get("/health", tags=["Health"])
async def health():
    return {"status": "ok", "version": "1.0.0"}
