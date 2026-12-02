"""Testes de condicionais — Runtime Kobra 1.0."""

from conftest import assert_ok


def test_se_verdadeiro(run):
    code = """
idade = 20
se idade >= 18:
    imprimir("Maior")
"""
    assert_ok(run(code), "Maior")


def test_se_falso_sem_senao(run):
    code = """
idade = 10
se idade >= 18:
    imprimir("Maior")
"""
    result = run(code)
    assert result["success"] is True
    assert result["output"].strip() == ""


def test_se_senao(run):
    code = """
idade = 15
se idade >= 18:
    imprimir("Maior")
senao:
    imprimir("Menor")
"""
    assert_ok(run(code), "Menor")


def test_senaose(run):
    code = """
idade = 16
se idade >= 18:
    imprimir("Adulto")
senaose idade >= 16:
    imprimir("Quase")
senao:
    imprimir("Menor")
"""
    assert_ok(run(code), "Quase")


def test_condicional_com_e(run):
    code = """
x = 5
se x > 0 e x < 10:
    imprimir("Entre")
"""
    assert_ok(run(code), "Entre")


def test_condicional_com_ou(run):
    code = """
x = 15
se x < 0 ou x > 10:
    imprimir("Fora")
"""
    assert_ok(run(code), "Fora")


def test_condicional_com_nao(run):
    code = """
ativo = Falso
se nao ativo:
    imprimir("Inativo")
"""
    assert_ok(run(code), "Inativo")
