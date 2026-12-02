import { createHmac } from "node:crypto";
import {
  clearSessionToken,
  getBackendUrl,
  getOrCreatePlaygroundSessionId,
  getSessionToken,
} from "@/lib/server-auth";

type BackendRouteContext = {
  params: Promise<{ path: string[] }>;
};

type BackendMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type AllowedRoute = {
  methods: BackendMethod[];
  authenticated: boolean;
  path: string;
};

const MAX_REQUEST_BYTES = 64 * 1024;
const allowedRoutes: Record<string, AllowedRoute> = {
  "modules": { methods: ["GET"], authenticated: true, path: "/modules/" },
  "progress": { methods: ["GET"], authenticated: true, path: "/progress/" },
  "docs/dictionary": { methods: ["GET"], authenticated: false, path: "/docs/dictionary" },
  "teacher/metrics": { methods: ["GET"], authenticated: true, path: "/teacher/metrics" },
  "teacher/classes": { methods: ["GET"], authenticated: true, path: "/teacher/classes" },
  "admin/summary": { methods: ["GET"], authenticated: true, path: "/admin/summary" },
  "admin/users": { methods: ["GET", "POST"], authenticated: true, path: "/admin/users" },
  "admin/schools": { methods: ["GET", "POST"], authenticated: true, path: "/admin/schools" },
  "admin/classes": { methods: ["GET", "POST"], authenticated: true, path: "/admin/classes" },
  "runner/run": { methods: ["POST"], authenticated: true, path: "/runner/run" },
  "runner/playground": { methods: ["POST"], authenticated: false, path: "/runner/playground" },
  "runner/transpile": { methods: ["POST"], authenticated: true, path: "/runner/transpile" },
};

function getAllowedRoute(path: string[]) {
  const requestedPath = path.join("/");
  const staticRoute = Object.prototype.hasOwnProperty.call(allowedRoutes, requestedPath)
    ? allowedRoutes[requestedPath]
    : undefined;
  if (staticRoute) return staticRoute;
  if (/^admin\/users\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestedPath)) {
    return { methods: ["PATCH", "DELETE"], authenticated: true, path: `/${requestedPath}` };
  }
  if (/^admin\/schools\/\d+$/.test(requestedPath) || /^admin\/classes\/\d+$/.test(requestedPath)) {
    return { methods: ["PATCH"], authenticated: true, path: `/${requestedPath}` };
  }
  if (/^admin\/classes\/\d+\/members$/.test(requestedPath)) {
    return { methods: ["GET"], authenticated: true, path: `/${requestedPath}` };
  }
  if (/^admin\/classes\/\d+\/(students|teachers)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestedPath)) {
    return { methods: ["PUT", "DELETE"], authenticated: true, path: `/${requestedPath}` };
  }
  if (/^runner\/submit-challenge\/\d+$/.test(requestedPath)) {
    return { methods: ["POST"], authenticated: true, path: `/${requestedPath}` };
  }
  return null;
}

async function proxyRequest(request: Request, path: string[], method: BackendMethod) {
  const route = getAllowedRoute(path);
  if (!route || !route.methods.includes(method)) {
    return Response.json({ message: "Endpoint não encontrado." }, { status: 404 });
  }

  const token = route.authenticated ? await getSessionToken() : undefined;
  if (route.authenticated && !token) {
    return Response.json({ message: "Sessão não encontrada." }, { status: 401 });
  }

  const headers = new Headers();
  if (route.authenticated && token) headers.set("Authorization", `Bearer ${token}`);
  if (route.path === "/runner/playground") {
    const secret = process.env.PLAYGROUND_PROXY_SECRET;
    if (!secret) {
      return Response.json({ message: "O playground ainda não foi configurado." }, { status: 503 });
    }
    const sessionId = await getOrCreatePlaygroundSessionId();
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signature = createHmac("sha256", secret)
      .update(`${sessionId}:${timestamp}`)
      .digest("hex");
    headers.set("X-Playground-Session", sessionId);
    headers.set("X-Playground-Timestamp", timestamp);
    headers.set("X-Playground-Signature", signature);
  }

  let body: string | undefined;
  if (method === "POST" || method === "PUT" || method === "PATCH") {
    if (request.body !== null || method !== "PUT") {
      const contentType = request.headers.get("content-type")?.split(";")[0].trim();
      if (contentType !== "application/json") {
        return Response.json({ message: "O endpoint aceita somente JSON." }, { status: 415 });
      }

      body = await request.text();
      if (new TextEncoder().encode(body).byteLength > MAX_REQUEST_BYTES) {
        return Response.json({ message: "A solicitação excede o tamanho permitido." }, { status: 413 });
      }
      if (route.path.startsWith("/runner/") && route.path !== "/runner/transpile") {
        let payload: unknown;
        try {
          payload = JSON.parse(body);
        } catch {
          return Response.json({ message: "O corpo da solicitação não contém JSON válido." }, { status: 400 });
        }
        if (
          typeof payload !== "object"
          || payload === null
          || ("language" in payload && payload.language !== "kobra")
        ) {
          return Response.json({ message: "Somente a execução Kobra está habilitada." }, { status: 422 });
        }
      }
      headers.set("Content-Type", "application/json");
    }
  }

  let backendUrl: string;
  try {
    backendUrl = getBackendUrl(route.path);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Configuração da API inválida.";
    return Response.json({ message }, { status: 503 });
  }

  let response: Response;
  try {
    response = await fetch(backendUrl, {
      method,
      headers,
      body,
      cache: "no-store",
    });
  } catch {
    return Response.json({ message: "Não foi possível conectar à API." }, { status: 502 });
  }

  if (response.status === 401 && route.authenticated) {
    await clearSessionToken();
  }

  const responseBody = await response.arrayBuffer();
  const responseHeaders = new Headers({
    "Cache-Control": "no-store",
    "Content-Type": response.headers.get("content-type") ?? "application/json",
  });
  const retryAfter = response.headers.get("retry-after");
  if (retryAfter) responseHeaders.set("Retry-After", retryAfter);
  return new Response(response.status === 204 ? null : responseBody, {
    status: response.status,
    headers: responseHeaders,
  });
}

export async function GET(request: Request, context: BackendRouteContext) {
  const { path } = await context.params;
  return proxyRequest(request, path, "GET");
}

export async function POST(request: Request, context: BackendRouteContext) {
  const { path } = await context.params;
  return proxyRequest(request, path, "POST");
}

export async function PATCH(request: Request, context: BackendRouteContext) {
  const { path } = await context.params;
  return proxyRequest(request, path, "PATCH");
}

export async function PUT(request: Request, context: BackendRouteContext) {
  const { path } = await context.params;
  return proxyRequest(request, path, "PUT");
}

export async function DELETE(request: Request, context: BackendRouteContext) {
  const { path } = await context.params;
  return proxyRequest(request, path, "DELETE");
}
