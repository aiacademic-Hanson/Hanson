"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import type { KnowledgeItem } from "@/lib/types";
import { PlusCircle, BookOpen, Loader2, Tag, Globe, FileText, Lightbulb } from "lucide-react";

const SOURCE_ICONS: Record<string, React.ReactNode> = {
  url: <Globe size={14} />,
  text: <FileText size={14} />,
  idea: <Lightbulb size={14} />,
};

export default function KnowledgePage() {
  const [items, setItems] = useState<KnowledgeItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.knowledge.list({ page, page_size: 20 })
      .then((data) => {
        setItems(data.items || []);
        setTotal(data.total || 0);
      })
      .finally(() => setLoading(false));
  }, [page]);

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Knowledge Base</h1>
          <p className="text-slate-500 text-sm mt-0.5">{total} items</p>
        </div>
        <Link
          href="/knowledge/new"
          className="flex items-center gap-2 bg-brand-500 text-white px-4 py-2 rounded-lg text-sm hover:bg-brand-600 transition-colors"
        >
          <PlusCircle size={16} /> Add Knowledge
        </Link>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="animate-spin text-brand-500" size={28} />
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-16 border border-dashed border-slate-200 rounded-xl bg-white">
          <BookOpen className="mx-auto text-slate-300 mb-3" size={40} />
          <p className="text-slate-500">No knowledge items yet</p>
          <Link href="/knowledge/new" className="mt-3 inline-block text-brand-500 text-sm hover:underline">
            Add your first piece of knowledge →
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Link
              key={item.id}
              href={`/knowledge/${item.id}`}
              className="block bg-white border border-slate-100 rounded-xl p-5 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-slate-400">
                      {SOURCE_ICONS[item.source_type] || <FileText size={14} />}
                    </span>
                    <h3 className="font-semibold text-slate-800 truncate">{item.title}</h3>
                  </div>
                  {item.summary && (
                    <p className="text-sm text-slate-500 line-clamp-2">{item.summary}</p>
                  )}
                  <div className="flex items-center gap-2 mt-2 flex-wrap">
                    {item.category && (
                      <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                        {item.category}
                      </span>
                    )}
                    {item.tags.slice(0, 4).map((tag) => (
                      <span
                        key={tag}
                        className="text-xs flex items-center gap-1 text-brand-600 bg-brand-50 px-2 py-0.5 rounded-full"
                      >
                        <Tag size={10} /> {tag}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="text-xs text-slate-400 whitespace-nowrap">
                  {new Date(item.created_at).toLocaleDateString()}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Pagination */}
      {total > 20 && (
        <div className="flex justify-center gap-2 mt-6">
          <button
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
            className="px-4 py-2 rounded-lg border border-slate-200 text-sm disabled:opacity-40 hover:bg-slate-50"
          >
            ← Previous
          </button>
          <span className="px-4 py-2 text-sm text-slate-500">
            Page {page} of {Math.ceil(total / 20)}
          </span>
          <button
            disabled={page >= Math.ceil(total / 20)}
            onClick={() => setPage(page + 1)}
            className="px-4 py-2 rounded-lg border border-slate-200 text-sm disabled:opacity-40 hover:bg-slate-50"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
