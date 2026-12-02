"""Executor oficial do Runtime Kobra 1.0.

Fluxo:
    código Kobra
        → security.validate_code()
        → compiler.compile_kobra()
        → InterpretadorKobra.executar()
        → response.ok() | response.error()

A resposta segue sempre o contrato de ESPECIFICACAO_KOBRA_V1.md §15.3.
"""

from __future__ import annotations

import sys
import time
from pathlib import Path
from typing import Iterable

# Garante que linguagem kobra/ esteja no path
_LANG_DIR = str(Path(__file__).resolve().parent.parent)
if _LANG_DIR not in sys.path:
    sys.path.insert(0, _LANG_DIR)

from interpretador import InterpretadorKobra  # noqa: E402
from runtime import response  # noqa: E402
from runtime.compiler import compile_kobra  # noqa: E402
from runtime.errors import KobraError, from_runtime_error  # noqa: E402
from runtime.response import KobraResponse  # noqa: E402
from runtime.security import (  # noqa: E402
    MAX_MEMORY_MB,
    MAX_OUTPUT_CHARS,
    MAX_TIMEOUT_SECONDS,
    validate_code,
)


def _classificar_erro_runtime(msg: str) -> KobraError:
    """Converte mensagem de erro do interpretador em KobraError com código correto.

    O InterpretadorKobra retorna erros como strings no formato:
    'ExcecaoPython na linha N: descricao'
    """
    msg_lower = msg.lower()

    if "zerodivisionerror" in msg_lower or "division by zero" in msg_lower:
        return KobraError("KOBRA-101", message=msg)

    if "typeerror" in msg_lower:
        return KobraError("KOBRA-102", message=msg)

    if "valueerror" in msg_lower or "overflowerror" in msg_lower:
        return KobraError("KOBRA-103", message=msg)

    if "nameerror" in msg_lower or "is not defined" in msg_lower:
        # Extrai o nome da variável da mensagem 'name \'x\' is not defined'
        import re
        match = re.search(r"name '([^']+)' is not defined", msg)
        nome = match.group(1) if match else "desconhecida"
        return KobraError("KOBRA-001", message=f"Variável '{nome}' não encontrada")

    if "tempo limite" in msg_lower or "timeout" in msg_lower:
        return KobraError("KOBRA-105")

    return KobraError("KOBRA-002", message=msg)


def execute(
    code: str,
    inputs: Iterable[object] | str | None = None,
    *,
    timeout_seconds: float = MAX_TIMEOUT_SECONDS,
    max_output_chars: int = MAX_OUTPUT_CHARS,
    max_memory_mb: int = MAX_MEMORY_MB,
    web_mode: bool = True,
) -> KobraResponse:
    """Executa código Kobra e retorna resposta JSON padronizada.

    Nunca levanta exceção — todos os erros são capturados e convertidos
    para o formato de erro da spec §15.3.
    """
    inicio = time.monotonic()

    # 1. Validação de segurança
    try:
        validate_code(code)
    except KobraError as exc:
        return response.error(exc)

    # 2. Compilação Kobra → Python
    try:
        compile_kobra(code, web_mode=web_mode)
    except KobraError as exc:
        elapsed = int((time.monotonic() - inicio) * 1_000)
        return response.error(exc, elapsed)

    # 3. Execução via InterpretadorKobra (subprocesso isolado)
    try:
        interpretador = InterpretadorKobra(
            modo_web=web_mode,
            timeout_seconds=timeout_seconds,
            max_output_chars=max_output_chars,
            max_memory_mb=max_memory_mb,
        )
        resultado = interpretador.executar(code, inputs)
    except Exception as exc:
        elapsed = int((time.monotonic() - inicio) * 1_000)
        return response.error(from_runtime_error(exc), elapsed)

    elapsed = int((time.monotonic() - inicio) * 1_000)

    # 4. Mapeia resultado do InterpretadorKobra para contrato da spec
    if resultado["success"]:
        return response.ok(resultado["output"], elapsed)

    err_msg = resultado.get("error") or ""

    # Timeout detectado pelo interpretador
    if "tempo limite" in err_msg.lower() or "timeout" in err_msg.lower():
        return response.timeout(elapsed)

    # Classifica erros de runtime pela mensagem retornada pelo interpretador
    kobra_err = _classificar_erro_runtime(err_msg)
    return response.error(kobra_err, elapsed)


def execute_python(
    code: str,
    *,
    timeout_seconds: float = MAX_TIMEOUT_SECONDS,
) -> KobraResponse:
    """Executa Python puro (modo Python da IDE). Sem transpilação Kobra."""
    import subprocess
    import os

    inicio = time.monotonic()

    if not isinstance(code, str) or not code.strip():
        err = KobraError("KOBRA-002", message="O código não pode estar vazio.")
        return response.error(err)

    import tempfile
    with tempfile.NamedTemporaryFile(
        mode="w", suffix=".py", delete=False, encoding="utf-8"
    ) as tmp:
        tmp.write(code)
        tmp_path = tmp.name

    try:
        proc = subprocess.run(
            [sys.executable, tmp_path],
            capture_output=True,
            text=True,
            timeout=timeout_seconds,
            env={"PATH": os.environ.get("PATH", ""), "PYTHONIOENCODING": "utf-8"},
        )
        elapsed = int((time.monotonic() - inicio) * 1_000)

        if proc.returncode != 0:
            err = KobraError("KOBRA-002", message=proc.stderr.strip() or "Erro de execução.")
            return response.error(err, elapsed)

        return response.ok(proc.stdout, elapsed)

    except subprocess.TimeoutExpired:
        elapsed = int((time.monotonic() - inicio) * 1_000)
        return response.timeout(elapsed)
    except Exception as exc:
        elapsed = int((time.monotonic() - inicio) * 1_000)
        return response.error(from_runtime_error(exc), elapsed)
    finally:
        os.unlink(tmp_path)
