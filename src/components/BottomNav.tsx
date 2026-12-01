"use client";
import Link from "next/link";

interface BottomNavItem {
  href: string;
  icon: string;
  label: string;
  active?: boolean;
}

export default function BottomNav({ items }: { items: BottomNavItem[] }) {
  return (
    <nav className="md:hidden fixed bottom-0 w-full z-50 flex justify-around items-center px-4 py-2 bg-[#1c2b3c] border-t border-[#43474e] shadow-lg rounded-t-3xl h-20">
      {items.map((item) => (
        <Link
          key={item.label}
          href={item.href}
          className={`flex flex-col items-center justify-center gap-1 transition-transform active:scale-95 p-2 rounded-xl ${
            item.active ? "text-[#c2cf47] bg-[#273647]" : "text-[#c3c6cf] hover:text-[#c2cf47]"
          }`}
        >
          <span className="material-symbols-outlined" style={item.active ? { fontVariationSettings: "'FILL' 1" } : {}}>
            {item.icon}
          </span>
          <span className="text-[10px] font-semibold tracking-widest uppercase font-[JetBrains_Mono]">{item.label}</span>
        </Link>
      ))}
    </nav>
  );
}
