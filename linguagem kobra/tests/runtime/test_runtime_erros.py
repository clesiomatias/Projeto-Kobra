"""Testes de erros — Runtime Kobra 1.0.

Valida que cada situação de erro retorna o código KOBRA correto
conforme ESPECIFICACAO_KOBRA_V1.md §15.
"""

from conftest import assert_error


# --- §15.1 Erros de compilação/análise ---

def test_kobra001_variavel_inexistente(run):
    assert_error(run("imprimir(nome_inexistente)"), "KOBRA-001")


def test_kobra002_sintaxe_invalida(run):
    # Expressão incompleta
    assert_error(run("x = "), "KOBRA-002")


def test_kobra004_indentacao_invalida(run):
    # 2 espaços em vez de 4
    code = "se Verdadeiro:\n  imprimir(1)"
    assert_error(run(code), "KOBRA-004")


def test_kobra005_palavra_proibida_funcao(run):
    assert_error(run("funcao teste():"), "KOBRA-005")


def test_kobra005_palavra_proibida_escreva(run):
    assert_error(run('escreva("oi")'), "KOBRA-005")


def test_kobra005_palavra_proibida_leia(run):
    assert_error(run('x = leia("valor: ")'), "KOBRA-005")


def test_kobra005_palavra_proibida_fim_se(run):
    code = "se Verdadeiro:\n    imprimir(1)\nfim_se"
    assert_error(run(code), "KOBRA-005")


# --- §15.2 Erros de execução ---

def test_kobra101_divisao_por_zero(run):
    assert_error(run("x = 10 / 0"), "KOBRA-101")


def test_kobra102_tipo_incompativel(run):
    assert_error(run('x = "texto" + 1'), "KOBRA-102")


def test_kobra103_conversao_invalida(run):
    assert_error(run('x = inteiro("abc")'), "KOBRA-103")


# --- Código vazio ---

def test_codigo_vazio_retorna_erro(run):
    result = run("   ")
    assert result["success"] is False
