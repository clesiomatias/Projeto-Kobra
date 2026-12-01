import {
  clearSessionToken,
  getBackendError,
  getBackendUrl,
  getSessionToken,
} from "@/lib/server-auth";

export async function GET() {
  const token = await getSessionToken();
  if (!token) {
    return Response.json({ message: "Sessão não encontrada." }, { status: 401 });
  }

  let userUrl: string;
  try {
    userUrl = getBackendUrl("/auth/me");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Configuração da API inválida.";
    return Response.json({ message }, { status: 503 });
  }

  let response: Response;
  try {
    response = await fetch(userUrl, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    return Response.json({ message: "Não foi possível conectar à API." }, { status: 502 });
  }

  if (response.status === 401) {
    await clearSessionToken();
  }
  if (!response.ok) {
    return Response.json(
      { message: await getBackendError(response) },
      { status: response.status },
    );
  }

  try {
    return Response.json(await response.json());
  } catch {
    return Response.json({ message: "A API retornou dados de usuário inválidos." }, { status: 502 });
  }
}
