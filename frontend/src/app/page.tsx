"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, Search, Network, Lightbulb, PlusCircle, TrendingUp } from "lucide-react";
import { api } from "@/lib/api";

interface Stats {
  total: number;
  categories: Record<string, number>;
}

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentItems, setRecentItems] = useState<any[]>([]);

  useEffect(() => {
    api.knowledge.list({ page: 1, page_size: 5 }).then((data) => {
      setRecentItems(data.items || []);
      setStats({ total: data.total, categories: {} });
    }).catch(() => {});
  }, []);

  const actions = [
    { href: "/knowledge/new", label: "Add Knowledge", icon: PlusCircle, color: "bg-brand-500", desc: "Paste text, URL, or idea" },
    { href: "/search", label: "Search", icon: Search, color: "bg-emerald-500", desc: "Associative semantic search" },
    { href: "/graph", label: "Mind Map", icon: Network, color: "bg-violet-500", desc: "Visualize your knowledge graph" },
    { href: "/advisor", label: "Wise Advisor", icon: Lightbulb, color: "bg-amber-500", desc: "AI synthesis & business insights" },
  ];

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900">Your Second Brain</h1>
        <p className="text-slate-500 mt-1">
          {stats ? `${stats.total} knowledge items stored` : "Loading..."}
        </p>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm">
          <div className="text-2xl font-bold text-slate-900">{stats?.total ?? "–"}</div>
          <div className="text-sm text-slate-500">Knowledge Items</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm">
          <div className="text-2xl font-bold text-slate-900">∞</div>
          <div className="text-sm text-slate-500">Connections</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm">
          <div className="text-2xl font-bold text-amber-500">AI</div>
          <div className="text-sm text-slate-500">Wise Advisor Ready</div>
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-4 mb-8">
        {actions.map(({ href, label, icon: Icon, color, desc }) => (
          <Link
            key={href}
            href={href}
            className="bg-white rounded-xl p-5 border border-slate-100 shadow-sm hover:shadow-md transition-shadow flex items-start gap-4"
          >
            <div className={`${color} p-2.5 rounded-lg`}>
              <Icon size={20} className="text-white" />
            </div>
            <div>
              <div className="font-semibold text-slate-800">{label}</div>
              <div className="text-sm text-slate-500">{desc}</div>
            </div>
          </Link>
        ))}
      </div>

      {/* Recent knowledge */}
      {recentItems.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-semibold text-slate-800">Recent Knowledge</h2>
            <Link href="/knowledge" className="text-sm text-brand-500 hover:underline">View all</Link>
          </div>
          <div className="divide-y divide-slate-50">
            {recentItems.map((item) => (
              <Link
                key={item.id}
                href={`/knowledge/${item.id}`}
                className="block px-5 py-3 hover:bg-slate-50 transition-colors"
              >
                <div className="font-medium text-slate-800 text-sm">{item.title}</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {item.category} · {item.tags?.slice(0, 3).join(", ")}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {recentItems.length === 0 && stats?.total === 0 && (
        <div className="text-center py-16 bg-white rounded-xl border border-dashed border-slate-200">
          <BookOpen className="mx-auto text-slate-300 mb-3" size={40} />
          <p className="text-slate-500 font-medium">No knowledge yet</p>
          <p className="text-slate-400 text-sm mt-1">Start by adding your first piece of knowledge</p>
          <Link
            href="/knowledge/new"
            className="mt-4 inline-flex items-center gap-2 bg-brand-500 text-white px-4 py-2 rounded-lg text-sm hover:bg-brand-600 transition-colors"
          >
            <PlusCircle size={16} /> Add Knowledge
          </Link>
        </div>
      )}
    </div>
  );
}
