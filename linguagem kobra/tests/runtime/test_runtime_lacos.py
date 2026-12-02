"""Testes de laços — Runtime Kobra 1.0."""

from conftest import assert_ok


def test_para_intervalo(run):
    code = """
para i em intervalo(3):
    imprimir(i)
"""
    assert_ok(run(code), "0\n1\n2")


def test_para_com_expressao(run):
    code = """
para i em intervalo(3):
    imprimir(i + 1)
"""
    assert_ok(run(code), "1\n2\n3")


def test_enquanto(run):
    code = """
contador = 0
enquanto contador < 3:
    imprimir(contador)
    contador = contador + 1
"""
    assert_ok(run(code), "0\n1\n2")


def test_para_acumulador(run):
    code = """
soma = 0
para i em intervalo(5):
    soma = soma + i
imprimir(soma)
"""
    assert_ok(run(code), "10")


def test_laco_aninhado(run):
    code = """
para i em intervalo(2):
    para j em intervalo(2):
        imprimir(i + j)
"""
    assert_ok(run(code), "0\n1\n1\n2")
