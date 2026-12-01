"use client";
import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { AuthUser, login as doLogin, logout as doLogout, restoreSession } from "@/lib/auth";

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  sessionError: string | null;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}
//teste

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    restoreSession()
      .then((restored) => { if (active) setUser(restored); })
      .catch((error: unknown) => {
        if (active) {
          setSessionError(error instanceof Error ? error.message : "Não foi possível verificar a sessão.");
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function login(email: string, password: string): Promise<AuthUser> {
    const authenticated = await doLogin(email, password);
    setUser(authenticated);
    setSessionError(null);
    return authenticated;
  }

  async function logout() {
    await doLogout();
    setUser(null);
    setSessionError(null);
  }

  async function refreshUser() {
    setLoading(true);
    setSessionError(null);
    try {
      setUser(await restoreSession());
    } catch (error) {
      setUser(null);
      setSessionError(error instanceof Error ? error.message : "Não foi possível verificar a sessão.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, sessionError, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro de AuthProvider");
  return ctx;
}
