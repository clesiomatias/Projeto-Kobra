import Link from "next/link";
import Image from "next/image";

export default function Footer() {
  return (
    <footer className="bg-[#051424] border-t border-[#43474e] py-10 px-16 flex flex-col md:flex-row justify-between items-center gap-4 w-full">
      <div className="flex flex-col items-center md:items-start gap-1">
        <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
          <Image src="/kobra-logo-32.png" alt="Projeto Kobra" width={24} height={24} />
          <span className="text-xs font-bold text-[#c2cf47] tracking-widest uppercase font-[JetBrains_Mono]">Projeto Kobra</span>
        </Link>
        <span className="text-sm text-[#c3c6cf]">© 2026 Projeto Kobra - Educação em Programação</span>
      </div>
      <nav className="flex gap-6 text-sm text-[#c3c6cf]">
        <Link href="/dicionario" className="hover:text-[#abc8f4] transition-colors hover:underline">
          Documentação
        </Link>
      </nav>
    </footer>
  );
}
