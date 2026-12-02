"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import AuthGuard from "@/components/AuthGuard";
import BottomNav from "@/components/BottomNav";
import Sidebar from "@/components/Sidebar";
import {
  AdminClassroom,
  AdminSchool,
  AdminUser,
  ClassroomMembers,
  assignTeacher,
  createAdminClass,
  createAdminSchool,
  enrollStudent,
  getAdminClassMembers,
  getAdminClasses,
  getAdminSchools,
  getAdminUsers,
  unassignTeacher,
  unenrollStudent,
  updateAdminClass,
  updateAdminSchool,
} from "@/lib/api";

const bottomNavItems = [
  { href: "/admin", icon: "admin_panel_settings", label: "Admin" },
  { href: "/admin/turmas", icon: "school", label: "Escolas e turmas", active: true },
];

export default function AdminClassesPage() {
  const [schools, setSchools] = useState<AdminSchool[]>([]);
  const [classes, setClasses] = useState<AdminClassroom[]>([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [members, setMembers] = useState<ClassroomMembers | null>(null);
  const [memberRole, setMemberRole] = useState<"aluno" | "professor">("aluno");
  const [memberSearch, setMemberSearch] = useState("");
  const [memberCandidates, setMemberCandidates] = useState<AdminUser[]>([]);
  const [candidateId, setCandidateId] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [className, setClassName] = useState("");
  const [classSchoolId, setClassSchoolId] = useState("");
  const [academicYear, setAcademicYear] = useState(String(new Date().getFullYear()));
  const [classEditName, setClassEditName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedClass = useMemo(
    () => classes.find((classroom) => String(classroom.id) === selectedClassId) ?? null,
    [classes, selectedClassId],
  );
  const currentMembers = members?.classroom.id === selectedClass?.id ? members : null;

  const refreshStructure = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [schoolRows, classRows] = await Promise.all([
        getAdminSchools(true),
        getAdminClasses({ include_inactive: true }),
      ]);
      setSchools(schoolRows);
      setClasses(classRows);
      setClassSchoolId((current) => current || String(schoolRows.find((school) => school.is_active)?.id ?? ""));
      setSelectedClassId((current) => (
        classRows.some((classroom) => String(classroom.id) === current)
          ? current
          : String(classRows.find((classroom) => classroom.is_active)?.id ?? classRows[0]?.id ?? "")
      ));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Não foi possível carregar escolas e turmas.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(refreshStructure);
  }, [refreshStructure]);

  useEffect(() => {
    if (!selectedClassId) return;
    let active = true;
    getAdminClassMembers(Number(selectedClassId))
      .then((result) => {
        if (active) {
          setMembers(result);
          setClassEditName(result.classroom.name);
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Não foi possível carregar os vínculos.");
      });
    return () => { active = false; };
  }, [selectedClassId]);

  useEffect(() => {
    let active = true;
    getAdminUsers({
      role: memberRole,
      is_active: true,
      search: memberSearch.trim() || undefined,
      limit: 50,
    })
      .then((result) => {
        if (active) setMemberCandidates(result.items);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Não foi possível buscar contas.");
      });
    return () => { active = false; };
  }, [memberRole, memberSearch]);

  const assignedIds = useMemo(() => new Set([
    ...(currentMembers?.students ?? []).map((member) => member.id),
    ...(currentMembers?.teachers ?? []).map((member) => member.id),
  ]), [currentMembers]);
  const candidates = memberCandidates.filter((candidate) => !assignedIds.has(candidate.id));

  async function handleCreateSchool(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await createAdminSchool(schoolName.trim());
      setSchoolName("");
      setNotice("Escola cadastrada.");
      await refreshStructure();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Não foi possível cadastrar a escola.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateClass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!classSchoolId) {
      setError("Cadastre ou selecione uma escola ativa.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const classroom = await createAdminClass({
        school_id: Number(classSchoolId),
        name: className.trim(),
        academic_year: Number(academicYear),
      });
      setClassName("");
      setSelectedClassId(String(classroom.id));
      setNotice("Turma cadastrada.");
      await refreshStructure();
      setSelectedClassId(String(classroom.id));
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Não foi possível cadastrar a turma.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSchoolUpdate(school: AdminSchool, changes: { name?: string; is_active?: boolean }) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await updateAdminSchool(school.id, changes);
      setNotice("Escola atualizada.");
      await refreshStructure();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Não foi possível atualizar a escola.");
    } finally {
      setSaving(false);
    }
  }

  async function handleClassUpdate(changes: { name?: string; is_active?: boolean }) {
    if (!selectedClass) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await updateAdminClass(selectedClass.id, changes);
      setNotice("Turma atualizada.");
      await refreshStructure();
      if (changes.name) setClassEditName(changes.name);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Não foi possível atualizar a turma.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedClass || !candidateId) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      if (memberRole === "aluno") {
        await enrollStudent(selectedClass.id, candidateId);
      } else {
        await assignTeacher(selectedClass.id, candidateId);
      }
      setMembers(await getAdminClassMembers(selectedClass.id));
      setNotice(memberRole === "aluno" ? "Aluno vinculado à turma." : "Professor atribuído à turma.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Não foi possível criar o vínculo.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveMember(userId: string, role: "aluno" | "professor") {
    if (!selectedClass) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      if (role === "aluno") {
        await unenrollStudent(selectedClass.id, userId);
      } else {
        await unassignTeacher(selectedClass.id, userId);
      }
      setMembers(await getAdminClassMembers(selectedClass.id));
      setNotice(role === "aluno" ? "Matrícula removida; o histórico foi preservado." : "Professor removido da turma.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Não foi possível remover o vínculo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AuthGuard requiredRole="admin">
      <div className="min-h-screen flex bg-[#051424] text-[#d4e4fa]">
        <Sidebar activeItem="Admin Panel" />
        <header className="md:hidden flex items-center gap-3 border-b border-[#43474e] px-6 py-4">
          <Image src="/kobra-logo-32.png" alt="Projeto Kobra" width={24} height={24} />
          <span className="font-bold text-[#abc8f4]">Escolas e turmas</span>
        </header>
        <main className="flex-1 md:ml-64 min-h-screen bg-[#051424] px-6 py-8 pb-24 md:px-10">
          <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#334155] pb-6">
            <div>
              <h1 className="text-3xl font-bold text-[#abc8f4]">Escolas e turmas</h1>
              <p className="mt-1 text-sm text-[#8d9199]">Gerencie escolas, turmas e vínculos anuais de estudantes e professores.</p>
            </div>
            <Link href="/admin" className="rounded-lg border border-[#334155] px-4 py-2 text-sm font-semibold text-[#abc8f4] hover:bg-[#1E293B]">
              Voltar ao painel
            </Link>
          </header>

          {error && <p role="alert" className="mb-4 rounded-lg border border-[#ffb4ab]/40 bg-[#93000a]/20 p-4 text-sm text-[#ffb4ab]">{error}</p>}
          {notice && <p role="status" className="mb-4 rounded-lg border border-[#c2cf47]/40 bg-[#c2cf47]/10 p-4 text-sm text-[#d4e4fa]">{notice}</p>}

          <div className="grid gap-6 xl:grid-cols-2">
            <section className="rounded-xl border border-[#334155] bg-[#1E293B] p-5">
              <h2 className="text-lg font-bold">Cadastrar escola</h2>
              <form onSubmit={handleCreateSchool} className="mt-4 flex flex-wrap gap-3">
                <input
                  required
                  minLength={2}
                  maxLength={160}
                  value={schoolName}
                  onChange={(event) => setSchoolName(event.target.value)}
                  aria-label="Nome da escola"
                  placeholder="Nome da escola"
                  className="min-w-0 flex-1 rounded-lg border border-[#334155] bg-[#0F172A] px-3 py-2 text-sm"
                />
                <button disabled={saving} className="rounded-lg bg-[#c2cf47] px-4 py-2 text-sm font-bold text-[#0F172A] disabled:opacity-50">
                  Cadastrar
                </button>
              </form>
              <div className="mt-5 space-y-3">
                {schools.map((school) => (
                  <SchoolEditor key={`${school.id}:${school.name}`} school={school} disabled={saving} onSave={handleSchoolUpdate} />
                ))}
                {!schools.length && <p className="text-sm text-[#8d9199]">Nenhuma escola cadastrada.</p>}
              </div>
            </section>

            <section className="rounded-xl border border-[#334155] bg-[#1E293B] p-5">
              <h2 className="text-lg font-bold">Cadastrar turma</h2>
              <form onSubmit={handleCreateClass} className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="text-xs text-[#c3c6cf]">
                  Escola
                  <select
                    required
                    value={classSchoolId}
                    onChange={(event) => setClassSchoolId(event.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#334155] bg-[#0F172A] px-3 py-2 text-sm"
                  >
                    <option value="">Selecione</option>
                    {schools.filter((school) => school.is_active).map((school) => (
                      <option key={school.id} value={school.id}>{school.name}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-[#c3c6cf]">
                  Ano letivo
                  <input
                    required
                    type="number"
                    min={2000}
                    max={2100}
                    value={academicYear}
                    onChange={(event) => setAcademicYear(event.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#334155] bg-[#0F172A] px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-xs text-[#c3c6cf] sm:col-span-2">
                  Nome da turma
                  <input
                    required
                    maxLength={120}
                    value={className}
                    onChange={(event) => setClassName(event.target.value)}
                    placeholder="Ex.: 6º ano A"
                    className="mt-1 w-full rounded-lg border border-[#334155] bg-[#0F172A] px-3 py-2 text-sm"
                  />
                </label>
                <button disabled={saving || !schools.some((school) => school.is_active)} className="rounded-lg bg-[#c2cf47] px-4 py-2 text-sm font-bold text-[#0F172A] disabled:opacity-50 sm:col-span-2">
                  Cadastrar turma
                </button>
              </form>
              <p className="mt-3 text-xs text-[#8d9199]">Matrículas ficam vinculadas ao ano letivo da turma.</p>
            </section>
          </div>

          <section className="mt-6 rounded-xl border border-[#334155] bg-[#1E293B] p-5">
            <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <label className="text-xs text-[#c3c6cf]">
                Turma selecionada
                <select
                  value={selectedClassId}
                  onChange={(event) => {
                    setMembers(null);
                    setSelectedClassId(event.target.value);
                  }}
                  className="mt-1 w-full rounded-lg border border-[#334155] bg-[#0F172A] px-3 py-2 text-sm"
                >
                  <option value="">Selecione uma turma</option>
                  {classes.map((classroom) => (
                    <option key={classroom.id} value={classroom.id}>
                      {classroom.school_name} · {classroom.name} · {classroom.academic_year}{classroom.is_active ? "" : " (inativa)"}
                    </option>
                  ))}
                </select>
              </label>
              {selectedClass && (
                <div className="flex flex-wrap items-end gap-3">
                  <label className="min-w-[220px] flex-1 text-xs text-[#c3c6cf]">
                    Nome
                    <input
                      value={classEditName}
                      maxLength={120}
                      onChange={(event) => setClassEditName(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#334155] bg-[#0F172A] px-3 py-2 text-sm"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={saving || !classEditName.trim() || classEditName.trim() === selectedClass.name}
                    onClick={() => void handleClassUpdate({ name: classEditName.trim() })}
                    className="rounded-lg border border-[#334155] px-4 py-2 text-sm font-semibold disabled:opacity-50"
                  >
                    Salvar nome
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleClassUpdate({ is_active: !selectedClass.is_active })}
                    className="rounded-lg border border-[#334155] px-4 py-2 text-sm font-semibold text-[#abc8f4] disabled:opacity-50"
                  >
                    {selectedClass.is_active ? "Desativar turma" : "Reativar turma"}
                  </button>
                </div>
              )}
            </div>

            {selectedClass && (
              <>
                <div className="mt-6 border-t border-[#334155] pt-5">
                  <h3 className="font-bold">Adicionar vínculo</h3>
                  <form onSubmit={handleAddMember} className="mt-3 grid gap-3 md:grid-cols-[180px_minmax(0,1fr)_minmax(220px,1fr)_auto]">
                    <select
                      value={memberRole}
                      onChange={(event) => {
                        setMemberRole(event.target.value as "aluno" | "professor");
                        setCandidateId("");
                      }}
                      aria-label="Tipo de vínculo"
                      className="rounded-lg border border-[#334155] bg-[#0F172A] px-3 py-2 text-sm"
                    >
                      <option value="aluno">Aluno</option>
                      <option value="professor">Professor</option>
                    </select>
                    <input
                      value={memberSearch}
                      onChange={(event) => {
                        setMemberSearch(event.target.value);
                        setCandidateId("");
                      }}
                      aria-label="Buscar conta"
                      placeholder="Buscar conta ativa por nome ou e-mail"
                      className="rounded-lg border border-[#334155] bg-[#0F172A] px-3 py-2 text-sm"
                    />
                    <select
                      required
                      value={candidateId}
                      onChange={(event) => setCandidateId(event.target.value)}
                      aria-label="Conta para vincular"
                      className="rounded-lg border border-[#334155] bg-[#0F172A] px-3 py-2 text-sm"
                    >
                      <option value="">Selecione uma conta</option>
                      {candidates.map((candidate) => (
                        <option key={candidate.id} value={candidate.id}>{candidate.name} · {candidate.email}</option>
                      ))}
                    </select>
                    <button disabled={saving || !selectedClass.is_active} className="rounded-lg bg-[#c2cf47] px-4 py-2 text-sm font-bold text-[#0F172A] disabled:opacity-50">
                      Adicionar
                    </button>
                  </form>
                </div>

                <div className="mt-6 grid gap-6 lg:grid-cols-2">
                  <MemberList
                    title="Alunos matriculados"
                    members={currentMembers?.students ?? []}
                    disabled={saving}
                    onRemove={(id) => handleRemoveMember(id, "aluno")}
                  />
                  <MemberList
                    title="Professores atribuídos"
                    members={currentMembers?.teachers ?? []}
                    disabled={saving}
                    onRemove={(id) => handleRemoveMember(id, "professor")}
                  />
                </div>
              </>
            )}
            {loading && <p className="mt-4 text-sm text-[#8d9199]">Carregando escolas e turmas...</p>}
          </section>
        </main>
        <BottomNav items={bottomNavItems} />
      </div>
    </AuthGuard>
  );
}

function SchoolEditor({
  school,
  disabled,
  onSave,
}: {
  school: AdminSchool;
  disabled: boolean;
  onSave: (school: AdminSchool, changes: { name?: string; is_active?: boolean }) => Promise<void>;
}) {
  const [name, setName] = useState(school.name);

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#334155] p-3">
      <input
        value={name}
        maxLength={160}
        onChange={(event) => setName(event.target.value)}
        aria-label={`Nome da escola ${school.name}`}
        className="min-w-[180px] flex-1 rounded-lg border border-[#334155] bg-[#0F172A] px-3 py-2 text-sm"
      />
      <button
        type="button"
        disabled={disabled || name.trim().length < 2 || name.trim() === school.name}
        onClick={() => void onSave(school, { name: name.trim() })}
        className="rounded-lg border border-[#334155] px-3 py-2 text-xs font-semibold disabled:opacity-50"
      >
        Salvar nome
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => void onSave(school, { is_active: !school.is_active })}
        className="rounded-lg border border-[#334155] px-3 py-2 text-xs font-semibold text-[#abc8f4] disabled:opacity-50"
      >
        {school.is_active ? "Desativar" : "Reativar"}
      </button>
    </div>
  );
}

function MemberList({
  title,
  members,
  disabled,
  onRemove,
}: {
  title: string;
  members: AdminUser[];
  disabled: boolean;
  onRemove: (id: string) => Promise<void>;
}) {
  return (
    <section>
      <h3 className="mb-3 font-bold">{title} <span className="text-sm font-normal text-[#8d9199]">({members.length})</span></h3>
      <ul className="space-y-2">
        {members.map((member) => (
          <li key={member.id} className="flex items-center justify-between gap-3 rounded-lg border border-[#334155] p-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{member.name}</p>
              <p className="truncate text-xs text-[#8d9199]">{member.email}</p>
            </div>
            <button
              type="button"
              disabled={disabled}
              onClick={() => void onRemove(member.id)}
              className="shrink-0 rounded-lg border border-[#ffb4ab]/30 px-3 py-2 text-xs font-semibold text-[#ffb4ab] disabled:opacity-50"
            >
              Remover
            </button>
          </li>
        ))}
        {!members.length && <li className="text-sm text-[#8d9199]">Nenhum vínculo ativo nesta turma.</li>}
      </ul>
    </section>
  );
}
