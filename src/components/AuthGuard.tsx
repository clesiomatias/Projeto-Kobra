"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

interface AuthGuardProps {
  children: React.ReactNode;
  requiredRole?: "aluno" | "professor" | "admin";
}

export default function AuthGuard({ children, requiredRole }: AuthGuardProps) {
  const { user, loading, sessionError, refreshUser } = useAuth();
  const router = useRouter();
  const hasRequiredRole = user?.role === requiredRole
    || (requiredRole === "professor" && user?.role === "admin");

  useEffect(() => {
    if (!loading && !sessionError && !user) {
      router.replace("/login");
    } else if (!loading && !sessionError && user && requiredRole && !hasRequiredRole) {
      router.replace("/dashboard");
    }
  }, [user, loading, sessionError, requiredRole, hasRequiredRole, router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#051424]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-2 border-[#c2cf47] border-t-transparent rounded-full animate-spin"></div>
          <span className="text-xs font-semibold text-[#c3c6cf] uppercase tracking-widest font-[JetBrains_Mono]">
            Carregando...
          </span>
        </div>
      </div>
    );
  }

  if (sessionError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#051424] px-6 text-[#d4e4fa]">
        <p role="alert" className="text-center text-sm text-[#ffb4ab]">{sessionError}</p>
        <button
          type="button"
          onClick={() => void refreshUser()}
          className="rounded-lg bg-[#c2cf47] px-5 py-3 text-sm font-bold text-[#0F172A]"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  if (!user) return null;
  if (requiredRole && !hasRequiredRole) return null;

  return <>{children}</>;
}
