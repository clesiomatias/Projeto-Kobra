"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import AuthGuard from "@/components/AuthGuard";
import { useAuth } from "@/context/AuthContext";
import {
  ApiChallenge,
  ApiLesson,
  ApiModule,
  getModules,
  RunResult,
  runCode,
  SubmitResult,
  submitChallenge,
} from "@/lib/api";

interface ChallengeSelection {
  challenge: ApiChallenge;
  lesson: ApiLesson;
  module: ApiModule;
}

function findChallenge(modules: ApiModule[], challengeId: number | null): ChallengeSelection | null {
  for (const courseModule of modules) {
    for (const lesson of courseModule.lessons) {
      const challenge = lesson.challenges.find((entry) => entry.id === challengeId);
      if (challenge) return { challenge, lesson, module: courseModule };
    }
  }
  return null;
}

export default function IDEPage() {
  const { refreshUser } = useAuth();
  const [modules, setModules] = useState<ApiModule[]>([]);
  const [challengeId, setChallengeId] = useState<number | null>(null);
  const [code, setCode] = useState("");
  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [submitResult, setSubmitResult] = useState<SubmitResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getModules()
      .then((moduleData) => {
        if (!active) return;
        setModules(moduleData);
        const available = moduleData.flatMap((module) =>
          module.lessons.flatMap((lesson) =>
            lesson.challenges.map((challenge) => ({ module, lesson, challenge })),
          ),
        );
        const requestedId = Number(new URLSearchParams(window.location.search).get("challengeId"));
        const selected = available.find((entry) => entry.challenge.id === requestedId) ?? available[0];
        setChallengeId(selected?.challenge.id ?? null);
        setCode(selected?.challenge.initial_code ?? "");
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Não foi possível carregar os desafios.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const selection = findChallenge(modules, challengeId);
  const challenges = modules.flatMap((module) =>
    module.lessons.flatMap((lesson) =>
      lesson.challenges.map((challenge) => ({
        ...challenge,
        label: `${module.title} · ${lesson.title} · ${challenge.title}`,
      })),
    ),
  );

  function handleChallengeChange(value: string) {
    const nextId = value ? Number(value) : null;
    const nextSelection = findChallenge(modules, nextId);
    setChallengeId(nextId);
    setCode(nextSelection?.challenge.initial_code ?? "");
    setRunResult(null);
    setSubmitResult(null);
    setError("");
  }

  async function handleRun() {
    setWorking(true);
    setError("");
    setSubmitResult(null);
    try {
      setRunResult(await runCode(code));
    } catch (runError) {
      setError(runError instanceof Error ? runError.message : "Não foi possível executar o código.");
    } finally {
      setWorking(false);
    }
  }

  async function handleSubmit() {
    if (!selection) return;
    setWorking(true);
    setError("");
    setRunResult(null);
    try {
      const result = await submitChallenge(selection.challenge.id, code);
      setSubmitResult(result);
      const updatedModules = await getModules();
      setModules(updatedModules);
      await refreshUser();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Não foi possível enviar o desafio.");
    } finally {
      setWorking(false);
    }
  }

  const resultMessage = runResult
    ? runResult.success
      ? runResult.output || "Execução concluída sem saída."
      : `${runResult.code ? `${runResult.code}: ` : ""}${runResult.message ?? runResult.error ?? "Falha na execução."}`
    : null;

  return (
    <AuthGuard>
      <div className="flex min-h-screen flex-col bg-[#051424] text-[#d4e4fa]">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#43474e] px-5 py-3">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#c3c6cf] hover:text-[#c2cf47]">
              <span className="material-symbols-outlined">arrow_back</span>
              Voltar
            </Link>
            <Image src="/kobra-logo-32.png" alt="Projeto Kobra" width={24} height={24} />
            <div>
              <h1 className="font-bold text-[#abc8f4]">Editor Kobra</h1>
              <p className="text-xs text-[#8d9199]">{selection?.lesson.title ?? "Selecione um desafio"}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="sr-only" htmlFor="challenge-select">Desafio</label>
            <select
              id="challenge-select"
              value={challengeId ?? ""}
              onChange={(event) => handleChallengeChange(event.target.value)}
              disabled={loading || challenges.length === 0}
              className="max-w-64 rounded-lg border border-[#43474e] bg-[#122131] px-3 py-2 text-xs text-[#d4e4fa]"
            >
              {challenges.length === 0 && <option value="">Nenhum desafio disponível</option>}
              {challenges.map((challenge) => (
                <option key={challenge.id} value={challenge.id}>{challenge.label}</option>
              ))}
            </select>
            <span className="rounded-full border border-[#43474e] px-3 py-2 text-xs text-[#8d9199]" title="O executor Python do backend ainda não está isolado para uso público">
              Python indisponível
            </span>
            <button
              type="button"
              onClick={() => void handleRun()}
              disabled={working || loading || !code.trim()}
              className="flex items-center gap-2 rounded-lg bg-[#c2cf47] px-4 py-2 text-xs font-bold uppercase tracking-widest text-[#0F172A] disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-base">play_arrow</span>
              {working ? "Executando..." : "Executar"}
            </button>
            <button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={working || loading || !selection || !code.trim()}
              className="rounded-lg border border-[#abc8f4] px-4 py-2 text-xs font-bold uppercase tracking-widest text-[#abc8f4] disabled:opacity-50"
            >
              Enviar desafio
            </button>
          </div>
        </header>

        <main className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[minmax(260px,1fr)_minmax(360px,1.3fr)_minmax(280px,1fr)]">
          <section className="overflow-y-auto border-b border-[#43474e] bg-[#122131] p-5 lg:border-b-0 lg:border-r">
            {selection ? (
              <>
                <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-[#c2cf47]">
                  {selection.module.title} · {selection.lesson.title}
                </p>
                <h2 className="mb-4 text-2xl font-bold">{selection.challenge.title}</h2>
                <p className="mb-6 whitespace-pre-wrap text-sm leading-relaxed text-[#c3c6cf]">
                  {selection.challenge.description}
                </p>
                <div className="rounded-lg border border-[#43474e] bg-[#051424] p-4">
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-widest text-[#c3c6cf]">Conteúdo da lição</h3>
                  <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-[#c3c6cf]">{selection.lesson.theory_markdown}</pre>
                </div>
              </>
            ) : (
              <p className="text-sm text-[#8d9199]">
                {loading ? "Carregando desafios..." : "A API ainda não publicou desafios para esta conta."}
              </p>
            )}
          </section>

          <section className="flex min-h-[360px] flex-col bg-[#1E293B]">
            <div className="border-b border-[#43474e] bg-[#010f1f] px-5 py-3 text-xs font-semibold uppercase tracking-widest text-[#d4e4fa]">
              main.kobra
            </div>
            <label className="sr-only" htmlFor="code-editor">Código Kobra</label>
            <textarea
              id="code-editor"
              value={code}
              onChange={(event) => {
                setCode(event.target.value);
                setRunResult(null);
                setSubmitResult(null);
              }}
              disabled={loading || !selection}
              spellCheck={false}
              className="min-h-[320px] flex-1 resize-none bg-[#1E293B] p-5 font-[JetBrains_Mono] text-sm leading-6 text-[#d4e4fa] outline-none focus:ring-1 focus:ring-inset focus:ring-[#c2cf47] disabled:opacity-60"
              aria-label="Editor de código Kobra"
            />
          </section>

          <section className="flex min-h-[240px] flex-col border-t border-[#43474e] bg-[#010f1f] lg:border-l lg:border-t-0">
            <h2 className="border-b border-[#43474e] px-5 py-3 text-xs font-semibold uppercase tracking-widest">Console</h2>
            <div aria-live="polite" className="flex-1 overflow-y-auto p-5 font-[JetBrains_Mono] text-sm">
              {error && <p role="alert" className="mb-3 text-[#ffb4ab]">{error}</p>}
              {runResult && (
                <>
                  <p className={runResult.success ? "mb-2 text-[#c2cf47]" : "mb-2 text-[#ffb4ab]"}>
                    {runResult.success ? `Execução concluída (${runResult.elapsed_ms} ms)` : "Erro de execução"}
                  </p>
                  <pre className="whitespace-pre-wrap text-[#d4e4fa]">{resultMessage}</pre>
                </>
              )}
              {submitResult && (
                <div className="mt-4 border-t border-[#43474e] pt-4">
                  <p className={submitResult.all_passed ? "text-[#c2cf47]" : "text-[#ffb4ab]"}>
                    {submitResult.message}
                  </p>
                  {submitResult.xp_earned > 0 && <p className="mt-2 text-[#c2cf47]">+{submitResult.xp_earned} XP</p>}
                  <ul className="mt-3 space-y-2 text-xs text-[#c3c6cf]">
                    {submitResult.test_results.map((test, index) => (
                      <li key={index} className={test.passed ? "text-[#c2cf47]" : "text-[#ffb4ab]"}>
                        Teste {index + 1}: {test.passed ? "passou" : "falhou"}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {!runResult && !submitResult && !error && (
                <p className="text-[#8d9199]">A saída e os resultados aparecerão aqui após a execução.</p>
              )}
            </div>
          </section>
        </main>
      </div>
    </AuthGuard>
  );
}
