import { beforeEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";

const mocks = vi.hoisted(() => ({
  getSessionToken: vi.fn<() => Promise<string | undefined>>(async () => "token-123"),
  getOrCreatePlaygroundSessionId: vi.fn<() => Promise<string>>(async () => "123e4567-e89b-12d3-a456-426614174000"),
  clearSessionToken: vi.fn(async () => undefined),
}));

vi.mock("@/lib/server-auth", () => ({
  getBackendUrl: vi.fn((path: string) => `https://api.example.com/api/v1${path}`),
  getOrCreatePlaygroundSessionId: mocks.getOrCreatePlaygroundSessionId,
  getSessionToken: mocks.getSessionToken,
  clearSessionToken: mocks.clearSessionToken,
}));

import { DELETE, GET, PATCH, POST, PUT } from "./route";

describe("backend API proxy", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mocks.getSessionToken.mockResolvedValue("token-123");
    mocks.getOrCreatePlaygroundSessionId.mockResolvedValue("123e4567-e89b-12d3-a456-426614174000");
    vi.stubEnv("PLAYGROUND_PROXY_SECRET", "proxy-test-secret");
  });

  it("rejects protected routes without a session", async () => {
    mocks.getSessionToken.mockResolvedValue(undefined);
    const response = await GET(
      new Request("https://kobra.example/api/backend/modules"),
      { params: Promise.resolve({ path: ["modules"] }) },
    );

    expect(response.status).toBe(401);
  });

  it("forwards authenticated module requests", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
      expect(init.headers).toBeInstanceOf(Headers);
      expect((init.headers as Headers).get("Authorization")).toBe("Bearer token-123");
      return Response.json([{ id: 1, title: "Kobra" }]);
    }));

    const response = await GET(
      new Request("https://kobra.example/api/backend/modules"),
      { params: Promise.resolve({ path: ["modules"] }) },
    );

    expect(response.status).toBe(200);
  });

  it("forwards admin user creation with the session token", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
      expect(init.method).toBe("POST");
      expect((init.headers as Headers).get("Authorization")).toBe("Bearer token-123");
      return Response.json({ id: "1", role: "aluno" }, { status: 201 });
    }));

    const response = await POST(
      new Request("https://kobra.example/api/backend/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Aluno", email: "aluno@example.com" }),
      }),
      { params: Promise.resolve({ path: ["admin", "users"] }) },
    );

    expect(response.status).toBe(201);
  });

  it("allows only UUID targets for admin user updates", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
      expect(init.method).toBe("PATCH");
      expect((init.headers as Headers).get("Authorization")).toBe("Bearer token-123");
      return Response.json({ id: "123", is_active: false });
    }));

    const response = await PATCH(
      new Request("https://kobra.example/api/backend/admin/users/123e4567-e89b-12d3-a456-426614174000", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: false }),
      }),
      { params: Promise.resolve({ path: ["admin", "users", "123e4567-e89b-12d3-a456-426614174000"] }) },
    );

    expect(response.status).toBe(200);

    const invalidResponse = await PATCH(
      new Request("https://kobra.example/api/backend/admin/users/not-a-uuid", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: false }),
      }),
      { params: Promise.resolve({ path: ["admin", "users", "not-a-uuid"] }) },
    );
    expect(invalidResponse.status).toBe(404);
  });

  it("allows scoped admin class membership routes", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
      expect((init.headers as Headers).get("Authorization")).toBe("Bearer token-123");
      if (init.method === "GET") return Response.json({ students: [], teachers: [] });
      expect(init.method).toBe("PUT");
      expect(init.body).toBeUndefined();
      return new Response(null, { status: 204 });
    }));

    const membersResponse = await GET(
      new Request("https://kobra.example/api/backend/admin/classes/12/members"),
      { params: Promise.resolve({ path: ["admin", "classes", "12", "members"] }) },
    );
    expect(membersResponse.status).toBe(200);

    const enrollmentResponse = await PUT(
      new Request("https://kobra.example/api/backend/admin/classes/12/students/123e4567-e89b-12d3-a456-426614174000", {
        method: "PUT",
      }),
      { params: Promise.resolve({ path: ["admin", "classes", "12", "students", "123e4567-e89b-12d3-a456-426614174000"] }) },
    );
    expect(enrollmentResponse.status).toBe(204);
  });

  it("forwards admin user deletion with the session token", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
      expect(init.method).toBe("DELETE");
      expect(init.body).toBeUndefined();
      expect((init.headers as Headers).get("Authorization")).toBe("Bearer token-123");
      return Response.json({ message: "Conta excluída permanentemente." });
    }));

    const response = await DELETE(
      new Request("https://kobra.example/api/backend/admin/users/123e4567-e89b-12d3-a456-426614174000", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ path: ["admin", "users", "123e4567-e89b-12d3-a456-426614174000"] }) },
    );

    expect(response.status).toBe(200);
  });

  it("rejects invalid runner payloads", async () => {
    const response = await POST(
      new Request("https://kobra.example/api/backend/runner/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: "imprimir()", language: "python" }),
      }),
      { params: Promise.resolve({ path: ["runner", "run"] }) },
    );

    expect(response.status).toBe(422);
  });

  it("allows visitors to run Kobra through a signed, unauthenticated route", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
      const headers = init.headers as Headers;
      const timestamp = headers.get("X-Playground-Timestamp");
      expect(headers.get("Authorization")).toBeNull();
      expect(headers.get("X-Playground-Session")).toBe("123e4567-e89b-12d3-a456-426614174000");
      expect(headers.get("X-Playground-Signature")).toBe(
        createHmac("sha256", "proxy-test-secret")
          .update(`123e4567-e89b-12d3-a456-426614174000:${timestamp}`)
          .digest("hex"),
      );
      return Response.json({ success: true, output: "Oi" });
    }));

    const response = await POST(
      new Request("https://kobra.example/api/backend/runner/playground", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: 'imprimir("Oi")' }),
      }),
      { params: Promise.resolve({ path: ["runner", "playground"] }) },
    );

    expect(response.status).toBe(200);
  });

  it("still rejects Python payloads from the public runner route", async () => {
    const response = await POST(
      new Request("https://kobra.example/api/backend/runner/playground", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: 'print("Python")', language: "python" }),
      }),
      { params: Promise.resolve({ path: ["runner", "playground"] }) },
    );

    expect(response.status).toBe(422);
  });

  it("does not allow unknown routes", async () => {
    const response = await GET(
      new Request("https://kobra.example/api/backend/users"),
      { params: Promise.resolve({ path: ["users"] }) },
    );

    expect(response.status).toBe(404);
  });
});
