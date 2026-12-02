"""Fachada do Runtime Kobra 1.0 para o backend FastAPI."""

from __future__ import annotations

from app.kobra.language import KOBRA_KEYWORD_MAP
from app.kobra.runtime.compiler import compile_kobra
from app.kobra.runtime.executor import execute
from app.kobra.runtime.response import KobraResponse


class KobraEngine:
    """Fachada compatível com a API consumida pelo backend."""

    def execute(self, code: str, timeout_seconds: int | None = None) -> KobraResponse:

        kwargs = {}

        if timeout_seconds is not None:
            kwargs["timeout_seconds"] = float(timeout_seconds)

        return execute(code, **kwargs)

    def transpile_to_python(self, code: str) -> str:
        return compile_kobra(code, web_mode=True)


kobra_engine = KobraEngine()
