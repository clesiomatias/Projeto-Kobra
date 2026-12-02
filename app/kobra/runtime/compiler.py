"""Compilador da Linguagem Kobra 1.0.

Responsável por: léxico → sintático → Python válido.
Erros são convertidos para KobraError com código oficial.
"""

from __future__ import annotations

import sys
from pathlib import Path

# Resolve linguagem kobra/ a partir de kobra-backend/app/kobra/runtime/
# __file__ = .../kobra-backend/app/kobra/runtime/compiler.py
# .parent x4 = kobra-backend/, depois entra em linguagem kobra/
_LANG_DIR = str(Path(__file__).resolve().parents[3] / "linguagem kobra")
if _LANG_DIR not in sys.path:
    sys.path.insert(0, _LANG_DIR)

from analisador_lexico import ErroLexicoKobra  # noqa: E402
from analisador_sintatico import AnalisadorSintatico, ErroSintaticoKobra  # noqa: E402
from app.kobra.runtime.errors import KobraError, from_lex_error, from_syntax_error  # noqa: E402


def compile_kobra(code: str, *, web_mode: bool = True) -> str:
    """Converte código Kobra em Python válido.

    Levanta KobraError com código oficial em caso de falha léxica ou sintática.
    """
    try:
        return AnalisadorSintatico.from_code(code, modo_web=web_mode).transpile()
    except ErroLexicoKobra as exc:
        raise from_lex_error(exc) from exc
    except ErroSintaticoKobra as exc:
        raise from_syntax_error(exc) from exc
    except PermissionError as exc:
        # ErroSegurancaKobra herda de PermissionError
        linha = int(getattr(exc, "linha", 1) or 1)
        coluna = int(getattr(exc, "coluna", 1) or 1)
        msg = str(getattr(exc, "mensagem", exc))
        raise KobraError("KOBRA-005", message=msg, line=linha, column=coluna) from exc
