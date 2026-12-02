"""Analisador léxico oficial da Linguagem Kobra 1.0.

O analisador usa o tokenizador da biblioteca padrão do Python para preservar
corretamente strings, comentários, números, operadores, quebras de linha e
indentação. Apenas tokens de nome são traduzidos; conteúdo textual nunca é
alterado.
"""

from __future__ import annotations

import io
import keyword as python_keyword
import token
import tokenize
from typing import Final


class ErroLexicoKobra(SyntaxError):
    """Erro léxico com localização no código-fonte Kobra."""

    def __init__(self, mensagem: str, linha: int = 1, coluna: int = 1) -> None:
        self.mensagem = mensagem
        self.linha = linha
        self.coluna = coluna
        super().__init__(
            f"Erro léxico Kobra na linha {linha}, coluna {coluna}: {mensagem}"
        )


# Sintaxe oficial definida em ESPECIFICACAO_KOBRA_V1.md.
# Funções utilitárias seguras do projeto original são mantidas para
# compatibilidade com os exemplos educacionais existentes.
keyword_mapping: Final[dict[str, str]] = {
    # Definições e controle de fluxo
    "definir": "def",
    "retornar": "return",
    "se": "if",
    "senaose": "elif",
    "senao": "else",
    "para": "for",
    "enquanto": "while",
    "em": "in",
    "nao": "not",
    "e": "and",
    "ou": "or",

    # Entrada e saída
    "imprimir": "print",
    "ler": "input",

    # Tipos e valores
    "inteiro": "int",
    "flutuante": "float",
    "texto": "str",
    "booleano": "bool",
    "lista": "list",
    "dicionario": "dict",
    "conjunto": "set",
    "tupla": "tuple",
    "Verdadeiro": "True",
    "Falso": "False",
    "Nulo": "None",

    # Funções utilitárias seguras
    "intervalo": "range",
    "tamanho": "len",
    "tipo": "type",
    "soma": "sum",
    "maximo": "max",
    "minimo": "min",
    "ordenar": "sorted",
    "reverter": "reversed",
    "enumerar": "enumerate",
    "filtrar": "filter",
    "mapear": "map",
    "qualquer": "any",
    "todos": "all",
    "absoluto": "abs",
    "arredondar": "round",
    "potencia": "pow",
    "dividir": "divmod",
    "formato": "format",
    # Imports — mapeados para serem bloqueados pelo analisador sintático (KOBRA-005)
    "importar": "import",
    "de": "from",
}


# Comandos de versões antigas que a especificação 1.0 retirou.
PALAVRAS_DESCONTINUADAS: Final[frozenset[str]] = frozenset(
    {
        "funcao",
        "entao",
        "faca",
        "ate",
        "fim_se",
        "fim_para",
        "fim_enquanto",
        "escreva",
        "leia",
    }
)


# Equivalentes em inglês não são aceitos no código Kobra. Isso evita a mistura
# de duas sintaxes e mantém a proposta pedagógica da linguagem.
PALAVRAS_PYTHON_RESERVADAS: Final[frozenset[str]] = frozenset(
    python_keyword.kwlist
)


# Nomes dos tokens expostos pela API do analisador.
tokens: Final[tuple[str, ...]] = (
    "KEYWORD",
    "IDENTIFIER",
    "NUMBER",
    "STRING",
    "OPERATOR",
    "PARENTHESIS",
    "BRACKET",
    "BRACE",
    "COMMA",
    "COLON",
    "DOT",
    "COMMENT",
    "INDENT",
    "DEDENT",
    "NEWLINE",
    "NL",
)


def _classificar_operador(valor: str) -> str:
    if valor in {"(", ")"}:
        return "PARENTHESIS"
    if valor in {"[", "]"}:
        return "BRACKET"
    if valor in {"{", "}"}:
        # Chaves continuam válidas em literais de dicionário e conjunto.
        # A validação sintática impede seu uso como delimitador de blocos.
        return "BRACE"
    if valor == ",":
        return "COMMA"
    if valor == ":":
        return "COLON"
    if valor == ".":
        return "DOT"
    return "OPERATOR"


def lexer(code: str) -> list[tuple[str, str, int]]:
    """Converte código Kobra em tokens compatíveis com o analisador sintático.

    A função mantém a API histórica: cada token é uma tupla formada por
    tipo, valor e linha.
    """

    if not isinstance(code, str):
        raise TypeError("O código Kobra deve ser uma string.")

    code = code.replace("\r\n", "\n").replace("\r", "\n")
    if code.startswith("\ufeff"):
        code = code.removeprefix("\ufeff")

    encontrados: list[tuple[str, str, int]] = []

    try:
        stream = tokenize.generate_tokens(io.StringIO(code).readline)

        for info in stream:
            tipo_python = info.type
            valor = info.string
            linha = info.start[0]
            coluna = info.start[1] + 1

            if tipo_python in {tokenize.ENCODING, tokenize.ENDMARKER}:
                continue

            if tipo_python == token.NAME:
                if valor in PALAVRAS_DESCONTINUADAS:
                    raise ErroLexicoKobra(
                        f"o comando '{valor}' não pertence à versão 1.0",
                        linha,
                        coluna,
                    )

                if valor in PALAVRAS_PYTHON_RESERVADAS:
                    raise ErroLexicoKobra(
                        f"use a forma oficial em português no lugar de '{valor}'",
                        linha,
                        coluna,
                    )

                traduzido = keyword_mapping.get(valor)
                if traduzido is not None:
                    encontrados.append(("KEYWORD", traduzido, linha))
                else:
                    encontrados.append(("IDENTIFIER", valor, linha))
                continue

            if tipo_python == token.NUMBER:
                encontrados.append(("NUMBER", valor, linha))
            elif tipo_python == token.STRING:
                encontrados.append(("STRING", valor, linha))
            elif tipo_python == token.OP:
                encontrados.append((_classificar_operador(valor), valor, linha))
            elif tipo_python == tokenize.COMMENT:
                encontrados.append(("COMMENT", valor, linha))
            elif tipo_python == token.INDENT:
                if "\t" in valor:
                    raise ErroLexicoKobra(
                        "a indentação deve utilizar espaços, não tabulações",
                        linha,
                        1,
                    )
                if len(valor) % 4 != 0:
                    raise ErroLexicoKobra(
                        "a indentação deve possuir múltiplos de quatro espaços",
                        linha,
                        len(valor) + 1,
                    )
                encontrados.append(("INDENT", valor, linha))
            elif tipo_python == token.DEDENT:
                encontrados.append(("DEDENT", valor, linha))
            elif tipo_python == token.NEWLINE:
                encontrados.append(("NEWLINE", valor or "\n", linha))
            elif tipo_python == tokenize.NL:
                encontrados.append(("NL", valor or "\n", linha))
            elif tipo_python == tokenize.ERRORTOKEN:
                if valor.isspace():
                    continue
                raise ErroLexicoKobra(
                    f"caractere ou sequência inválida: {valor!r}",
                    linha,
                    coluna,
                )
            else:
                raise ErroLexicoKobra(
                    f"token não reconhecido: {valor!r}",
                    linha,
                    coluna,
                )

    except ErroLexicoKobra:
        raise
    except (tokenize.TokenError, IndentationError) as exc:
        local = getattr(exc, "args", ())
        linha = 1
        coluna = 1

        if len(local) > 1 and isinstance(local[1], tuple):
            linha = int(local[1][0])
            coluna = int(local[1][1]) + 1
        else:
            linha = int(getattr(exc, "lineno", 1) or 1)
            coluna = int(getattr(exc, "offset", 1) or 1)

        mensagem = str(local[0] if local else exc)
        raise ErroLexicoKobra(mensagem, linha, coluna) from exc

    return encontrados
