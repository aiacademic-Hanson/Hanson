"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Brain,
  BookOpen,
  Search,
  Network,
  Lightbulb,
  PlusCircle,
  FileSpreadsheet,
} from "lucide-react";
import { clsx } from "clsx";

const navItems = [
  { href: "/", label: "Dashboard", icon: Brain },
  { href: "/knowledge", label: "Knowledge", icon: BookOpen },
  { href: "/knowledge/new", label: "Add Knowledge", icon: PlusCircle },
  { href: "/search", label: "Search", icon: Search },
  { href: "/graph", label: "Mind Map", icon: Network },
  { href: "/advisor", label: "Wise Advisor", icon: Lightbulb },
  { href: "/insurance-comparison", label: "保險比較", icon: FileSpreadsheet },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-56 bg-slate-900 text-white flex flex-col flex-shrink-0">
      <div className="p-5 border-b border-slate-700">
        <div className="flex items-center gap-2">
          <Brain className="text-brand-500" size={22} />
          <span className="font-semibold text-lg tracking-tight">Hanson</span>
        </div>
        <p className="text-xs text-slate-400 mt-1">Second Brain</p>
      </div>

      <nav className="flex-1 p-3 space-y-1">
        {navItems.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={clsx(
              "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors",
              pathname === href
                ? "bg-brand-500 text-white"
                : "text-slate-300 hover:bg-slate-700 hover:text-white"
            )}
          >
            <Icon size={16} />
            {label}
          </Link>
        ))}
      </nav>

      <div className="p-4 border-t border-slate-700">
        <p className="text-xs text-slate-500">Powered by Claude AI</p>
      </div>
    </aside>
  );
}
