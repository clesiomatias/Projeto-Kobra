"""Testes de funções — Runtime Kobra 1.0."""

from conftest import assert_ok


def test_funcao_simples(run):
    code = """
definir somar(a, b):
    retornar a + b

resultado = somar(5, 3)
imprimir(resultado)
"""
    assert_ok(run(code), "8")


def test_funcao_sem_retorno(run):
    code = """
definir saudar(nome):
    imprimir("Olá,", nome)

saudar("Kobra")
"""
    assert_ok(run(code), "Olá, Kobra")


def test_funcao_com_condicional(run):
    code = """
definir classificar(nota):
    se nota >= 7:
        retornar "Aprovado"
    senao:
        retornar "Reprovado"

imprimir(classificar(8))
imprimir(classificar(5))
"""
    assert_ok(run(code), "Aprovado\nReprovado")


def test_funcao_recursiva(run):
    code = """
definir fatorial(n):
    se n <= 1:
        retornar 1
    retornar n * fatorial(n - 1)

imprimir(fatorial(5))
"""
    assert_ok(run(code), "120")


def test_funcao_media(run):
    code = """
definir calcular_media(nota1, nota2):
    retornar (nota1 + nota2) / 2

media = calcular_media(8.5, 9.0)
imprimir(media)
"""
    assert_ok(run(code), "8.75")
