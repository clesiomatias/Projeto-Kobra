"use client";
import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const authenticated = await login(email, password);
      router.replace(authenticated.role === "admin" ? "/admin" : "/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível entrar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#051424] px-4">
      <div className="w-full max-w-[400px] flex flex-col gap-6">

        {/* Logo */}
        <Link href="/" className="flex items-center justify-center gap-3 hover:opacity-80 transition-opacity">
          <Image src="/kobra-logo-64.png" alt="Projeto Kobra" width={40} height={40} className="rounded-xl" />
          <span className="text-xl font-bold text-[#abc8f4]">Projeto Kobra</span>
        </Link>

        {/* Card */}
        <div className="bg-[#122131] border border-[#43474e] rounded-2xl p-8 flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h1 className="text-xl font-bold text-[#d4e4fa]">Entrar na plataforma</h1>
            <p className="text-sm text-[#8d9199]">Use suas credenciais para acessar</p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {/* E-mail */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="email" className="text-xs font-semibold text-[#c3c6cf] uppercase tracking-widest font-mono">E-mail</label>
              <div className={`flex items-center gap-3 bg-[#0d1c2d] border rounded-lg px-4 py-3 transition-all ${error ? "border-[#ffb4ab]" : "border-[#43474e] focus-within:border-[#c2cf47]"}`}>
                <span className="material-symbols-outlined text-[#43474e] text-xl shrink-0">mail</span>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setError(""); }}
                  placeholder="seu@email.com"
                  required
                  autoComplete="email"
                  className="flex-1 bg-transparent text-[#d4e4fa] text-sm placeholder:text-[#43474e] outline-none"
                />
              </div>
            </div>

            {/* Senha */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="password" className="text-xs font-semibold text-[#c3c6cf] uppercase tracking-widest font-mono">Senha</label>
              <div className={`flex items-center gap-3 bg-[#0d1c2d] border rounded-lg px-4 py-3 transition-all ${error ? "border-[#ffb4ab]" : "border-[#43474e] focus-within:border-[#c2cf47]"}`}>
                <span className="material-symbols-outlined text-[#43474e] text-xl shrink-0">lock</span>
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(""); }}
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                  className="flex-1 bg-transparent text-[#d4e4fa] text-sm placeholder:text-[#43474e] outline-none"
                />
                <button type="button" tabIndex={-1} onClick={() => setShowPassword(!showPassword)} className="text-[#43474e] hover:text-[#8d9199] transition-colors shrink-0">
                  <span className="material-symbols-outlined text-xl">{showPassword ? "visibility_off" : "visibility"}</span>
                </button>
              </div>
            </div>

            {/* Erro */}
            {error && (
              <div className="flex items-center gap-2 bg-[#93000a]/20 border border-[#ffb4ab]/40 rounded-lg px-4 py-3">
                <span className="material-symbols-outlined text-[#ffb4ab] text-base shrink-0">error</span>
                <span className="text-xs text-[#ffb4ab]">{error}</span>
              </div>
            )}

            {/* Botão */}
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-[#c2cf47] hover:bg-[#dfec60] disabled:opacity-50 text-[#0F172A] font-bold text-sm uppercase tracking-widest py-3.5 rounded-lg transition-all active:scale-[0.98] font-mono"
            >
              {loading ? (
                <><div className="w-4 h-4 border-2 border-[#0F172A]/30 border-t-[#0F172A] rounded-full animate-spin" />Entrando...</>
              ) : (
                <><span className="material-symbols-outlined text-lg">login</span>Entrar</>
              )}
            </button>
          </form>

        </div>

        {/* Voltar */}
        <Link href="/" className="flex items-center justify-center gap-1 text-xs text-[#43474e] hover:text-[#8d9199] transition-colors font-mono uppercase tracking-widest">
          <span className="material-symbols-outlined text-sm">arrow_back</span>
          Voltar ao início
        </Link>

      </div>
    </div>
  );
}
