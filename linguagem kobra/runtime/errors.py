"""Catálogo oficial de erros da Linguagem Kobra 1.0.

Definido em ESPECIFICACAO_KOBRA_V1.md §15.
"""

from __future__ import annotations

from typing import Final

# ---------------------------------------------------------------------------
# Catálogo — §15.1 erros de compilação/análise
# ---------------------------------------------------------------------------

KOBRA_ERRORS: Final[dict[str, str]] = {
    # Compilação / análise
    "KOBRA-001": "Variável não encontrada",
    "KOBRA-002": "Sintaxe inválida",
    "KOBRA-003": "Bloco necessita de ':'",
    "KOBRA-004": "Use 4 espaços para blocos",
    "KOBRA-005": "Palavra não pertence à linguagem Kobra",
    "KOBRA-006": "Função não encontrada",
    # Execução — §15.2
    "KOBRA-101": "Não é permitido dividir por zero",
    "KOBRA-102": "Operação inválida entre tipos",
    "KOBRA-103": "Não foi possível converter valor",
    "KOBRA-104": "Quantidade de argumentos incorreta",
    "KOBRA-105": "Execução interrompida por limite de tempo",
}


class KobraError(Exception):
    """Erro Kobra com código oficial, mensagem, linha e coluna."""

    def __init__(
        self,
        code: str,
        message: str | None = None,
        line: int | None = None,
        column: int | None = None,
    ) -> None:
        self.code = code
        self.message = message or KOBRA_ERRORS.get(code, "Erro desconhecido")
        self.line = line
        self.column = column
        super().__init__(self.message)


def from_lex_error(exc: Exception) -> KobraError:
    """Converte ErroLexicoKobra em KobraError com código correto."""
    msg = str(getattr(exc, "mensagem", exc))
    linha = int(getattr(exc, "linha", 1) or 1)
    coluna = int(getattr(exc, "coluna", 1) or 1)

    msg_lower = msg.lower()
    if "não pertence" in msg_lower or "descontinuad" in msg_lower:
        code = "KOBRA-005"
    elif "indentação" in msg_lower or "espaços" in msg_lower:
        code = "KOBRA-004"
    else:
        code = "KOBRA-002"

    return KobraError(code=code, message=msg, line=linha, column=coluna)


def from_syntax_error(exc: Exception) -> KobraError:
    """Converte ErroSintaticoKobra em KobraError com código correto."""
    msg = str(getattr(exc, "mensagem", exc))
    linha = int(getattr(exc, "linha", 1) or 1)
    coluna = int(getattr(exc, "coluna", 1) or 1)

    msg_lower = msg.lower()
    if "':'" in msg_lower or "dois-pontos" in msg_lower:
        code = "KOBRA-003"
    else:
        code = "KOBRA-002"

    return KobraError(code=code, message=msg, line=linha, column=coluna)


def from_runtime_error(exc: BaseException, line: int | None = None) -> KobraError:
    """Converte exceção Python de runtime em KobraError com código correto."""
    msg = str(exc).strip() or "erro de execução"

    if isinstance(exc, ZeroDivisionError):
        return KobraError("KOBRA-101", line=line)
    if isinstance(exc, TypeError):
        return KobraError("KOBRA-102", message=msg, line=line)
    if isinstance(exc, (ValueError, OverflowError)):
        return KobraError("KOBRA-103", message=msg, line=line)
    if isinstance(exc, NameError):
        nome = str(exc).replace("name ", "").replace(" is not defined", "").strip("'\" ")
        return KobraError("KOBRA-001", message=f"Variável '{nome}' não encontrada", line=line)

    return KobraError("KOBRA-002", message=msg, line=line)
