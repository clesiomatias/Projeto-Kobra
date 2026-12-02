import hashlib
import hmac
from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import HTTPException, Request
from sqlalchemy import delete
from sqlalchemy.dialects.postgresql import insert as postgres_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db.models import PlaygroundRateLimit

EXECUTIONS_PER_MINUTE = 10
SIGNATURE_VALIDITY_SECONDS = 60


def get_signed_session_id(request: Request) -> str:
    session_id = request.headers.get("x-playground-session", "")
    timestamp = request.headers.get("x-playground-timestamp", "")
    signature = request.headers.get("x-playground-signature", "")
    try:
        parsed_id = UUID(session_id)
        parsed_timestamp = int(timestamp)
    except (ValueError, TypeError):
        raise HTTPException(status_code=401, detail="Sessão do playground inválida.")
    if str(parsed_id) != session_id.lower():
        raise HTTPException(status_code=401, detail="Sessão do playground inválida.")
    if not settings.PLAYGROUND_PROXY_SECRET:
        raise HTTPException(status_code=503, detail="O playground ainda não foi configurado.")

    now_seconds = int(datetime.now(timezone.utc).timestamp())
    if abs(now_seconds - parsed_timestamp) > SIGNATURE_VALIDITY_SECONDS:
        raise HTTPException(status_code=401, detail="Assinatura do playground expirada.")

    message = f"{session_id}:{timestamp}".encode("utf-8")
    expected_signature = hmac.new(
        settings.PLAYGROUND_PROXY_SECRET.encode("utf-8"),
        message,
        hashlib.sha256,
    ).hexdigest()
    if not hmac.compare_digest(signature, expected_signature):
        raise HTTPException(status_code=401, detail="Assinatura do playground inválida.")
    return session_id


async def consume_execution_quota(
    db: AsyncSession,
    session_id: str,
) -> tuple[bool, int]:
    now = datetime.now(timezone.utc)
    window_start = now.replace(second=0, microsecond=0)
    dialect = db.get_bind().dialect.name
    if dialect == "postgresql":
        insert = postgres_insert
    elif dialect == "sqlite":
        insert = sqlite_insert
    else:
        raise RuntimeError(f"Playground quota is unsupported for database dialect: {dialect}")
    statement = insert(PlaygroundRateLimit).values(
        session_id=session_id,
        window_start=window_start,
        request_count=1,
    )
    statement = statement.on_conflict_do_update(
        index_elements=[
            PlaygroundRateLimit.session_id,
            PlaygroundRateLimit.window_start,
        ],
        set_={
            "request_count": PlaygroundRateLimit.request_count + 1,
        },
    ).returning(PlaygroundRateLimit.request_count)
    request_count = (await db.execute(statement)).scalar_one()
    await db.execute(
        delete(PlaygroundRateLimit).where(
            PlaygroundRateLimit.window_start < now - timedelta(hours=24)
        )
    )
    await db.commit()

    remaining_seconds = 60 - now.second
    return request_count <= EXECUTIONS_PER_MINUTE, remaining_seconds
