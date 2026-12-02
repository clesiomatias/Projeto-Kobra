"""Testes de saída — imprimir() — Runtime Kobra 1.0."""

from conftest import assert_ok


def test_imprimir_string(run):
    assert_ok(run('imprimir("Olá Kobra")'), "Olá Kobra")


def test_imprimir_numero(run):
    assert_ok(run("imprimir(42)"), "42")


def test_imprimir_multiplos_argumentos(run):
    assert_ok(run('imprimir("Valor:", 10)'), "Valor: 10")


def test_imprimir_expressao(run):
    assert_ok(run("imprimir(2 + 3)"), "5")


def test_imprimir_vazio(run):
    result = run("imprimir()")
    assert result["success"] is True
    assert result["output"].strip() == ""
