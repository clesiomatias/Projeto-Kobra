"""Configuração compartilhada da suíte de testes do Runtime Kobra 1.0."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

# Garante que linguagem kobra/ esteja no path para todos os testes
_LANG_DIR = str(Path(__file__).resolve().parent.parent.parent)
if _LANG_DIR not in sys.path:
    sys.path.insert(0, _LANG_DIR)

from runtime.executor import execute  # noqa: E402


@pytest.fixture
def run():
    """Executa código Kobra e retorna a resposta JSON padronizada."""
    def _run(code: str, inputs=None):
        return execute(code.strip(), inputs=inputs)
    return _run


def assert_ok(result: dict, expected_output: str) -> None:
    assert result["success"] is True, f"Esperava sucesso, mas obteve erro: {result}"
    assert result["output"].strip() == expected_output.strip()


def assert_error(result: dict, code: str) -> None:
    assert result["success"] is False, f"Esperava erro {code}, mas obteve sucesso: {result}"
    assert result["code"] == code, f"Esperava {code}, obteve {result.get('code')}"
