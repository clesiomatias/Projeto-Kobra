import { cookies } from "next/headers";

const SESSION_COOKIE_NAME = "kobra_session";

export function getBackendUrl(path: string): string {
  const configuredUrl = process.env.API_URL?.trim();
  if (!configuredUrl) {
    throw new Error("A variável de ambiente API_URL não está configurada.");
  }

  let baseUrl: URL;
  try {
    baseUrl = new URL(configuredUrl);
  } catch {
    throw new Error("A variável de ambiente API_URL não contém uma URL válida.");
  }

  if (baseUrl.username || baseUrl.password || baseUrl.search || baseUrl.hash) {
    throw new Error("A variável de ambiente API_URL não pode conter credenciais, parâmetros ou fragmentos.");
  }
  if (baseUrl.protocol !== "http:" && baseUrl.protocol !== "https:") {
    throw new Error("A variável de ambiente API_URL deve usar HTTP ou HTTPS.");
  }
  if (process.env.NODE_ENV === "production" && baseUrl.protocol !== "https:") {
    throw new Error("A variável de ambiente API_URL deve usar HTTPS em produção.");
  }

  return `${configuredUrl.replace(/\/+$/, "")}${path}`;
}

export async function getSessionToken(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE_NAME)?.value;
}

export async function setSessionToken(token: string): Promise<void> {
  (await cookies()).set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api",
  });
}

export async function clearSessionToken(): Promise<void> {
  (await cookies()).set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api",
    maxAge: 0,
  });
}

export async function getBackendError(response: Response): Promise<string> {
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
