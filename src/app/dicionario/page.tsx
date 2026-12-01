"use client";
import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { DictionaryEntry, getDictionary } from "@/lib/api";

export default function DicionarioPage() {
  const [entries, setEntries] = useState<DictionaryEntry[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("todos");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getDictionary()
      .then((result) => {
        if (active) setEntries(result.entries);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Não foi possível carregar o dicionário.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const categories = useMemo(
    () => Array.from(new Set(entries.map((entry) => entry.category))).sort((a, b) => a.localeCompare(b, "pt-BR")),
    [entries],
  );
  const filteredEntries = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("pt-BR");
    return entries.filter((entry) => {
      const matchesCategory = category === "todos" || entry.category === category;
      const matchesQuery = `${entry.kobra} ${entry.python} ${entry.description}`
        .toLocaleLowerCase("pt-BR")
        .includes(normalizedQuery);
      return matchesCategory && matchesQuery;
    });
  }, [category, entries, query]);

  return (
    <div className="min-h-screen flex flex-col bg-[#051424] text-[#d4e4fa]">
      <header className="sticky top-0 z-30 border-b border-[#43474e] bg-[#122131]/95 p-5">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3">
            <Image src="/kobra-logo-32.png" alt="Projeto Kobra" width={28} height={28} />
            <span className="font-bold text-[#abc8f4]">Projeto Kobra</span>
          </Link>
          <Link href="/login" className="rounded-full bg-[#c2cf47] px-5 py-2 text-xs font-bold uppercase tracking-widest text-[#010f1f]">
            Acessar
          </Link>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col">
        <header className="border-b border-[#43474e] p-6">
          <div className="mx-auto flex max-w-7xl flex-col gap-4">
              <div>
                <h1 className="text-3xl font-bold text-[#abc8f4]">Dicionário Kobra</h1>
                <p className="mt-1 text-sm text-[#c3c6cf]">Referência da linguagem carregada pela API.</p>
              </div>
              <label className="relative block w-full md:max-w-md">
                <span className="sr-only">Buscar comando</span>
                <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-[#c3c6cf]">search</span>
                <input
                  className="w-full rounded-full border border-[#43474e] bg-[#0d1c2d] py-2 pl-12 pr-4 text-sm text-[#d4e4fa] placeholder:text-[#8d9199] focus:border-[#c2cf47] focus:outline-none"
                  placeholder="Buscar comando ou descrição..."
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              <div className="flex gap-2 overflow-x-auto">
                {["todos", ...categories].map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCategory(item)}
                    aria-pressed={category === item}
                    className={`rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-widest ${
                      category === item
                        ? "bg-[#c2cf47] text-[#010f1f]"
                        : "border border-[#43474e] bg-[#1c2b3c] text-[#c3c6cf] hover:text-[#d4e4fa]"
                    }`}
                  >
                    {item === "todos" ? "Todos" : item}
                  </button>
                ))}
              </div>
            </div>
        </header>

        <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-6">
            {error && <p role="alert" className="text-sm text-[#ffb4ab]">{error}</p>}
            {loading ? (
              <p className="text-sm text-[#8d9199]">Carregando dicionário...</p>
            ) : filteredEntries.length ? (
              <div className="overflow-hidden rounded-xl border border-[#43474e] bg-[#122131]">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#43474e] bg-[#1c2b3c]">
                      {["Kobra", "Python", "Categoria", "Descrição"].map((heading) => (
                        <th key={heading} className="p-4 text-xs font-semibold uppercase tracking-widest text-[#c3c6cf]">
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#43474e] font-[JetBrains_Mono] text-sm">
                    {filteredEntries.map((entry) => (
                      <tr key={`${entry.kobra}-${entry.python}`} className="hover:bg-[#273647]/50">
                        <td className="p-4 text-[#c2cf47]">{entry.kobra}</td>
                        <td className="p-4 text-[#abc8f4]">{entry.python}</td>
                        <td className="p-4 text-[#c3c6cf]">{entry.category}</td>
                        <td className="p-4 font-sans text-sm text-[#c3c6cf]">{entry.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : !error ? (
              <p className="rounded-xl border border-[#43474e] bg-[#122131] p-6 text-sm text-[#8d9199]">
                Nenhum comando encontrado.
              </p>
            ) : null}
        </div>
      </main>
    </div>
  );
}
