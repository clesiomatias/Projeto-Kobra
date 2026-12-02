"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Sidebar from "@/components/Sidebar";
import BottomNav from "@/components/BottomNav";
import AuthGuard from "@/components/AuthGuard";
import { getTeacherMetrics, TeacherMetrics } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const defaultBottomNavItems = [
  { href: "/dashboard#trilha", icon: "auto_stories", label: "Trilha" },
  { href: "/ide", icon: "terminal", label: "Código" },
  { href: "/dashboard#conquistas", icon: "workspace_premium", label: "Conquistas" },
  { href: "/professor", icon: "analytics", label: "Painel", active: true },
];

function formatLastLogin(value: string | null): string {
  if (!value) return "Sem acesso registrado";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Data indisponível";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

export default function ProfessorPage() {
  const { user } = useAuth();
  const [metrics, setMetrics] = useState<TeacherMetrics | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setMetrics(await getTeacherMetrics());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Não foi possível carregar os dados dos alunos.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getTeacherMetrics()
      .then((result) => {
        if (active) setMetrics(result);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Não foi possível carregar os dados dos alunos.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const students = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("pt-BR");
    return (metrics?.students ?? []).filter((student) =>
      `${student.name} ${student.email}`.toLocaleLowerCase("pt-BR").includes(query),
    );
  }, [metrics, search]);

  return (
    <AuthGuard requiredRole="professor">
      <div className="min-h-screen flex bg-[#051424] text-[#d4e4fa]">
        <Sidebar activeItem="Teacher Panel" />
        <header className="md:hidden flex items-center gap-3 border-b border-[#43474e] px-6 py-4">
          <Image src="/kobra-logo-32.png" alt="Projeto Kobra" width={24} height={24} />
          <span className="font-bold text-[#abc8f4]">Painel do professor</span>
        </header>

        <main className="flex-1 md:ml-64 flex min-h-screen flex-col bg-[#051424] pb-24 md:pb-0">
          <header className="hidden items-center justify-between border-b border-[#43474e] px-8 py-5 md:flex">
            <div>
              <h1 className="text-3xl font-bold text-[#abc8f4]">Painel do professor</h1>
              <p className="mt-1 text-xs uppercase tracking-widest text-[#8d9199]">
                Métricas gerais da plataforma · dados atualizados pela API
              </p>
            </div>
          </header>

          <div className="flex flex-1 flex-col gap-8 p-6 md:p-10">
            <div className="md:hidden">
              <h1 className="text-3xl font-bold">Visão geral</h1>
              <p className="mt-1 text-sm text-[#8d9199]">Métricas gerais da plataforma</p>
            </div>

            {error && (
              <div role="alert" className="flex items-center justify-between gap-4 rounded-lg border border-[#ffb4ab]/40 bg-[#93000a]/20 p-4">
                <p className="text-sm text-[#ffb4ab]">{error}</p>
                <button type="button" onClick={() => void loadMetrics()} className="shrink-0 text-sm font-bold text-[#c2cf47]">
                  Tentar novamente
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {[
                { label: "Alunos cadastrados", value: metrics?.total_students.toLocaleString("pt-BR") ?? "—" },
                { label: "Conclusão média", value: metrics ? `${metrics.avg_completion_pct.toLocaleString("pt-BR")}%` : "—" },
                { label: "XP médio", value: metrics?.avg_xp.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) ?? "—" },
              ].map((item) => (
                <section key={item.label} className="rounded-xl border border-[#334155] bg-[#1E293B] p-5">
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#c3c6cf]">{item.label}</p>
                  <p className="mt-2 text-3xl font-bold">{loading ? "…" : item.value}</p>
                </section>
              ))}
            </div>

            <section className="flex min-h-[360px] flex-col overflow-hidden rounded-xl border border-[#334155] bg-[#1E293B]">
              <div className="flex flex-col gap-4 border-b border-[#334155] bg-[#233143] p-5 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="text-lg font-bold">Estudantes</h2>
                  <p className="text-xs text-[#8d9199]">O backend fornece métricas de todos os alunos da plataforma.</p>
                </div>
                <label className="relative w-full md:w-96">
                  <span className="sr-only">Buscar estudantes</span>
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#c3c6cf]">search</span>
                  <input
                    className="w-full rounded-lg border border-[#334155] bg-[#0F172A] py-2 pl-10 pr-4 text-sm text-[#d4e4fa] placeholder:text-[#8d9199] focus:border-[#c2cf47] focus:outline-none"
                    placeholder="Buscar por nome ou e-mail..."
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </label>
              </div>

              {loading ? (
                <p className="p-6 text-sm text-[#8d9199]">Carregando dados...</p>
              ) : metrics?.students.length ? (
                <div className="overflow-auto">
                  <table className="w-full text-left">
                    <thead className="bg-[#1E293B]">
                      <tr>
                        {["Estudante", "XP", "Desafios concluídos", "Progresso", "Último acesso"].map((heading) => (
                          <th key={heading} className="border-b border-[#334155] p-4 text-xs font-semibold uppercase tracking-widest text-[#c3c6cf]">
                            {heading}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#334155]/50">
                      {students.map((student) => (
                        <tr key={student.user_id} className="hover:bg-[#273647]/30">
                          <td className="p-4">
                            <p className="text-sm font-semibold">{student.name}</p>
                            <p className="text-xs text-[#8d9199]">{student.email}</p>
                          </td>
                          <td className="p-4 text-sm">{student.xp}</td>
                          <td className="p-4 text-sm">{student.completed_challenges}</td>
                          <td className="p-4 text-sm">{student.progress_pct.toLocaleString("pt-BR")}%</td>
                          <td className="p-4 text-sm text-[#c3c6cf]">{formatLastLogin(student.last_login)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {students.length === 0 && (
                    <p className="p-6 text-sm text-[#8d9199]">Nenhum estudante corresponde à busca.</p>
                  )}
                </div>
              ) : !error ? (
                <p className="p-6 text-sm text-[#8d9199]">Ainda não há estudantes cadastrados.</p>
              ) : null}
            </section>
          </div>
        </main>
        <BottomNav
          items={user?.role === "admin"
            ? [...defaultBottomNavItems, { href: "/admin", icon: "admin_panel_settings", label: "Admin" }]
            : defaultBottomNavItems}
        />
      </div>
    </AuthGuard>
  );
}
