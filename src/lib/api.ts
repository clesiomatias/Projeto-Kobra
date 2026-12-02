export interface Badge {
  id: number;
  name: string;
  description: string;
  icon_slug: string;
  xp_required: number;
  unlocked_at: string;
}

export interface ApiUser {
  id: string;
  name: string;
  email: string;
  role: "aluno" | "professor" | "admin";
  is_active: boolean;
  xp: number;
  streak_days: number;
  created_at: string;
  badges: Badge[];
}

export interface ApiChallenge {
  id: number;
  title: string;
  description: string;
  initial_code: string | null;
  xp_reward: number;
  status: string;
}

export interface ApiLesson {
  id: number;
  title: string;
  theory_markdown: string;
  kobra_example: string | null;
  order: number;
  challenges: ApiChallenge[];
}

export interface ApiModule {
  id: number;
  title: string;
  description: string;
  order: number;
  is_active: boolean;
  lessons: ApiLesson[];
}

export interface ProgressRecord {
  challenge_id: number;
  status: string;
  attempts: number;
  completed_at: string | null;
  xp_earned: number;
}

export interface RunResult {
  success: boolean;
  output: string;
  elapsed_ms: number;
  error: string | null;
  code: string | null;
  message: string | null;
  line: number | null;
  column: number | null;
}

export interface SubmitResult {
  all_passed: boolean;
  xp_earned: number;
  test_results: { passed: boolean; expected: string; got: string }[];
  message: string;
}

export interface TeacherMetrics {
  total_students: number;
  avg_completion_pct: number;
  avg_xp: number;
  students: {
    user_id: string;
    name: string;
    email: string;
    xp: number;
    streak_days: number;
    completed_challenges: number;
    total_attempts: number;
    last_login: string | null;
    progress_pct: number;
  }[];
}

export interface TeacherClass {
  id: number;
  name: string;
  school_id: number;
  school_name: string;
  academic_year: number;
}

export interface AdminSchool {
  id: number;
  name: string;
  is_active: boolean;
  created_at: string;
}

export interface AdminClassroom extends TeacherClass {
  is_active: boolean;
  created_at: string;
}

export interface ClassroomMembers {
  classroom: AdminClassroom;
  students: AdminUser[];
  teachers: AdminUser[];
}

export interface DictionaryEntry {
  kobra: string;
  python: string;
  category: string;
  description: string;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: "aluno" | "professor";
  is_active: boolean;
  created_at: string;
  last_login: string | null;
}

export interface AdminUserFilters {
  search?: string;
  role?: "aluno" | "professor";
  is_active?: boolean;
  limit?: number;
  offset?: number;
}

export interface AdminUserInput {
  name: string;
  email: string;
  role: "aluno" | "professor";
  password: string;
}

export interface AdminUserUpdate {
  name?: string;
  email?: string;
  role?: "aluno" | "professor";
  is_active?: boolean;
  password?: string;
}

export interface AdminSummary {
  total_users: number;
  students: number;
  teachers: number;
  inactive_users: number;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

async function parseError(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (typeof body === "object" && body !== null) {
      const message = "detail" in body ? body.detail : "message" in body ? body.message : undefined;
      if (typeof message === "string") return message;
    }
  } catch {
    return `Erro HTTP ${response.status}`;
  }
  return `Erro HTTP ${response.status}`;
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (
    !headers.has("Content-Type")
    && init.body
    && !(init.body instanceof FormData)
    && !(init.body instanceof URLSearchParams)
  ) {
    headers.set("Content-Type", "application/json");
  }

  const apiPath = path.startsWith("/auth/") ? `/api${path}` : `/api/backend${path}`;
  const response = await fetch(apiPath, {
    ...init,
    headers,
    cache: "no-store",
    credentials: "same-origin",
  });
  if (!response.ok) throw new ApiError(response.status, await parseError(response));
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export function loginApi(email: string, password: string): Promise<ApiUser> {
  const form = new URLSearchParams();
  form.set("username", email);
  form.set("password", password);

  return apiFetch<ApiUser>("/auth/login", {
    method: "POST",
    body: form,
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });
}

export function getMe(): Promise<ApiUser> {
  return apiFetch<ApiUser>("/auth/me");
}

export function logoutApi(): Promise<void> {
  return apiFetch<void>("/auth/logout", { method: "POST" });
}

export function getModules(): Promise<ApiModule[]> {
  return apiFetch<ApiModule[]>("/modules");
}

export function getProgress(): Promise<ProgressRecord[]> {
  return apiFetch<ProgressRecord[]>("/progress");
}

export function getTeacherClasses(): Promise<TeacherClass[]> {
  return apiFetch<TeacherClass[]>("/teacher/classes");
}

export function getTeacherMetrics(filters: {
  school_id?: number;
  class_id?: number;
  academic_year?: number;
} = {}): Promise<TeacherMetrics> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined) query.set(key, String(value));
  }
  const queryString = query.toString();
  const suffix = queryString ? `?${queryString}` : "";
  return apiFetch<TeacherMetrics>(`/teacher/metrics${suffix}`);
}

export function getAdminSummary(): Promise<AdminSummary> {
  return apiFetch<AdminSummary>("/admin/summary");
}

export function getAdminUsers(
  filters: AdminUserFilters = {},
): Promise<{ items: AdminUser[]; total: number }> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  const queryString = query.toString();
  const suffix = queryString ? `?${queryString}` : "";
  return apiFetch<{ items: AdminUser[]; total: number }>(`/admin/users${suffix}`);
}

export function createAdminUser(input: AdminUserInput): Promise<AdminUser> {
  return apiFetch<AdminUser>("/admin/users", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateAdminUser(id: string, input: AdminUserUpdate): Promise<AdminUser> {
  return apiFetch<AdminUser>(`/admin/users/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteAdminUser(id: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/admin/users/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function getAdminSchools(includeInactive = false): Promise<AdminSchool[]> {
  const suffix = includeInactive ? "?include_inactive=true" : "";
  return apiFetch<AdminSchool[]>(`/admin/schools${suffix}`);
}

export function createAdminSchool(name: string): Promise<AdminSchool> {
  return apiFetch<AdminSchool>("/admin/schools", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
}

export function updateAdminSchool(
  id: number,
  input: { name?: string; is_active?: boolean },
): Promise<AdminSchool> {
  return apiFetch<AdminSchool>(`/admin/schools/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function getAdminClasses(filters: {
  school_id?: number;
  academic_year?: number;
  include_inactive?: boolean;
} = {}): Promise<AdminClassroom[]> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined) query.set(key, String(value));
  }
  const queryString = query.toString();
  const suffix = queryString ? `?${queryString}` : "";
  return apiFetch<AdminClassroom[]>(`/admin/classes${suffix}`);
}

export function createAdminClass(input: {
  school_id: number;
  name: string;
  academic_year: number;
}): Promise<AdminClassroom> {
  return apiFetch<AdminClassroom>("/admin/classes", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateAdminClass(
  id: number,
  input: { name?: string; is_active?: boolean },
): Promise<AdminClassroom> {
  return apiFetch<AdminClassroom>(`/admin/classes/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function getAdminClassMembers(id: number): Promise<ClassroomMembers> {
  return apiFetch<ClassroomMembers>(`/admin/classes/${id}/members`);
}

export function enrollStudent(classId: number, studentId: string): Promise<void> {
  return apiFetch<void>(`/admin/classes/${classId}/students/${encodeURIComponent(studentId)}`, {
    method: "PUT",
  });
}

export function unenrollStudent(classId: number, studentId: string): Promise<void> {
  return apiFetch<void>(`/admin/classes/${classId}/students/${encodeURIComponent(studentId)}`, {
    method: "DELETE",
  });
}

export function assignTeacher(classId: number, teacherId: string): Promise<void> {
  return apiFetch<void>(`/admin/classes/${classId}/teachers/${encodeURIComponent(teacherId)}`, {
    method: "PUT",
  });
}

export function unassignTeacher(classId: number, teacherId: string): Promise<void> {
  return apiFetch<void>(`/admin/classes/${classId}/teachers/${encodeURIComponent(teacherId)}`, {
    method: "DELETE",
  });
}

export function getDictionary(): Promise<{ entries: DictionaryEntry[]; total: number }> {
  return apiFetch<{ entries: DictionaryEntry[]; total: number }>("/docs/dictionary");
}

export function runCode(code: string): Promise<RunResult> {
  return apiFetch<RunResult>("/runner/run", {
    method: "POST",
    body: JSON.stringify({ code, language: "kobra" }),
  });
}

export function runPlaygroundCode(code: string): Promise<RunResult> {
  return apiFetch<RunResult>("/runner/playground", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
}

export function submitChallenge(challengeId: number, code: string): Promise<SubmitResult> {
  return apiFetch<SubmitResult>(`/runner/submit-challenge/${challengeId}`, {
    method: "POST",
    body: JSON.stringify({ code, language: "kobra" }),
  });
}
