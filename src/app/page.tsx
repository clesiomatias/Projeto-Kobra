"use client";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import Footer from "@/components/Footer";

const publicNavLinks = [
  { label: "Sobre", href: "#sobre" },
  { label: "Dicionário", href: "/dicionario" },
  { label: "Testar Kobra", href: "/playground" },
];

export default function LandingPage() {
  const [activeTab, setActiveTab] = useState<"kobra" | "python">("kobra");
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-[#051424] text-[#d4e4fa]">
      {/* Header */}
      <header className="relative bg-[#051424] border-b border-[#43474e] flex justify-between items-center px-6 py-4 w-full z-50 sticky top-0">
        <Link href="/" className="flex items-center gap-3 hover:opacity-80 transition-opacity">
          <Image src="/kobra-logo-48.png" alt="Projeto Kobra" width={36} height={36} />
          <h1 className="text-2xl font-bold text-[#abc8f4] tracking-tight font-[Inter]">Projeto Kobra</h1>
        </Link>
        <nav className="hidden md:flex gap-10 items-center">
          {publicNavLinks.map((item) => (
            <Link key={item.label} href={item.href} className="text-xs font-semibold text-[#c3c6cf] hover:text-[#c2cf47] transition-colors uppercase tracking-widest font-[JetBrains_Mono]">
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-4">
          <Link href="/login" className="hidden md:flex items-center gap-1 text-xs font-bold text-[#0F172A] bg-[#c2cf47] hover:opacity-90 px-6 py-2 rounded-full transition-all hover:shadow-[0_0_15px_rgba(212,225,87,0.4)] active:scale-95 uppercase tracking-widest font-[JetBrains_Mono]">
            Acessar
            <span className="material-symbols-outlined text-base">arrow_forward</span>
          </Link>
          <button type="button" aria-label="Abrir menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)} className="md:hidden text-[#abc8f4]">
            <span className="material-symbols-outlined">menu</span>
          </button>
        </div>
        {menuOpen && (
          <nav className="absolute left-0 right-0 top-full flex flex-col gap-4 border-b border-[#43474e] bg-[#051424] p-6 md:hidden">
            {publicNavLinks.map((item) => (
              <Link key={item.label} href={item.href} onClick={() => setMenuOpen(false)} className="text-xs font-semibold uppercase tracking-widest text-[#c3c6cf]">
                {item.label}
              </Link>
            ))}
            <Link href="/login" onClick={() => setMenuOpen(false)} className="text-xs font-bold uppercase tracking-widest text-[#c2cf47]">
              Acessar
            </Link>
          </nav>
        )}
      </header>

      <main className="flex-grow w-full max-w-[1440px] mx-auto flex flex-col">
        {/* Hero Section */}
        <section className="w-full px-6 md:px-16 py-16 lg:py-[120px] flex flex-col lg:flex-row items-center gap-16">
          {/* Hero Content */}
          <div className="w-full lg:w-1/2 flex flex-col gap-6 z-10">
            <div className="inline-flex items-center gap-2 bg-[#1b3b5f]/20 border border-[#abc8f4]/30 px-4 py-1 rounded-full w-fit">
              <span className="material-symbols-outlined text-[#abc8f4] text-sm">school</span>
              <span className="text-xs font-semibold text-[#abc8f4] uppercase tracking-widest font-[JetBrains_Mono]">Educação Tecnológica Inclusiva</span>
            </div>
            <h2 className="text-5xl font-bold text-[#d4e4fa] leading-tight font-[Inter]">
              Aprenda programação na sua{" "}
              <span className="gradient-text">língua materna</span>.
            </h2>
            <p className="text-base text-[#c3c6cf] max-w-[540px] leading-relaxed">
              O Projeto Kobra remove a barreira do idioma no ensino de lógica de programação. Uma linguagem com sintaxe em português que prepara os alunos para fazerem a transição fluida para linguagens de mercado como Python.
            </p>
            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-4 mt-2">
              <Link href="/login" className="flex items-center justify-center gap-2 text-xs font-bold text-[#0F172A] bg-[#c2cf47] hover:opacity-90 px-10 py-4 rounded-lg transition-all hover:shadow-[0_0_15px_rgba(212,225,87,0.4)] active:scale-95 uppercase tracking-widest font-[JetBrains_Mono]">
                Comece a Aprender
              </Link>
              <Link href="/playground" className="flex items-center justify-center gap-2 text-xs font-bold text-[#d4e4fa] bg-[#2B5B84] hover:opacity-90 px-8 py-4 rounded-lg transition-all active:scale-95 border border-[#abc8f4]/40 uppercase tracking-widest font-[JetBrains_Mono]">
                <span className="material-symbols-outlined text-base">play_arrow</span>
                Testar Kobra
              </Link>
              <Link href="/dicionario" className="flex items-center justify-center gap-2 text-xs font-semibold text-[#abc8f4] bg-[#2B5B84] hover:opacity-80 px-10 py-4 rounded-lg transition-all active:scale-95 border border-[#334155] uppercase tracking-widest font-[JetBrains_Mono]">
                <span className="material-symbols-outlined text-base">book</span>
                Ler Documentação
              </Link>
            </div>
            <div className="mt-10">
              <p className="text-sm text-[#c3c6cf]">Trilha, editor e referência da linguagem em um só lugar.</p>
            </div>
          </div>

          {/* Interactive Widget */}
          <div className="w-full lg:w-1/2 flex justify-center lg:justify-end">
            <div className="w-full max-w-[600px] bg-[#1E293B] rounded-xl border border-[#334155] shadow-2xl overflow-hidden flex flex-col relative group">
              <div className="absolute -top-20 -right-20 w-40 h-40 bg-[#c2cf47] opacity-20 blur-[60px] rounded-full pointer-events-none z-0"></div>
              <div className="absolute -bottom-20 -left-20 w-40 h-40 bg-[#abc8f4] opacity-20 blur-[60px] rounded-full pointer-events-none z-0"></div>

              {/* Widget Header */}
              <div className="bg-[#1c2b3c] border-b border-[#334155] px-4 py-2 flex justify-between items-center z-10 relative">
                <div className="flex gap-2">
                  <div className="w-3 h-3 rounded-full bg-[#ffb4ab] opacity-80"></div>
                  <div className="w-3 h-3 rounded-full bg-[#c2cf47] opacity-80"></div>
                  <div className="w-3 h-3 rounded-full bg-[#abc8f4] opacity-80"></div>
                </div>
                <div className="flex bg-[#122131] rounded-md p-1 border border-[#334155]">
                  <button
                    onClick={() => setActiveTab("kobra")}
                    className={`px-4 py-1 rounded text-[10px] font-semibold uppercase tracking-widest transition-all font-[JetBrains_Mono] ${activeTab === "kobra" ? "bg-[#1E293B] text-[#d4e4fa] shadow-sm" : "text-[#c3c6cf] hover:text-[#d4e4fa]"}`}
                  >
                    Kobra
                  </button>
                  <button
                    onClick={() => setActiveTab("python")}
                    className={`px-4 py-1 rounded text-[10px] font-semibold uppercase tracking-widest transition-all font-[JetBrains_Mono] ${activeTab === "python" ? "bg-[#1E293B] text-[#d4e4fa] shadow-sm" : "text-[#c3c6cf] hover:text-[#d4e4fa]"}`}
                  >
                    Python
                  </button>
                </div>
              </div>

              {/* Editor Content */}
              <div className="p-6 bg-[#1E293B] font-[JetBrains_Mono] text-sm relative min-h-[280px] z-10">
                <div className="absolute left-0 top-0 bottom-0 w-12 bg-[#273647] border-r border-[#334155] flex flex-col items-end pt-6 pr-2 text-[#c3c6cf] opacity-50 text-xs leading-[22px]">
                  {[1,2,3,4,5,6,7,8,9].map(n => <span key={n}>{n}</span>)}
                </div>
                <div className="pl-10">
                  {activeTab === "kobra" ? (
                    <>
                      <div><span className="code-comment">{"// Exemplo: Calculando a média de notas"}</span></div>
                      <div>&nbsp;</div>
                      <div><span className="code-keyword">funcao</span> <span className="code-function">calcular_media</span>(<span className="code-string">nota1</span>, <span className="code-string">nota2</span>):</div>
                      <div>&nbsp;&nbsp;<span className="code-keyword">definir</span> <span className="code-string">soma</span> = <span className="code-string">nota1</span> + <span className="code-string">nota2</span></div>
                      <div>&nbsp;&nbsp;<span className="code-keyword">retornar</span> <span className="code-string">soma</span> / <span className="code-number">2</span></div>
                      <div>&nbsp;</div>
                      <div><span className="code-keyword">definir</span> <span className="code-string">resultado</span> = <span className="code-function">calcular_media</span>(<span className="code-number">8.5</span>, <span className="code-number">9.0</span>)</div>
                      <div><span className="code-function">imprimir</span>(<span className="code-string">&quot;A média é: &quot;</span> + <span className="code-string">resultado</span>)</div>
                    </>
                  ) : (
                    <>
                      <div><span className="code-comment"># Exemplo: Calculando a média de notas</span></div>
                      <div>&nbsp;</div>
                      <div><span className="code-keyword">def</span> <span className="code-function">calcular_media</span>(<span className="code-string">nota1</span>, <span className="code-string">nota2</span>):</div>
                      <div>&nbsp;&nbsp;<span className="code-string">soma</span> = <span className="code-string">nota1</span> + <span className="code-string">nota2</span></div>
                      <div>&nbsp;&nbsp;<span className="code-keyword">return</span> <span className="code-string">soma</span> / <span className="code-number">2</span></div>
                      <div>&nbsp;</div>
                      <div><span className="code-string">resultado</span> = <span className="code-function">calcular_media</span>(<span className="code-number">8.5</span>, <span className="code-number">9.0</span>)</div>
                      <div><span className="code-function">print</span>(<span className="code-string">&quot;A média é: &quot;</span> + <span className="code-function">str</span>(<span className="code-string">resultado</span>))</div>
                    </>
                  )}
                </div>
              </div>

              {/* Run Bar */}
              <div className="bg-[#1c2b3c] border-t border-[#334155] px-4 py-3 flex justify-between items-center z-10">
                <span className="font-[JetBrains_Mono] text-xs text-[#c3c6cf] flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#8d9199]"></span>
                  Prévia estática
                </span>
                <span className="text-[10px] uppercase tracking-widest text-[#8d9199]">Demonstração visual</span>
              </div>
            </div>
          </div>
        </section>

        {/* Divider */}
        <div className="w-full h-px bg-gradient-to-r from-transparent via-[#1E293B] to-transparent my-6"></div>

        {/* Metodologia Section */}
        <section className="w-full px-6 md:px-16 py-16 flex flex-col gap-10" id="sobre">
          <div className="text-center max-w-[800px] mx-auto flex flex-col gap-3">
            <h3 className="text-3xl font-semibold text-[#d4e4fa] font-[Inter]">Metodologia de Transição Fluida</h3>
            <p className="text-base text-[#c3c6cf]">Do português estruturado ao Python profissional. O Projeto Kobra foi desenhado para ensinar lógica sem a fricção do inglês inicial.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-2">
            {/* Fase 1 */}
            <div className="bg-[#1E293B] border border-[#334155] rounded-xl p-10 flex flex-col gap-6 relative overflow-hidden group hover:-translate-y-0.5 transition-transform">
              <div className="absolute top-0 right-0 w-32 h-32 bg-[#abc8f4] opacity-10 rounded-bl-full pointer-events-none transition-transform group-hover:scale-110"></div>
              <div className="flex justify-between items-start">
                <div className="w-12 h-12 rounded-lg bg-[#273647] border border-[#334155] flex items-center justify-center text-[#abc8f4]">
                  <span className="material-symbols-outlined">psychology</span>
                </div>
                <span className="text-xs font-semibold text-[#abc8f4] bg-[#1b3b5f]/30 px-2 py-1 rounded uppercase border border-[#abc8f4]/20 font-[JetBrains_Mono]">Fase 1</span>
              </div>
              <div>
                <h4 className="text-2xl font-semibold text-[#d4e4fa] mb-2 font-[Inter]">Aprender Lógica em Kobra</h4>
                <p className="text-sm text-[#c3c6cf]">O aluno foca exclusivamente na estrutura do pensamento computacional. Variáveis, laços e condicionais são escritos em português natural, removendo a ansiedade do vocabulário estrangeiro.</p>
              </div>
              <div className="mt-auto pt-4 border-t border-[#334155]">
                <ul className="flex flex-col gap-2 text-sm text-[#c3c6cf]">
                  {["Sintaxe intuitiva", "Foco em algoritmos", "Feedback em português"].map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[#c2cf47] text-base">check_circle</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Fase 2 */}
            <div className="bg-[#1E293B] border border-[#334155] rounded-xl p-10 flex flex-col gap-6 relative overflow-hidden group hover:-translate-y-0.5 transition-transform">
              <div className="absolute top-0 right-0 w-32 h-32 bg-[#c2cf47] opacity-10 rounded-bl-full pointer-events-none transition-transform group-hover:scale-110"></div>
              <div className="flex justify-between items-start">
                <div className="w-12 h-12 rounded-lg bg-[#273647] border border-[#334155] flex items-center justify-center text-[#c2cf47]">
                  <span className="material-symbols-outlined">rocket_launch</span>
                </div>
                <span className="text-xs font-semibold text-[#c2cf47] bg-[#282c00] px-2 py-1 rounded uppercase border border-[#c2cf47]/20 font-[JetBrains_Mono]">Fase 2</span>
              </div>
              <div>
                <h4 className="text-2xl font-semibold text-[#d4e4fa] mb-2 font-[Inter]">Transição para Python</h4>
                <p className="text-sm text-[#c3c6cf]">Com a lógica solidificada, o ambiente introduz gradualmente a sintaxe Python. O conceito de &quot;funcao&quot; vira &quot;def&quot;, mas a estrutura mental do aluno já está perfeitamente formada.</p>
              </div>
              <div className="mt-auto pt-4 border-t border-[#334155]">
                <ul className="flex flex-col gap-2 text-sm text-[#c3c6cf]">
                  {["Mapeamento 1 para 1", "Linguagem de mercado", "Preparação profissional"].map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[#c2cf47] text-base">check_circle</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
