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
  role: "aluno" | "professor";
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

export interface DictionaryEntry {
  kobra: string;
  python: string;
  category: string;
  description: string;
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

export function getTeacherMetrics(): Promise<TeacherMetrics> {
  return apiFetch<TeacherMetrics>("/teacher/metrics");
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

export function submitChallenge(challengeId: number, code: string): Promise<SubmitResult> {
  return apiFetch<SubmitResult>(`/runner/submit-challenge/${challengeId}`, {
    method: "POST",
    body: JSON.stringify({ code, language: "kobra" }),
  });
}
