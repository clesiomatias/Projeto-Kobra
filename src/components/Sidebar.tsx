"use client";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

const navItems = [
  { href: "/dashboard", icon: "dashboard", label: "Dashboard" },
  { href: "/dashboard#trilha", icon: "school", label: "Learning Paths" },
  { href: "/ide", icon: "code", label: "Code Editor" },
  { href: "/dashboard#conquistas", icon: "workspace_premium", label: "Achievements" },
  { href: "/professor", icon: "analytics", label: "Teacher Panel" },
  { href: "/admin", icon: "admin_panel_settings", label: "Admin Panel" },
];

interface SidebarProps {
  activeItem?: string;
}

export default function Sidebar({ activeItem }: SidebarProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const router = useRouter();
  const [logoutError, setLogoutError] = useState("");

  async function handleLogout() {
    setLogoutError("");
    try {
      await logout();
      router.replace("/login");
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : "Não foi possível encerrar a sessão.");
    }
  }

  const initials = user?.name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase() ?? "??";

  return (
    <aside className="hidden md:flex flex-col gap-2 p-5 h-screen w-64 fixed left-0 top-0 bg-[#122131] border-r border-[#43474e] z-40">
      <Link href="/" className="flex items-center gap-3 mb-8 hover:opacity-80 transition-opacity">
        <Image src="/kobra-logo-48.png" alt="Projeto Kobra" width={40} height={40} className="rounded-full" />
        <span className="font-bold text-[#c2cf47] text-xl tracking-tight font-[Inter]">Projeto Kobra</span>
      </Link>

      {/* Usuário logado */}
      <div className="flex items-center gap-3 p-3 bg-[#1c2b3c] rounded-xl border border-[#43474e] mb-4">
        <div className="w-10 h-10 rounded-full bg-[#1b3b5f] border-2 border-[#abc8f4] flex items-center justify-center text-[#abc8f4] font-bold text-sm shrink-0">
          {initials}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#d4e4fa] truncate font-[Inter]">{user?.name ?? "—"}</p>
          <p className="text-[10px] text-[#c2cf47] font-[JetBrains_Mono]">
            {user?.role === "admin"
              ? "Administrador"
              : user?.role === "professor"
                ? "Professor"
                : `${user?.xp ?? 0} XP`}
          </p>
        </div>
      </div>

      <nav className="flex flex-col gap-1 flex-1">
        {navItems
          .filter((item) => {
            if (item.label === "Teacher Panel") return user?.role === "professor" || user?.role === "admin";
            if (item.label === "Admin Panel") return user?.role === "admin";
            return true;
          })
          .map((item) => {
            const isActive = activeItem === item.label || (pathname === item.href && item.label === "Dashboard");
            return (
              <Link
                key={item.label}
                href={item.href}
                className={`flex items-center gap-4 px-4 py-3 rounded-full text-xs font-semibold tracking-widest uppercase transition-all scale-95 active:scale-90 font-[JetBrains_Mono] ${
                  isActive ? "bg-[#1b3b5f] text-[#88a6cf]" : "text-[#c3c6cf] hover:bg-[#273647]"
                }`}
              >
                <span className="material-symbols-outlined text-xl" style={isActive ? { fontVariationSettings: "'FILL' 1" } : {}}>
                  {item.icon}
                </span>
                {item.label}
              </Link>
            );
          })}
      </nav>

      {/* Logout */}
      {logoutError && <p role="alert" className="px-3 text-xs text-[#ffb4ab]">{logoutError}</p>}
      <button
        onClick={() => void handleLogout()}
        className="flex items-center gap-4 px-4 py-3 rounded-full text-xs font-semibold tracking-widest uppercase text-[#ffb4ab] hover:bg-[#93000a]/20 transition-all font-[JetBrains_Mono] mt-2"
      >
        <span className="material-symbols-outlined text-xl">logout</span>
        Sair
      </button>
    </aside>
  );
}
