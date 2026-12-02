"""Testes de variáveis e tipos básicos — Runtime Kobra 1.0."""

from conftest import assert_ok, assert_error


def test_variavel_texto(run):
    assert_ok(run('nome = "Ana"\nimprimir(nome)'), "Ana")


def test_variavel_inteiro(run):
    assert_ok(run("x = 10\nimprimir(x)"), "10")


def test_variavel_flutuante(run):
    assert_ok(run("altura = 1.75\nimprimir(altura)"), "1.75")


def test_variavel_booleano_verdadeiro(run):
    assert_ok(run("ativo = Verdadeiro\nimprimir(ativo)"), "True")


def test_variavel_booleano_falso(run):
    assert_ok(run("ativo = Falso\nimprimir(ativo)"), "False")


def test_variavel_nulo(run):
    assert_ok(run("x = Nulo\nimprimir(x)"), "None")


def test_conversao_inteiro(run):
    assert_ok(run('x = inteiro("10")\nimprimir(x)'), "10")


def test_conversao_flutuante(run):
    assert_ok(run('x = flutuante("3.14")\nimprimir(x)'), "3.14")


def test_conversao_texto(run):
    assert_ok(run("x = texto(100)\nimprimir(x)"), "100")


def test_variavel_inexistente_gera_kobra001(run):
    assert_error(run("imprimir(nome_inexistente)"), "KOBRA-001")
