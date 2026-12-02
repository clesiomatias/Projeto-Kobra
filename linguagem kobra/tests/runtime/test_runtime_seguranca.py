"""Testes de segurança — plataforma web — Runtime Kobra 1.0.

Valida as restrições definidas em ESPECIFICACAO_KOBRA_V1.md §13.
"""

from conftest import assert_error


def test_bloqueia_import(run):
    assert_error(run("importar os"), "KOBRA-005")


def test_bloqueia_palavra_python_import(run):
    # 'import' em inglês deve ser bloqueado pelo léxico
    assert_error(run("import os"), "KOBRA-002")


def test_bloqueia_eval(run):
    # eval é bloqueado pelo analisador sintático como chamada proibida → KOBRA-005
    assert_error(run('eval("1+1")'), "KOBRA-005")


def test_bloqueia_exec(run):
    # exec é bloqueado pelo analisador sintático como chamada proibida → KOBRA-005
    assert_error(run('exec("x=1")'), "KOBRA-005")


def test_bloqueia_open(run):
    # open é bloqueado pelo analisador sintático como chamada proibida → KOBRA-005
    assert_error(run('open("arquivo.txt")'), "KOBRA-005")


def test_codigo_excede_limite(run):
    # Gera código maior que MAX_CODE_CHARS (8192)
    code = 'imprimir("x")\n' * 700
    result = run(code)
    assert result["success"] is False


def test_loop_infinito_timeout(run):
    code = """
enquanto Verdadeiro:
    imprimir("loop")
"""
    result = run(code)
    assert result["success"] is False
    assert result.get("code") in ("KOBRA-105", "KOBRA-002")
