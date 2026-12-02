"use client";

import { FormEvent, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ApiError, RunResult, runPlaygroundCode } from "@/lib/api";

const initialCode = 'imprimir("Olá, mundo!")';

export default function PlaygroundPage() {
  const [code, setCode] = useState(initialCode);
  const [result, setResult] = useState<RunResult | null>(null);
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);

  async function handleRun(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRunning(true);
    setError("");
    setResult(null);
    try {
      setResult(await runPlaygroundCode(code));
    } catch (runError) {
      const message = runError instanceof Error ? runError.message : "Não foi possível executar o código.";
      setError(runError instanceof ApiError && runError.status === 429
        ? `${message} Aguarde antes de tentar novamente.`
        : message);
    } finally {
      setRunning(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#051424] px-5 py-8 text-[#d4e4fa] sm:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#334155] pb-5">
          <Link href="/" className="flex items-center gap-3 hover:opacity-80">
            <Image src="/kobra-logo-48.png" alt="Projeto Kobra" width={36} height={36} />
            <span className="text-xl font-bold text-[#abc8f4]">Playground Kobra</span>
          </Link>
          <Link href="/login" className="text-sm font-semibold text-[#c2cf47] hover:underline">Acessar plataforma</Link>
        </header>

        <section className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c2cf47]">Modo visitante</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Experimente a linguagem Kobra</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-[#c3c6cf]">
            Escreva um exemplo e execute sem criar uma conta. O playground aceita somente Kobra e permite
            até 10 execuções por minuto por sessão de navegador. A execução de Python permanece indisponível na web.
          </p>
        </section>

        <form onSubmit={handleRun} className="overflow-hidden rounded-xl border border-[#334155] bg-[#1E293B] shadow-xl">
          <div className="flex items-center justify-between border-b border-[#334155] bg-[#1c2b3c] px-4 py-3">
            <label htmlFor="kobra-code" className="text-sm font-semibold text-[#abc8f4]">Código Kobra</label>
            <span className="font-mono text-xs text-[#8d9199]">{code.length}/8192</span>
          </div>
          <textarea
            id="kobra-code"
            required
            maxLength={8192}
            spellCheck={false}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            className="min-h-[320px] w-full resize-y bg-[#0F172A] p-5 font-mono text-sm leading-6 text-[#d4e4fa] outline-none focus:ring-2 focus:ring-inset focus:ring-[#abc8f4]"
            aria-describedby="playground-help"
          />
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#334155] px-4 py-4">
            <p id="playground-help" className="text-xs text-[#8d9199]">Tempo máximo e limites de recursos aplicados pelo executor.</p>
            <button
              type="submit"
              disabled={running || !code.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#c2cf47] px-5 py-3 text-sm font-bold text-[#0F172A] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-lg">{running ? "hourglass_top" : "play_arrow"}</span>
              {running ? "Executando..." : "Executar código"}
            </button>
          </div>
        </form>

        {error && <p role="alert" className="mt-5 rounded-lg border border-[#ffb4ab]/40 bg-[#93000a]/20 p-4 text-sm text-[#ffb4ab]">{error}</p>}
        {result && (
          <section aria-live="polite" className="mt-5 overflow-hidden rounded-xl border border-[#334155] bg-[#1E293B]">
            <header className="flex items-center justify-between gap-4 border-b border-[#334155] px-4 py-3">
              <h2 className="font-semibold">Resultado</h2>
              <span className={`text-xs font-semibold ${result.success ? "text-[#c2cf47]" : "text-[#ffb4ab]"}`}>
                {result.success ? "Execução concluída" : result.code ?? "Erro de execução"}
                {" · "}{result.elapsed_ms} ms
              </span>
            </header>
            <pre className="min-h-24 whitespace-pre-wrap break-words p-4 font-mono text-sm">{result.output || result.error || result.message || "Sem saída."}</pre>
          </section>
        )}
      </div>
    </main>
  );
}
