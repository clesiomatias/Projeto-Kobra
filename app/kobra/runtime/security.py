"""Validações de segurança da plataforma Kobra 1.0.

Restrições definidas em ESPECIFICACAO_KOBRA_V1.md §13.
"""

from __future__ import annotations

from runtime.errors import KobraError

# Tamanho máximo de código aceito pela plataforma
MAX_CODE_CHARS: int = 8_192

# Limite de saída em caracteres
MAX_OUTPUT_CHARS: int = 10_000

# Tempo máximo de execução em segundos
MAX_TIMEOUT_SECONDS: float = 5.0

# Memória máxima do processo filho em MB
MAX_MEMORY_MB: int = 128


def validate_code(code: str) -> None:
    """Valida o código antes de qualquer processamento.

    Levanta KobraError se o código for inválido ou exceder os limites.
    """
    if not isinstance(code, str):
        raise KobraError("KOBRA-002", message="O código deve ser uma string.")

    if not code.strip():
        raise KobraError("KOBRA-002", message="O código não pode estar vazio.")

    if len(code) > MAX_CODE_CHARS:
        raise KobraError(
            "KOBRA-002",
            message=f"O código excede o limite de {MAX_CODE_CHARS} caracteres.",
        )
