import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSessionToken: vi.fn<() => Promise<string | undefined>>(async () => "token-123"),
  clearSessionToken: vi.fn(async () => undefined),
}));

vi.mock("@/lib/server-auth", () => ({
  getBackendUrl: vi.fn((path: string) => `https://api.example.com/api/v1${path}`),
  getSessionToken: mocks.getSessionToken,
  clearSessionToken: mocks.clearSessionToken,
}));

import { GET, POST } from "./route";

describe("backend API proxy", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mocks.getSessionToken.mockResolvedValue("token-123");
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

  it("does not allow unknown routes", async () => {
    const response = await GET(
      new Request("https://kobra.example/api/backend/users"),
      { params: Promise.resolve({ path: ["users"] }) },
    );

    expect(response.status).toBe(404);
  });
});
