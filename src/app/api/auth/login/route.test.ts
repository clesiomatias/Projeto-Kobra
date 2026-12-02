import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  setSessionToken: vi.fn(async () => undefined),
}));

vi.mock("@/lib/server-auth", () => ({
  getBackendError: vi.fn(async (response: Response) => `Erro HTTP ${response.status}`),
  getBackendUrl: vi.fn((path: string) => `https://api.example.com/api/v1${path}`),
  setSessionToken: mocks.setSessionToken,
}));

import { POST } from "./route";

describe("POST /api/auth/login", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mocks.setSessionToken.mockClear();
  });

  it("rejects an incomplete login form", async () => {
    const request = new Request("https://kobra.example/api/auth/login", {
      method: "POST",
      body: new URLSearchParams({ username: "" }),
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
  });

  it("creates the session after validating the access token and user", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(new Response(
        JSON.stringify({ access_token: "token-123", token_type: "bearer" }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ))
      .mockResolvedValueOnce(new Response(
        JSON.stringify({ id: "1", name: "Aluno", email: "aluno@kobra.test", role: "aluno" }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      )));

    const request = new Request("https://kobra.example/api/auth/login", {
      method: "POST",
      body: new URLSearchParams({ username: "aluno@kobra.test", password: "segredo" }),
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });

    const response = await POST(request);

    expect(response.status).toBe(200);
    expect(mocks.setSessionToken).toHaveBeenCalledWith("token-123");
  });
});
