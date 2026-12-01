"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import Sidebar from "@/components/Sidebar";
import BottomNav from "@/components/BottomNav";
import AuthGuard from "@/components/AuthGuard";
import { ApiChallenge, ApiModule, getModules, getProgress, ProgressRecord } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const bottomNavItems = [
  { href: "/dashboard", icon: "dashboard", label: "Dashboard", active: true },
  { href: "/dashboard#trilha", icon: "auto_stories", label: "Trilha" },
  { href: "/ide", icon: "terminal", label: "Código" },
  { href: "/dashboard#conquistas", icon: "workspace_premium", label: "Conquistas" },
];

function getChallenges(module: ApiModule): ApiChallenge[] {
  return module.lessons.flatMap((lesson) => lesson.challenges);
}

function getProgressPercent(module: ApiModule): number {
  const challenges = getChallenges(module);
  if (challenges.length === 0) return 0;
  const completed = challenges.filter((challenge) => challenge.status === "concluido").length;
  return Math.round((completed / challenges.length) * 100);
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [modules, setModules] = useState<ApiModule[]>([]);
  const [progress, setProgress] = useState<ProgressRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [moduleData, progressData] = await Promise.all([getModules(), getProgress()]);
      setModules(moduleData);
      setProgress(progressData);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Não foi possível carregar seus dados.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([getModules(), getProgress()])
      .then(([moduleData, progressData]) => {
        if (active) {
          setModules(moduleData);
          setProgress(progressData);
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Não foi possível carregar seus dados.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const challenges = modules.flatMap((module) =>
    module.lessons.flatMap((lesson) =>
      lesson.challenges.map((challenge) => ({
        ...challenge,
        lessonTitle: lesson.title,
        moduleTitle: module.title,
      })),
    ),
  );
  const currentChallenge = challenges.find((challenge) => challenge.status !== "concluido");
  const recentProgress = [...progress]
    .filter((entry) => entry.completed_at)
    .sort((a, b) => Date.parse(b.completed_at ?? "") - Date.parse(a.completed_at ?? ""))
    .slice(0, 3);
  const challengeTitles = new Map(challenges.map((challenge) => [challenge.id, challenge.title]));

  return (
    <AuthGuard>
      <div className="min-h-screen bg-[#051424] text-[#d4e4fa]">
        <Sidebar activeItem="Dashboard" />
        <div className="md:ml-64 flex min-h-screen flex-col">
          <header className="md:hidden flex items-center justify-between border-b border-[#43474e] bg-[#051424] px-6 py-4">
            <Link href="/" className="flex items-center gap-2">
              <Image src="/kobra-logo-32.png" alt="Kobra" width={24} height={24} />
              <span className="text-base font-bold text-[#abc8f4]">Projeto Kobra</span>
            </Link>
            <span className="text-xs text-[#c2cf47]">{user?.xp ?? 0} XP</span>
          </header>

          <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 p-6 pb-28 md:p-10">
            <div>
              <h1 className="text-4xl font-bold text-[#d4e4fa]">Olá, {user?.name}</h1>
              <p className="mt-1 text-sm text-[#8d9199]">Seu progresso de aprendizagem</p>
            </div>

            {error && (
              <div role="alert" className="flex items-center justify-between gap-4 rounded-lg border border-[#ffb4ab]/40 bg-[#93000a]/20 p-4">
                <p className="text-sm text-[#ffb4ab]">{error}</p>
                <button type="button" onClick={() => void loadData()} className="shrink-0 text-sm font-bold text-[#c2cf47]">
                  Tentar novamente
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <section className="rounded-xl border border-[#43474e] bg-[#122131] p-6 text-center">
                <p className="text-4xl font-black text-[#d4e4fa]">{user?.xp ?? 0}</p>
                <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-[#8d9199]">XP acumulados</p>
              </section>
              <section className="rounded-xl border border-[#43474e] bg-[#122131] p-6 text-center">
                <p className="text-4xl font-black text-[#d4e4fa]">{user?.streak_days ?? 0}</p>
                <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-[#8d9199]">Dias consecutivos</p>
              </section>
            </div>

            <section className="rounded-xl border border-[#43474e] bg-[#1c2b3c] p-6 md:p-8">
              <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#c2cf47]">
                <span className="material-symbols-outlined text-base">play_circle</span>
                {currentChallenge ? "Continuar aprendendo" : "Próximo desafio"}
              </p>
              {loading ? (
                <p className="text-sm text-[#8d9199]">Carregando trilha...</p>
              ) : currentChallenge ? (
                <>
                  <h2 className="text-2xl font-bold">{currentChallenge.title}</h2>
                  <p className="mt-2 text-sm text-[#8d9199]">
                    {currentChallenge.moduleTitle} · {currentChallenge.lessonTitle}
                  </p>
                  <Link
                    href={`/ide?challengeId=${currentChallenge.id}`}
                    className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#c2cf47] px-6 py-3 text-xs font-bold uppercase tracking-widest text-[#2f3300]"
                  >
                    <span className="material-symbols-outlined text-base">code</span>
                    Abrir desafio
                  </Link>
                </>
              ) : !error ? (
                <p className="text-sm text-[#8d9199]">Nenhum desafio está disponível no momento.</p>
              ) : null}
            </section>

            <section id="trilha">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-bold">Trilha de aprendizado</h2>
                <Link href="/dicionario" className="text-xs uppercase tracking-widest text-[#abc8f4] hover:text-[#c2cf47]">
                  Dicionário
                </Link>
              </div>
              {loading ? (
                <p className="text-sm text-[#8d9199]">Carregando módulos...</p>
              ) : modules.length === 0 && !error ? (
                <p className="rounded-xl border border-[#43474e] bg-[#122131] p-6 text-sm text-[#8d9199]">
                  A trilha ainda não possui módulos publicados.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {modules.map((module) => {
                    const moduleChallenges = getChallenges(module);
                    const percentage = getProgressPercent(module);
                    const firstChallenge = moduleChallenges.find((challenge) => challenge.status !== "concluido");
                    return (
                      <article key={module.id} className="rounded-xl border border-[#43474e] bg-[#122131] p-5">
                        <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-[#abc8f4]">
                          Módulo {module.order} · {percentage}% concluído
                        </p>
                        <h3 className="font-bold">{module.title}</h3>
                        <p className="mt-2 text-sm text-[#8d9199]">{module.description}</p>
                        <div className="mt-4 h-1 overflow-hidden rounded-full bg-[#010f1f]">
                          <div className="h-full bg-[#c2cf47]" style={{ width: `${percentage}%` }} />
                        </div>
                        {firstChallenge && (
                          <Link href={`/ide?challengeId=${firstChallenge.id}`} className="mt-4 inline-block text-xs font-bold text-[#c2cf47]">
                            {moduleChallenges.length} desafios · Abrir módulo
                          </Link>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section id="conquistas" className="rounded-xl border border-[#43474e] bg-[#122131] p-6">
                <h2 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-[#8d9199]">
                  <span className="material-symbols-outlined text-base">military_tech</span>
                  Conquistas
                </h2>
                {user?.badges.length ? (
                  <ul className="flex flex-col gap-3">
                    {user.badges.map((badge) => (
                      <li key={badge.id} className="flex items-center gap-3 rounded-lg border border-[#43474e] bg-[#0d1c2d] p-3">
                        <span className="material-symbols-outlined text-[#c2cf47]">{badge.icon_slug}</span>
                        <div>
                          <p className="text-sm font-bold">{badge.name}</p>
                          <p className="text-xs text-[#8d9199]">{badge.description}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-[#8d9199]">Você ainda não desbloqueou conquistas.</p>
                )}
              </section>

              <section className="rounded-xl border border-[#43474e] bg-[#122131] p-6">
                <h2 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-[#8d9199]">
                  <span className="material-symbols-outlined text-base">history</span>
                  Desafios concluídos recentemente
                </h2>
                {recentProgress.length ? (
                  <ul className="divide-y divide-[#43474e]/50">
                    {recentProgress.map((entry) => (
                      <li key={entry.challenge_id} className="flex justify-between gap-4 py-3 text-xs">
                        <span className="text-[#c3c6cf]">
                          {challengeTitles.get(entry.challenge_id) ?? `Desafio ${entry.challenge_id}`}
                        </span>
                        <span className="shrink-0 font-bold text-[#c2cf47]">+{entry.xp_earned} XP</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-[#8d9199]">Seus desafios concluídos aparecerão aqui.</p>
                )}
              </section>
            </div>
          </main>

          <footer className="hidden items-center justify-between border-t border-[#43474e] px-10 py-6 md:flex">
            <span className="text-xs text-[#43474e]">© 2026 Projeto Kobra</span>
            <Link href="/dicionario" className="text-xs text-[#8d9199] hover:text-[#abc8f4]">Documentação</Link>
          </footer>
        </div>
        <BottomNav items={bottomNavItems} />
      </div>
    </AuthGuard>
  );
}
