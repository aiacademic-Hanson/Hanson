"use client";

import { useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import type { SearchResult } from "@/lib/types";
import { Search, Loader2, Tag, ArrowRight, ChevronRight } from "lucide-react";

const MATCH_COLORS: Record<string, string> = {
  semantic: "bg-brand-50 text-brand-700",
  fulltext: "bg-emerald-50 text-emerald-700",
  graph: "bg-violet-50 text-violet-700",
};

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [searchedQuery, setSearchedQuery] = useState("");

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setSearched(false);

    try {
      const data = await api.search.query(query, 20);
      setResults(data.results || []);
      setSearchedQuery(query);
      setSearched(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold text-slate-900 mb-2">Associative Search</h1>
      <p className="text-slate-500 text-sm mb-6">
        Search like your brain — semantic connections, not just keywords.
      </p>

      <form onSubmit={handleSearch} className="flex gap-3 mb-8">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            placeholder="What are you thinking about? e.g. 'how to grow a business through partnerships'"
            autoFocus
          />
        </div>
        <button
          type="submit"
          disabled={loading || !query.trim()}
          className="bg-brand-500 text-white px-5 py-3 rounded-xl text-sm font-medium hover:bg-brand-600 disabled:opacity-50 transition-colors"
        >
          {loading ? <Loader2 size={16} className="animate-spin" /> : "Search"}
        </button>
      </form>

      {searched && (
        <div className="mb-4 text-sm text-slate-500">
          {results.length} results for <span className="font-medium text-slate-700">"{searchedQuery}"</span>
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-4">
          {results.map(({ item, score, match_type, connection_path }) => (
            <Link
              key={item.id}
              href={`/knowledge/${item.id}`}
              className="block bg-white border border-slate-100 rounded-xl p-5 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between gap-3 mb-2">
                <h3 className="font-semibold text-slate-800">{item.title}</h3>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${MATCH_COLORS[match_type] || "bg-slate-100 text-slate-600"}`}>
                    {match_type}
                  </span>
                  <span className="text-xs text-slate-400">{Math.round(score * 100)}%</span>
                </div>
              </div>

              {item.summary && (
                <p className="text-sm text-slate-500 line-clamp-2 mb-2">{item.summary}</p>
              )}

              {/* Connection path */}
              {connection_path.length > 0 && (
                <div className="flex items-center gap-1 text-xs text-slate-400 mb-2">
                  {connection_path.map((step, i) => (
                    <span key={i} className="flex items-center gap-1">
                      {i > 0 && <ChevronRight size={10} />}
                      <span>{step}</span>
                    </span>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-2 flex-wrap">
                {item.category && (
                  <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                    {item.category}
                  </span>
                )}
                {item.tags.slice(0, 4).map((tag) => (
                  <span key={tag} className="text-xs flex items-center gap-1 text-brand-600 bg-brand-50 px-2 py-0.5 rounded-full">
                    <Tag size={10} /> {tag}
                  </span>
                ))}
              </div>
            </Link>
          ))}
        </div>
      )}

      {searched && results.length === 0 && (
        <div className="text-center py-16 bg-white rounded-xl border border-dashed border-slate-200">
          <Search className="mx-auto text-slate-300 mb-3" size={36} />
          <p className="text-slate-500">No results found</p>
          <p className="text-slate-400 text-sm mt-1">Try different words or add more knowledge</p>
        </div>
      )}
    </div>
  );
}
