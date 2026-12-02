"""Analisador sintático e transpilador da Linguagem Kobra 1.0."""

from __future__ import annotations

import ast
import token
import tokenize
from typing import Final, Iterable

from analisador_lexico import lexer


class ErroSintaticoKobra(SyntaxError):
    """Erro de sintaxe apresentado com localização no código Kobra."""

    def __init__(
        self,
        mensagem: str,
        linha: int = 1,
        coluna: int = 1,
        texto: str | None = None,
    ) -> None:
        self.mensagem = mensagem
        self.linha = linha
        self.coluna = coluna
        self.texto = texto
        super().__init__(
            f"Erro de sintaxe Kobra na linha {linha}, coluna {coluna}: {mensagem}"
        )


class ErroSegurancaKobra(PermissionError):
    """Recurso não permitido no perfil de execução web."""

    def __init__(self, mensagem: str, linha: int = 1, coluna: int = 1) -> None:
        self.mensagem = mensagem
        self.linha = linha
        self.coluna = coluna
        super().__init__(
            f"Recurso bloqueado na plataforma web na linha {linha}, "
            f"coluna {coluna}: {mensagem}"
        )


_MAPA_TOKEN_PYTHON: Final[dict[str, int]] = {
    "KEYWORD": token.NAME,
    "IDENTIFIER": token.NAME,
    "NUMBER": token.NUMBER,
    "STRING": token.STRING,
    "OPERATOR": token.OP,
    "PARENTHESIS": token.OP,
    "BRACKET": token.OP,
    "BRACE": token.OP,
    "COMMA": token.OP,
    "COLON": token.OP,
    "DOT": token.OP,
    "COMMENT": tokenize.COMMENT,
    "INDENT": token.INDENT,
    "DEDENT": token.DEDENT,
    "NEWLINE": token.NEWLINE,
    "NL": tokenize.NL,
}


_CHAMADAS_BLOQUEADAS_WEB: Final[frozenset[str]] = frozenset(
    {
        "eval",
        "exec",
        "open",
        "compile",
        "__import__",
        "breakpoint",
        "globals",
        "locals",
        "vars",
        "dir",
        "help",
    }
)


_ATRIBUTOS_BLOQUEADOS_WEB: Final[frozenset[str]] = frozenset(
    {
        "system",
        "popen",
        "fork",
        "spawn",
        "socket",
        "connect",
        "run",
        "Popen",
    }
)


class AnalisadorSintatico:
    """Reconstrói Python válido a partir dos tokens oficiais Kobra."""

    def __init__(
        self,
        tokens: Iterable[tuple[str, str, int]],
        *,
        modo_web: bool = False,
    ) -> None:
        self.tokens = list(tokens)
        self.pos = 0
        self.modo_web = modo_web

    @classmethod
    def from_code(
        cls,
        codigo_kobra: str,
        *,
        modo_web: bool = False,
    ) -> "AnalisadorSintatico":
        """Cria o analisador diretamente a partir do código Kobra."""

        return cls(lexer(codigo_kobra), modo_web=modo_web)

    def parse(self) -> ast.Module:
        """Converte os tokens em uma AST Python válida."""

        python_code = self._reconstruir_python()
        arvore = self._criar_ast(python_code)

        if self.modo_web:
            self._validar_modo_web(arvore)

        return arvore

    def transpile(self) -> str:
        """Retorna Python válido equivalente ao código Kobra."""

        python_code = self._reconstruir_python()
        arvore = self._criar_ast(python_code)

        if self.modo_web:
            self._validar_modo_web(arvore)

        return python_code

    def _tokens_to_python(self) -> str:
        """Compatibilidade com a API anterior do Projeto Kobra."""

        return self.transpile()

    def _reconstruir_python(self) -> str:
        pares_python: list[tuple[int, str]] = []

        for indice, item in enumerate(self.tokens):
            if not isinstance(item, (tuple, list)) or len(item) < 2:
                raise ErroSintaticoKobra(
                    f"token inválido na posição {indice}: {item!r}"
                )

            tipo_kobra = str(item[0])
            valor = str(item[1])
            linha = int(item[2]) if len(item) >= 3 else 1

            tipo_python = _MAPA_TOKEN_PYTHON.get(tipo_kobra)
            if tipo_python is None:
                raise ErroSintaticoKobra(
                    f"tipo de token desconhecido: {tipo_kobra!r}",
                    linha,
                    1,
                )

            pares_python.append((tipo_python, valor))

        try:
            codigo = tokenize.untokenize(pares_python)
        except (ValueError, tokenize.TokenError) as exc:
            raise ErroSintaticoKobra(str(exc)) from exc

        return codigo

    @staticmethod
    def _criar_ast(python_code: str) -> ast.Module:
        try:
            return ast.parse(python_code)
        except (SyntaxError, IndentationError) as exc:
            linha = int(getattr(exc, "lineno", 1) or 1)
            coluna = int(getattr(exc, "offset", 1) or 1)
            mensagem = getattr(exc, "msg", str(exc))
            texto = getattr(exc, "text", None)
            raise ErroSintaticoKobra(
                mensagem,
                linha,
                coluna,
                texto,
            ) from exc

    @staticmethod
    def _validar_modo_web(arvore: ast.AST) -> None:
        """Bloqueia recursos incompatíveis com a plataforma educacional.

        Esta validação é uma defesa adicional e não substitui o isolamento do
        processo de execução por contêiner, limites de recursos e bloqueio de
        rede.
        """

        for no in ast.walk(arvore):
            linha = int(getattr(no, "lineno", 1) or 1)
            coluna = int(getattr(no, "col_offset", 0) or 0) + 1

            if isinstance(no, (ast.Import, ast.ImportFrom)):
                raise ErroSegurancaKobra(
                    "imports não autorizados",
                    linha,
                    coluna,
                )

            if isinstance(no, ast.Name) and no.id.startswith("__"):
                raise ErroSegurancaKobra(
                    f"nome interno não permitido: {no.id}",
                    linha,
                    coluna,
                )

            if isinstance(no, ast.Attribute):
                if no.attr.startswith("__") or no.attr in _ATRIBUTOS_BLOQUEADOS_WEB:
                    raise ErroSegurancaKobra(
                        f"atributo não permitido: {no.attr}",
                        linha,
                        coluna,
                    )

            if isinstance(no, ast.Call):
                nome = AnalisadorSintatico._nome_da_chamada(no.func)
                if nome in _CHAMADAS_BLOQUEADAS_WEB:
                    raise ErroSegurancaKobra(
                        f"chamada não permitida: {nome}()",
                        linha,
                        coluna,
                    )

    @staticmethod
    def _nome_da_chamada(funcao: ast.expr) -> str | None:
        if isinstance(funcao, ast.Name):
            return funcao.id
        if isinstance(funcao, ast.Attribute):
            return funcao.attr
        return None


def transpilar(codigo_kobra: str, *, modo_web: bool = False) -> str:
    """Atalho público para transpilação de código Kobra."""

    return AnalisadorSintatico.from_code(
        codigo_kobra,
        modo_web=modo_web,
    ).transpile()

