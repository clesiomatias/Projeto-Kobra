"""Executor oficial da Linguagem Kobra 1.0.

O código Kobra é validado pelo analisador sintático e executado em um processo
filho com tempo, memória, saída e funções internas limitados. A interface de
retorno é compatível com o endpoint ``RunOut`` da plataforma Kobra.

O processo isolado é uma camada de proteção da aplicação. Em produção, ele
deve continuar dentro de um contêiner sem rede, sem privilégios e com limites
de CPU e memória definidos pelo ambiente de hospedagem.
"""

from __future__ import annotations

import argparse
import builtins
import io
import json
import math
import os
from pathlib import Path
import subprocess
import sys
import time
import traceback
from contextlib import redirect_stderr, redirect_stdout
from typing import Iterable, TypedDict

from analisador_sintatico import AnalisadorSintatico


class ResultadoExecucao(TypedDict):
    """Formato consumido pelo backend da plataforma."""

    output: str
    error: str | None
    success: bool
    elapsed_ms: int


class _SaidaLimitada(io.TextIOBase):
    """Captura texto sem permitir crescimento ilimitado em memória."""

    def __init__(self, limite: int) -> None:
        super().__init__()
        self._limite = limite
        self._partes: list[str] = []
        self._tamanho = 0
        self._truncada = False

    @property
    def encoding(self) -> str:
        return "utf-8"

    def writable(self) -> bool:
        return True

    def write(self, texto: str) -> int:
        if not isinstance(texto, str):
            texto = str(texto)

        tamanho_original = len(texto)
        restante = self._limite - self._tamanho

        if restante > 0:
            trecho = texto[:restante]
            self._partes.append(trecho)
            self._tamanho += len(trecho)

        if tamanho_original > max(restante, 0):
            self._truncada = True

        return tamanho_original

    def flush(self) -> None:
        return None

    def obter_valor(self) -> str:
        valor = "".join(self._partes)
        if not self._truncada:
            return valor

        marcador = "\n[saída truncada pelo limite da plataforma]\n"
        if len(marcador) >= self._limite:
            return marcador[: self._limite]
        return valor[: self._limite - len(marcador)] + marcador


_NOMES_INTERNOS_PERMITIDOS = (
    "abs",
    "all",
    "any",
    "bool",
    "dict",
    "divmod",
    "enumerate",
    "filter",
    "float",
    "format",
    "int",
    "len",
    "list",
    "map",
    "max",
    "min",
    "pow",
    "print",
    "range",
    "reversed",
    "round",
    "set",
    "sorted",
    "str",
    "sum",
    "tuple",
    "type",
)


def _internos_permitidos(funcao_entrada: object) -> dict[str, object]:
    permitidos = {
        nome: getattr(builtins, nome) for nome in _NOMES_INTERNOS_PERMITIDOS
    }
    permitidos["input"] = funcao_entrada
    return permitidos


def _aplicar_limites_do_processo(
    tempo_limite: float,
    memoria_limite_mb: int,
) -> None:
    """Aplica limites suportados por sistemas Unix no processo filho."""

    try:
        import resource
    except ImportError:
        return

    memoria_bytes = memoria_limite_mb * 1024 * 1024
    cpu_segundos = max(1, math.ceil(tempo_limite))

    limites = (
        (resource.RLIMIT_CORE, 0, 0),
        (resource.RLIMIT_AS, memoria_bytes, memoria_bytes),
        (resource.RLIMIT_CPU, cpu_segundos, cpu_segundos + 1),
    )

    for recurso, limite_suave, limite_rigido in limites:
        try:
            resource.setrlimit(recurso, (limite_suave, limite_rigido))
        except (OSError, ValueError):
            # O limite externo do contêiner continua sendo a proteção principal.
            continue


def _linha_do_erro(erro: BaseException) -> int | None:
    for quadro in reversed(traceback.extract_tb(erro.__traceback__)):
        if quadro.filename == "<kobra>":
            return quadro.lineno
    return None


def _formatar_erro_execucao(erro: BaseException) -> str:
    linha = _linha_do_erro(erro)
    local = f" na linha {linha}" if linha is not None else ""
    mensagem = str(erro).strip() or "erro sem detalhes"
    return f"{erro.__class__.__name__}{local}: {mensagem}"


def _executar_no_processo_filho(payload: dict[str, object]) -> dict[str, object]:
    codigo_python = str(payload.get("python_code", ""))
    entradas_brutas = payload.get("inputs", [])
    if not isinstance(entradas_brutas, list):
        entradas_brutas = []
    entradas = iter(str(valor) for valor in entradas_brutas)
    limite_saida = int(payload.get("max_output_chars", 10_000))
    tempo_limite = float(payload.get("timeout_seconds", 3.0))
    memoria_limite = int(payload.get("max_memory_mb", 128))

    _aplicar_limites_do_processo(tempo_limite, memoria_limite)
    saida = _SaidaLimitada(limite_saida)

    def ler_entrada(mensagem: object = "") -> str:
        if mensagem:
            saida.write(str(mensagem))
        try:
            return next(entradas)
        except StopIteration as exc:
            raise EOFError("entrada não fornecida") from exc

    ambiente: dict[str, object] = {
        "__builtins__": _internos_permitidos(ler_entrada),
        "__name__": "__kobra__",
    }

    try:
        programa = compile(codigo_python, "<kobra>", "exec")
        with redirect_stdout(saida), redirect_stderr(saida):
            exec(programa, ambiente, ambiente)
    except BaseException as erro:
        if isinstance(erro, (KeyboardInterrupt, SystemExit)):
            mensagem = "execução interrompida"
        else:
            mensagem = _formatar_erro_execucao(erro)
        return {
            "output": saida.obter_valor(),
            "error": mensagem,
            "success": False,
        }

    return {
        "output": saida.obter_valor(),
        "error": None,
        "success": True,
    }


def _iniciar_worker() -> int:
    """Protocolo interno usado exclusivamente pelo processo isolado."""

    try:
        payload = json.load(sys.stdin)
        if not isinstance(payload, dict):
            raise ValueError("payload inválido")
        resultado = _executar_no_processo_filho(payload)
    except BaseException as erro:
        resultado = {
            "output": "",
            "error": f"Falha interna do executor: {erro}",
            "success": False,
        }

    sys.stdout.write(json.dumps(resultado, ensure_ascii=False))
    return 0


class InterpretadorKobra:
    """Transpila e executa Kobra sem compartilhar estado entre chamadas."""

    def __init__(
        self,
        *,
        modo_web: bool = True,
        timeout_seconds: float = 3.0,
        max_output_chars: int = 10_000,
        max_memory_mb: int = 128,
        max_code_chars: int = 8_192,
    ) -> None:
        if not 0 < timeout_seconds <= 30:
            raise ValueError("timeout_seconds deve estar entre 0 e 30.")
        if not 256 <= max_output_chars <= 1_000_000:
            raise ValueError("max_output_chars deve estar entre 256 e 1.000.000.")
        if not 32 <= max_memory_mb <= 2_048:
            raise ValueError("max_memory_mb deve estar entre 32 e 2.048.")
        if not 1 <= max_code_chars <= 1_000_000:
            raise ValueError("max_code_chars deve estar entre 1 e 1.000.000.")

        self.modo_web = modo_web
        self.timeout_seconds = float(timeout_seconds)
        self.max_output_chars = max_output_chars
        self.max_memory_mb = max_memory_mb
        self.max_code_chars = max_code_chars

    @staticmethod
    def _resultado_erro(mensagem: str, elapsed_ms: int = 0) -> ResultadoExecucao:
        return {
            "output": "",
            "error": mensagem,
            "success": False,
            "elapsed_ms": elapsed_ms,
        }

    def _validar_codigo(self, codigo_kobra: str) -> None:
        if not isinstance(codigo_kobra, str):
            raise TypeError("O código Kobra deve ser uma string.")
        if not codigo_kobra.strip():
            raise ValueError("O código Kobra não pode estar vazio.")
        if len(codigo_kobra) > self.max_code_chars:
            raise ValueError(
                "O código excede o limite de "
                f"{self.max_code_chars} caracteres da plataforma."
            )

    def transpilar(self, codigo_kobra: str) -> str:
        """Valida Kobra 1.0 e retorna o Python equivalente."""

        self._validar_codigo(codigo_kobra)
        return AnalisadorSintatico.from_code(
            codigo_kobra,
            modo_web=self.modo_web,
        ).transpile()

    @staticmethod
    def _normalizar_entradas(entradas: Iterable[object] | str | None) -> list[str]:
        if entradas is None:
            return []
        if isinstance(entradas, str):
            return entradas.splitlines()
        return [str(valor) for valor in entradas]

    @staticmethod
    def _comando_worker() -> list[str]:
        arquivo = str(Path(__file__).resolve())
        diretorio = str(Path(__file__).resolve().parent)
        bootstrap = (
            "import runpy,sys;"
            "arquivo=sys.argv[2];"
            "sys.path.insert(0,sys.argv[1]);"
            "sys.argv=[arquivo,*sys.argv[3:]];"
            "runpy.run_path(arquivo,run_name='__main__')"
        )
        return [
            sys.executable,
            "-I",
            "-S",
            "-u",
            "-c",
            bootstrap,
            diretorio,
            arquivo,
            "--worker",
        ]

    def executar(
        self,
        codigo_kobra: str,
        entradas: Iterable[object] | str | None = None,
    ) -> ResultadoExecucao:
        """Executa uma chamada independente e devolve resultado estruturado."""

        inicio = time.monotonic()

        try:
            codigo_python = self.transpilar(codigo_kobra)
            valores_entrada = self._normalizar_entradas(entradas)
        except Exception as erro:
            decorrido = int((time.monotonic() - inicio) * 1_000)
            return self._resultado_erro(str(erro), decorrido)

        payload = json.dumps(
            {
                "python_code": codigo_python,
                "inputs": valores_entrada,
                "max_output_chars": self.max_output_chars,
                "timeout_seconds": self.timeout_seconds,
                "max_memory_mb": self.max_memory_mb,
            },
            ensure_ascii=False,
        )

        ambiente = {
            "PYTHONIOENCODING": "utf-8",
            "PYTHONUTF8": "1",
        }

        try:
            processo = subprocess.Popen(
                self._comando_worker(),
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                encoding="utf-8",
                errors="replace",
                env=ambiente,
                cwd=None if os.name == "nt" else "/",
                start_new_session=True,
            )

            try:
                stdout, stderr = processo.communicate(
                    input=payload,
                    timeout=self.timeout_seconds,
                )
            except subprocess.TimeoutExpired:
                processo.kill()
                processo.communicate()
                decorrido = int((time.monotonic() - inicio) * 1_000)
                return self._resultado_erro(
                    "Tempo limite excedido. Verifique possíveis loops infinitos.",
                    decorrido,
                )

            decorrido = int((time.monotonic() - inicio) * 1_000)

            if processo.returncode != 0:
                detalhe = stderr.strip() or "o processo de execução foi encerrado"
                return self._resultado_erro(
                    f"Falha no processo isolado: {detalhe}",
                    decorrido,
                )

            try:
                resposta = json.loads(stdout)
            except json.JSONDecodeError:
                detalhe = stderr.strip() or "resposta inválida do processo isolado"
                return self._resultado_erro(detalhe, decorrido)

            return {
                "output": str(resposta.get("output", "")),
                "error": (
                    None
                    if resposta.get("error") is None
                    else str(resposta.get("error"))
                ),
                "success": bool(resposta.get("success", False)),
                "elapsed_ms": decorrido,
            }
        except OSError as erro:
            decorrido = int((time.monotonic() - inicio) * 1_000)
            return self._resultado_erro(
                f"Não foi possível iniciar o processo isolado: {erro}",
                decorrido,
            )

    def executar_arquivo(
        self,
        caminho_arquivo: str | os.PathLike[str],
        entradas: Iterable[object] | str | None = None,
    ) -> ResultadoExecucao:
        """Executa um arquivo local .kobra; indisponível no perfil web."""

        if self.modo_web:
            return self._resultado_erro(
                "A execução por caminho de arquivo não é permitida no modo web."
            )

        try:
            caminho = Path(caminho_arquivo).expanduser().resolve(strict=True)
            if not caminho.is_file():
                raise ValueError("o caminho informado não é um arquivo")
            if caminho.suffix.lower() != ".kobra":
                raise ValueError("o arquivo deve possuir a extensão .kobra")
            codigo = caminho.read_text(encoding="utf-8")
        except (OSError, UnicodeError, ValueError) as erro:
            return self._resultado_erro(f"Não foi possível ler o arquivo: {erro}")

        return self.executar(codigo, entradas)


def executar(
    codigo_kobra: str,
    entradas: Iterable[object] | str | None = None,
    *,
    timeout_seconds: float = 3.0,
) -> ResultadoExecucao:
    """Atalho público para a execução segura usada pelo backend."""

    return InterpretadorKobra(timeout_seconds=timeout_seconds).executar(
        codigo_kobra,
        entradas,
    )


def _main(argv: list[str] | None = None) -> int:
    argumentos = list(sys.argv[1:] if argv is None else argv)
    if argumentos == ["--worker"]:
        return _iniciar_worker()

    parser = argparse.ArgumentParser(
        description="Executa arquivos da Linguagem Kobra 1.0."
    )
    parser.add_argument("arquivo", nargs="?", help="arquivo .kobra")
    parser.add_argument(
        "--entrada",
        action="append",
        default=[],
        help="valor fornecido a cada chamada de ler()",
    )
    parser.add_argument("--timeout", type=float, default=3.0)
    opcoes = parser.parse_args(argumentos)

    interpretador = InterpretadorKobra(
        modo_web=False,
        timeout_seconds=opcoes.timeout,
    )

    if opcoes.arquivo:
        resultado = interpretador.executar_arquivo(opcoes.arquivo, opcoes.entrada)
    else:
        demonstracao = (
            'imprimir("Olá, mundo!")\n'
            'nome = "Kobra"\n'
            'definir apresentar():\n'
            '    imprimir("Projeto", nome)\n'
            'apresentar()\n'
        )
        resultado = interpretador.executar(demonstracao)

    if resultado["output"]:
        print(resultado["output"], end="")
    if resultado["error"]:
        print(resultado["error"], file=sys.stderr)
    return 0 if resultado["success"] else 1


if __name__ == "__main__":
    raise SystemExit(_main())
