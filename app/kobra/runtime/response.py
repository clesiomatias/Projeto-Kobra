"""Contrato de resposta JSON do Runtime Kobra 1.0.

Formato definido em ESPECIFICACAO_KOBRA_V1.md §15.3.
"""

from __future__ import annotations

from typing import TypedDict

from app.kobra.runtime.errors import KobraError


class SuccessResponse(TypedDict):
    success: bool
    output: str
    elapsed_ms: int


class ErrorResponse(TypedDict, total=False):
    success: bool
    code: str
    message: str
    line: int | None
    column: int | None


KobraResponse = SuccessResponse | ErrorResponse


def ok(output: str, elapsed_ms: int) -> SuccessResponse:
    """Resposta de sucesso — §15.3."""
    return {
        "success": True,
        "output": output,
        "elapsed_ms": elapsed_ms,
    }


def error(err: KobraError, elapsed_ms: int = 0) -> ErrorResponse:
    """Resposta de erro — §15.3. Nunca vaza stack trace Python."""
    resp: ErrorResponse = {
        "success": False,
        "code": err.code,
        "message": err.message,
    }
    if err.line is not None:
        resp["line"] = err.line
    if err.column is not None:
        resp["column"] = err.column
    return resp


def timeout(elapsed_ms: int) -> ErrorResponse:
    """Resposta para KOBRA-105 — tempo excedido."""
    return error(KobraError("KOBRA-105"), elapsed_ms)
