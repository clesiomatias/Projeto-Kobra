"use client";
import { FormEvent, useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import AuthGuard from "@/components/AuthGuard";
import BottomNav from "@/components/BottomNav";
import Sidebar from "@/components/Sidebar";
import {
  AdminSummary,
  AdminUser,
  AdminUserInput,
  AdminUserUpdate,
  createAdminUser,
  deleteAdminUser,
  getAdminSummary,
  getAdminUsers,
  updateAdminUser,
} from "@/lib/api";

const PAGE_SIZE = 100;
const bottomNavItems = [
  { href: "/admin", icon: "admin_panel_settings", label: "Admin", active: true },
];

type ManagedRole = AdminUser["role"];
type UserFilters = {
  search: string;
  role: ManagedRole | "";
  active: "" | "true" | "false";
};

const emptyCreateForm: AdminUserInput = {
  name: "",
  email: "",
  role: "aluno",
  password: "",
};

function formatDate(value: string | null): string {
  if (!value) return "Nunca";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Indisponível";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(date);
}

export default function AdminPage() {
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState<UserFilters>({ search: "", role: "", active: "" });
  const [createForm, setCreateForm] = useState<AdminUserInput>(emptyCreateForm);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [editForm, setEditForm] = useState<AdminUserUpdate & { is_active: boolean }>({
    name: "",
    email: "",
    role: "aluno",
    is_active: true,
    password: "",
  });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmingDeletion, setConfirmingDeletion] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refreshData = useCallback(async () => {
    setLoading(true);
    setError("");
    const active = filters.active === "" ? undefined : filters.active === "true";
    try {
      const [summaryData, usersData] = await Promise.all([
        getAdminSummary(),
        getAdminUsers({
          search: filters.search.trim() || undefined,
          role: filters.role || undefined,
          is_active: active,
          limit: PAGE_SIZE,
          offset: 0,
        }),
      ]);
      setSummary(summaryData);
      setUsers(usersData.items);
      setTotal(usersData.total);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Não foi possível carregar as contas.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    let active = true;
    const isActive = filters.active === "" ? undefined : filters.active === "true";
    Promise.all([
      getAdminSummary(),
      getAdminUsers({
        search: filters.search.trim() || undefined,
        role: filters.role || undefined,
        is_active: isActive,
        limit: PAGE_SIZE,
        offset: 0,
      }),
    ])
      .then(([summaryData, usersData]) => {
        if (active) {
          setSummary(summaryData);
          setUsers(usersData.items);
          setTotal(usersData.total);
          setError("");
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Não foi possível carregar as contas.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [filters]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await createAdminUser({ ...createForm, name: createForm.name.trim(), email: createForm.email.trim() });
      setCreateForm(emptyCreateForm);
      setNotice("Conta criada. Entregue a senha inicial diretamente ao usuário.");
      await refreshData();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Não foi possível criar a conta.");
    } finally {
      setSaving(false);
    }
  }

  async function handleLoadMore() {
    setLoadingMore(true);
    setError("");
    const active = filters.active === "" ? undefined : filters.active === "true";
    try {
      const nextPage = await getAdminUsers({
        search: filters.search.trim() || undefined,
        role: filters.role || undefined,
        is_active: active,
        limit: PAGE_SIZE,
        offset: users.length,
      });
      setUsers((current) => [...current, ...nextPage.items]);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Não foi possível carregar mais contas.");
    } finally {
      setLoadingMore(false);
    }
  }

  function beginEdit(user: AdminUser) {
    setEditingUser(user);
    setConfirmingDeletion(false);
    setEditForm({
      name: user.name,
      email: user.email,
      role: user.role,
      is_active: user.is_active,
      password: "",
    });
    setError("");
    setNotice("");
  }

  async function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingUser) return;
    setSaving(true);
    setError("");
    setNotice("");
    const update: AdminUserUpdate = {
      name: editForm.name?.trim(),
      email: editForm.email?.trim(),
      role: editForm.role,
      is_active: editForm.is_active,
    };
    if (editForm.password) update.password = editForm.password;
    try {
      await updateAdminUser(editingUser.id, update);
      setEditingUser(null);
      setNotice("Conta atualizada.");
      await refreshData();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Não foi possível atualizar a conta.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteUser() {
    if (!editingUser) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await deleteAdminUser(editingUser.id);
      setConfirmingDeletion(false);
      setEditingUser(null);
      setNotice("Conta e dados vinculados excluídos permanentemente.");
      await refreshData();
    } catch (deleteError) {
      setConfirmingDeletion(false);
      setError(deleteError instanceof Error ? deleteError.message : "Não foi possível excluir a conta.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AuthGuard requiredRole="admin">
      <div className="min-h-screen bg-[#051424] text-[#d4e4fa]">
        <Sidebar activeItem="Admin Panel" />
        <div className="flex min-h-screen flex-col md:ml-64">
          <header className="flex items-center gap-3 border-b border-[#43474e] px-6 py-4 md:hidden">
            <Image src="/kobra-logo-32.png" alt="Projeto Kobra" width={24} height={24} />
            <span className="font-bold text-[#abc8f4]">Administração</span>
          </header>

          <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 p-6 pb-28 md:p-10">
            <header>
              <h1 className="text-3xl font-bold text-[#abc8f4]">Painel administrativo</h1>
              <p className="mt-1 text-sm text-[#8d9199]">Gerencie contas, escolas e turmas.</p>
            </header>

            <Link
              href="/admin/turmas"
              className="flex items-center justify-between gap-4 rounded-xl border border-[#334155] bg-[#1E293B] p-5 transition-colors hover:border-[#abc8f4]/60"
            >
              <span>
                <span className="block font-bold text-[#d4e4fa]">Gestão de escolas e turmas</span>
                <span className="mt-1 block text-sm text-[#8d9199]">Cadastre escolas, organize turmas e vincule alunos e professores.</span>
              </span>
              <span className="material-symbols-outlined text-[#c2cf47]">arrow_forward</span>
            </Link>

            {error && (
              <div role="alert" className="flex items-center justify-between gap-4 rounded-lg border border-[#ffb4ab]/40 bg-[#93000a]/20 p-4">
                <p className="text-sm text-[#ffb4ab]">{error}</p>
                <button type="button" onClick={refreshData} className="shrink-0 text-sm font-bold text-[#c2cf47]">
                  Tentar novamente
                </button>
              </div>
            )}
            {notice && <p role="status" className="rounded-lg border border-[#c2cf47]/40 bg-[#c2cf47]/10 p-4 text-sm text-[#d4e4fa]">{notice}</p>}

            <section aria-label="Resumo de contas" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                { label: "Contas gerenciadas", value: summary?.total_users },
                { label: "Alunos", value: summary?.students },
                { label: "Professores", value: summary?.teachers },
                { label: "Contas desativadas", value: summary?.inactive_users },
              ].map((item) => (
                <article key={item.label} className="rounded-xl border border-[#334155] bg-[#1E293B] p-5">
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#c3c6cf]">{item.label}</p>
                  <p className="mt-2 text-3xl font-bold">{loading ? "…" : item.value ?? 0}</p>
                </article>
              ))}
            </section>

            <section className="rounded-xl border border-[#334155] bg-[#1E293B] p-6">
              <h2 className="text-lg font-bold">Adicionar usuário</h2>
              <p className="mt-1 text-sm text-[#8d9199]">Defina a senha inicial e entregue-a diretamente à pessoa cadastrada.</p>
              <form onSubmit={handleCreate} className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                <label className="flex flex-col gap-1 text-xs font-semibold text-[#c3c6cf]">
                  Nome
                  <input
                    required
                    minLength={2}
                    maxLength={120}
                    value={createForm.name}
                    onChange={(event) => setCreateForm((form) => ({ ...form, name: event.target.value }))}
                    className="rounded-lg border border-[#334155] bg-[#0F172A] px-3 py-2 text-sm text-[#d4e4fa]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-[#c3c6cf]">
                  E-mail
                  <input
                    required
                    type="email"
                    maxLength={255}
                    value={createForm.email}
                    onChange={(event) => setCreateForm((form) => ({ ...form, email: event.target.value }))}
                    className="rounded-lg border border-[#334155] bg-[#0F172A] px-3 py-2 text-sm text-[#d4e4fa]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-[#c3c6cf]">
                  Perfil
                  <select
                    value={createForm.role}
                    onChange={(event) => setCreateForm((form) => ({ ...form, role: event.target.value as ManagedRole }))}
                    className="rounded-lg border border-[#334155] bg-[#0F172A] px-3 py-2 text-sm text-[#d4e4fa]"
                  >
                    <option value="aluno">Aluno</option>
                    <option value="professor">Professor</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-[#c3c6cf]">
                  Senha inicial
                  <input
                    required
                    type="password"
                    minLength={12}
                    maxLength={72}
                    autoComplete="new-password"
                    value={createForm.password}
                    onChange={(event) => setCreateForm((form) => ({ ...form, password: event.target.value }))}
                    className="rounded-lg border border-[#334155] bg-[#0F172A] px-3 py-2 text-sm text-[#d4e4fa]"
                  />
                </label>
                <button
                  type="submit"
                  disabled={saving}
                  className="self-end rounded-lg bg-[#c2cf47] px-5 py-2.5 text-sm font-bold text-[#0F172A] disabled:opacity-50"
                >
                  {saving ? "Salvando..." : "Criar conta"}
                </button>
              </form>
            </section>

            <section className="overflow-hidden rounded-xl border border-[#334155] bg-[#1E293B]">
              <div className="flex flex-col gap-4 border-b border-[#334155] p-5 md:flex-row md:items-end md:justify-between">
                <div>
                  <h2 className="text-lg font-bold">Alunos e professores</h2>
                  <p className="mt-1 text-sm text-[#8d9199]">{total} conta(s) encontradas</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[#c3c6cf]">
                    Buscar
                    <input
                      type="search"
                      value={filters.search}
                      onChange={(event) => {
                        setLoading(true);
                        setFilters((current) => ({ ...current, search: event.target.value }));
                      }}
                      placeholder="Nome ou e-mail"
                      className="rounded-lg border border-[#334155] bg-[#0F172A] px-3 py-2 text-sm text-[#d4e4fa]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[#c3c6cf]">
                    Perfil
                    <select
                      value={filters.role}
                      onChange={(event) => {
                        setLoading(true);
                        setFilters((current) => ({ ...current, role: event.target.value as UserFilters["role"] }));
                      }}
                      className="rounded-lg border border-[#334155] bg-[#0F172A] px-3 py-2 text-sm text-[#d4e4fa]"
                    >
                      <option value="">Todos</option>
                      <option value="aluno">Alunos</option>
                      <option value="professor">Professores</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[#c3c6cf]">
                    Situação
                    <select
                      value={filters.active}
                      onChange={(event) => {
                        setLoading(true);
                        setFilters((current) => ({ ...current, active: event.target.value as UserFilters["active"] }));
                      }}
                      className="rounded-lg border border-[#334155] bg-[#0F172A] px-3 py-2 text-sm text-[#d4e4fa]"
                    >
                      <option value="">Todas</option>
                      <option value="true">Ativas</option>
                      <option value="false">Desativadas</option>
                    </select>
                  </label>
                </div>
              </div>

              {loading ? (
                <p className="p-6 text-sm text-[#8d9199]">Carregando contas...</p>
              ) : users.length === 0 ? (
                <p className="p-6 text-sm text-[#8d9199]">Nenhuma conta corresponde aos filtros.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left">
                    <thead>
                      <tr className="border-b border-[#334155] text-xs uppercase tracking-widest text-[#c3c6cf]">
                        <th className="p-4">Usuário</th>
                        <th className="p-4">Perfil</th>
                        <th className="p-4">Situação</th>
                        <th className="p-4">Último acesso</th>
                        <th className="p-4">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#334155]/50">
                      {users.map((user) => (
                        <tr key={user.id} className="hover:bg-[#273647]/30">
                          <td className="p-4">
                            <p className="text-sm font-semibold">{user.name}</p>
                            <p className="text-xs text-[#8d9199]">{user.email}</p>
                          </td>
                          <td className="p-4 text-sm">{user.role === "aluno" ? "Aluno" : "Professor"}</td>
                          <td className="p-4 text-sm">{user.is_active ? "Ativa" : "Desativada"}</td>
                          <td className="p-4 text-sm">{formatDate(user.last_login)}</td>
                          <td className="p-4">
                            <button
                              type="button"
                              onClick={() => beginEdit(user)}
                              className="rounded-lg border border-[#526179] px-3 py-2 text-xs font-semibold text-[#d4e4fa] hover:border-[#c2cf47]"
                            >
                              Editar
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {users.length < total && !loading && (
                <div className="border-t border-[#334155] p-4 text-center">
                  <button
                    type="button"
                    onClick={() => void handleLoadMore()}
                    disabled={loadingMore}
                    className="rounded-lg border border-[#526179] px-4 py-2 text-sm font-semibold text-[#d4e4fa] disabled:opacity-50"
                  >
                    {loadingMore ? "Carregando..." : "Carregar mais"}
                  </button>
                </div>
              )}
            </section>
          </main>
        </div>
        <BottomNav items={bottomNavItems} />
      </div>

      {editingUser && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="edit-user-title" className="w-full max-w-[32rem] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-[#43474e] bg-[#122131] p-6 shadow-xl">
            <h2 id="edit-user-title" className="text-xl font-bold text-[#abc8f4]">Editar conta</h2>
            {error && <p role="alert" className="mt-3 text-sm text-[#ffb4ab]">{error}</p>}
            <form onSubmit={handleUpdate} className="mt-5 flex flex-col gap-4">
              <label className="flex flex-col gap-1 text-xs font-semibold text-[#c3c6cf]">
                Nome
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  value={editForm.name ?? ""}
                  onChange={(event) => setEditForm((form) => ({ ...form, name: event.target.value }))}
                  className="rounded-lg border border-[#334155] bg-[#0F172A] px-3 py-2 text-sm text-[#d4e4fa]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-[#c3c6cf]">
                E-mail
                <input
                  required
                  type="email"
                  maxLength={255}
                  value={editForm.email ?? ""}
                  onChange={(event) => setEditForm((form) => ({ ...form, email: event.target.value }))}
                  className="rounded-lg border border-[#334155] bg-[#0F172A] px-3 py-2 text-sm text-[#d4e4fa]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-[#c3c6cf]">
                Perfil
                <select
                  value={editForm.role}
                  onChange={(event) => setEditForm((form) => ({ ...form, role: event.target.value as ManagedRole }))}
                  className="rounded-lg border border-[#334155] bg-[#0F172A] px-3 py-2 text-sm text-[#d4e4fa]"
                >
                  <option value="aluno">Aluno</option>
                  <option value="professor">Professor</option>
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm text-[#d4e4fa]">
                <input
                  type="checkbox"
                  checked={editForm.is_active}
                  onChange={(event) => setEditForm((form) => ({ ...form, is_active: event.target.checked }))}
                />
                Conta ativa
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-[#c3c6cf]">
                Nova senha (opcional)
                <input
                  type="password"
                  minLength={12}
                  maxLength={72}
                  autoComplete="new-password"
                  value={editForm.password ?? ""}
                  onChange={(event) => setEditForm((form) => ({ ...form, password: event.target.value }))}
                  className="rounded-lg border border-[#334155] bg-[#0F172A] px-3 py-2 text-sm text-[#d4e4fa]"
                />
              </label>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setConfirmingDeletion(true)}
                  className="mr-auto rounded-lg border border-[#ffb4ab]/60 px-4 py-2 text-sm font-semibold text-[#ffb4ab] disabled:opacity-50"
                >
                  Excluir conta
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setConfirmingDeletion(false);
                    setEditingUser(null);
                  }}
                  className="rounded-lg border border-[#526179] px-4 py-2 text-sm font-semibold disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#c2cf47] px-4 py-2 text-sm font-bold text-[#0F172A] disabled:opacity-50"
                >
                  {saving ? "Salvando..." : "Salvar"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {editingUser && confirmingDeletion && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-user-title"
            aria-describedby="delete-user-description"
            className="w-full max-w-[32rem] rounded-2xl border border-[#43474e] bg-[#122131] p-6 shadow-xl"
          >
            <h2 id="delete-user-title" className="text-xl font-bold text-[#ffb4ab]">
              Excluir conta permanentemente?
            </h2>
            <p id="delete-user-description" className="mt-3 text-sm text-[#d4e4fa]">
              A conta de {editingUser.name}, incluindo o progresso e as conquistas, será apagada. Esta ação não pode ser desfeita.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmingDeletion(false)}
                className="rounded-lg border border-[#526179] px-4 py-2 text-sm font-semibold disabled:opacity-50"
              >
                Voltar
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleDeleteUser()}
                className="rounded-lg bg-[#ba1a1a] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                {saving ? "Excluindo..." : "Excluir permanentemente"}
              </button>
            </div>
          </section>
        </div>
      )}
    </AuthGuard>
  );
}
