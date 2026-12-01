import { ApiError, ApiUser, getMe, loginApi, logoutApi } from "@/lib/api";

export type AuthUser = ApiUser;

export async function login(email: string, password: string): Promise<AuthUser> {
  return loginApi(email, password);
}

export function logout(): Promise<void> {
  return logoutApi();
}

export async function restoreSession(): Promise<AuthUser | null> {
  try {
    return await getMe();
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}
