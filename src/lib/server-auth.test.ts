import { beforeEach, describe, expect, it, vi } from "vitest";

const cookieStore = vi.hoisted(() => ({
  cookie: undefined as { value: string } | undefined,
  get: vi.fn(),
  set: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => {
      cookieStore.get(name);
      return cookieStore.cookie;
    },
    set: (name: string, value: string, options: unknown) => {
      cookieStore.set(name, value, options);
      cookieStore.cookie = value ? { value } : undefined;
    },
  })),
}));

import {
  clearSessionToken,
  getBackendUrl,
  getSessionToken,
  setSessionToken,
} from "@/lib/server-auth";

describe("server authentication helpers", () => {
  beforeEach(() => {
    cookieStore.cookie = undefined;
    cookieStore.get.mockClear();
    cookieStore.set.mockClear();
    process.env.API_URL = "https://api.example.com/api/v1";
  });

  it("builds a backend URL without exposing API credentials", () => {
    expect(getBackendUrl("/auth/me")).toBe("https://api.example.com/api/v1/auth/me");
  });

  it("rejects missing and invalid backend URLs", () => {
    delete process.env.API_URL;
    expect(() => getBackendUrl("/modules")).toThrow("API_URL");

    process.env.API_URL = "ftp://api.example.com";
    expect(() => getBackendUrl("/modules")).toThrow("HTTP ou HTTPS");
  });

  it("stores, reads, and clears the HTTP-only session cookie", async () => {
    await setSessionToken("token-123");
    expect(cookieStore.set).toHaveBeenCalledWith(
      "kobra_session",
      "token-123",
      expect.objectContaining({ httpOnly: true, sameSite: "lax", path: "/api" }),
    );
    await expect(getSessionToken()).resolves.toBe("token-123");

    await clearSessionToken();
    await expect(getSessionToken()).resolves.toBeUndefined();
  });
});
