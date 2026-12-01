import { getBackendError, getBackendUrl, setSessionToken } from "@/lib/server-auth";

export async function POST(request: Request) {
  let credentials: FormData;
  try {
    credentials = await request.formData();
  } catch {
    return Response.json({ message: "Formato de login inválido." }, { status: 400 });
  }

  const username = credentials.get("username");
  const password = credentials.get("password");
  if (
    typeof username !== "string"
    || typeof password !== "string"
    || !username
    || !password
    || username.length > 255
    || password.length > 1024
  ) {
    return Response.json({ message: "Informe e-mail e senha." }, { status: 400 });
  }

  let loginUrl: string;
  let userUrl: string;
  try {
    loginUrl = getBackendUrl("/auth/login");
    userUrl = getBackendUrl("/auth/me");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Configuração da API inválida.";
    return Response.json({ message }, { status: 503 });
  }

  let tokenResponse: Response;
  try {
    tokenResponse = await fetch(loginUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ username, password }),
      cache: "no-store",
    });
  } catch {
    return Response.json({ message: "Não foi possível conectar à API de autenticação." }, { status: 502 });
  }

  if (!tokenResponse.ok) {
    return Response.json(
      { message: await getBackendError(tokenResponse) },
      { status: tokenResponse.status },
    );
  }

  let token: unknown;
  try {
    token = await tokenResponse.json();
  } catch {
    return Response.json({ message: "A API retornou uma resposta de login inválida." }, { status: 502 });
  }

  if (
    typeof token !== "object"
    || token === null
    || !("access_token" in token)
    || typeof token.access_token !== "string"
    || !token.access_token
    || !("token_type" in token)
    || typeof token.token_type !== "string"
    || token.token_type.toLowerCase() !== "bearer"
  ) {
    return Response.json({ message: "A API retornou uma resposta de login inválida." }, { status: 502 });
  }

  const accessToken = token.access_token;
  let userResponse: Response;
  try {
    userResponse = await fetch(userUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
  } catch {
    return Response.json({ message: "Não foi possível validar a sessão na API." }, { status: 502 });
  }

  if (!userResponse.ok) {
    return Response.json(
      { message: await getBackendError(userResponse) },
      { status: userResponse.status },
    );
  }

  let user: unknown;
  try {
    user = await userResponse.json();
  } catch {
    return Response.json({ message: "A API retornou dados de usuário inválidos." }, { status: 502 });
  }

  await setSessionToken(accessToken);
  return Response.json(user);
}
