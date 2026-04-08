"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import type { KnowledgeItem } from "@/lib/types";
import { ArrowLeft, Tag, Trash2, ExternalLink, Loader2, Network } from "lucide-react";

export default function KnowledgeDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [item, setItem] = useState<KnowledgeItem | null>(null);
  const [related, setRelated] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    Promise.all([
      api.knowledge.get(id),
      api.knowledge.related(id),
    ])
      .then(([itemData, relatedData]) => {
        setItem(itemData);
        setRelated(relatedData.related || []);
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleDelete = async () => {
    if (!confirm("Delete this knowledge item?")) return;
    setDeleting(true);
    await api.knowledge.delete(id);
    router.push("/knowledge");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="animate-spin text-brand-500" size={28} />
      </div>
    );
  }

  if (!item) {
    return <div className="p-8 text-slate-500">Knowledge item not found.</div>;
  }

  return (
    <div className="p-8 max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <Link
          href="/knowledge"
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"
        >
          <ArrowLeft size={14} /> Back
        </Link>
        <button
          onClick={handleDelete}
          disabled={deleting}
          className="flex items-center gap-1.5 text-sm text-red-500 hover:text-red-600"
        >
          <Trash2 size={14} /> Delete
        </button>
      </div>

      <article className="bg-white rounded-xl border border-slate-100 shadow-sm p-6">
        <div className="mb-4">
          <div className="flex items-start justify-between gap-3">
            <h1 className="text-xl font-bold text-slate-900">{item.title}</h1>
            {item.source_url && (
              <a
                href={item.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-400 hover:text-brand-500"
              >
                <ExternalLink size={16} />
              </a>
            )}
          </div>

          <div className="flex items-center gap-2 mt-2 flex-wrap">
            {item.category && (
              <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                {item.category}
              </span>
            )}
            {item.domain && (
              <span className="text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full">
                {item.domain}
              </span>
            )}
            {item.tags.map((tag) => (
              <span
                key={tag}
                className="text-xs flex items-center gap-1 text-brand-600 bg-brand-50 px-2 py-0.5 rounded-full"
              >
                <Tag size={10} /> {tag}
              </span>
            ))}
          </div>
        </div>

        {item.summary && (
          <div className="bg-amber-50 border border-amber-100 rounded-lg p-3 mb-4">
            <p className="text-sm text-amber-800 font-medium">AI Summary</p>
            <p className="text-sm text-amber-700 mt-1">{item.summary}</p>
          </div>
        )}

        <div className="prose prose-sm prose-slate max-w-none">
          <p className="whitespace-pre-wrap text-slate-700 leading-relaxed">{item.content}</p>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 text-xs text-slate-400">
          Added {new Date(item.created_at).toLocaleString()}
        </div>
      </article>

      {related.length > 0 && (
        <div className="mt-6 bg-white rounded-xl border border-slate-100 shadow-sm">
          <div className="px-5 py-3 border-b border-slate-100 flex items-center gap-2">
            <Network size={14} className="text-violet-500" />
            <h2 className="font-semibold text-slate-700 text-sm">Related Knowledge</h2>
          </div>
          <div className="divide-y divide-slate-50">
            {related.map((rel) => (
              <Link
                key={rel.id}
                href={`/knowledge/${rel.id}`}
                className="block px-5 py-3 hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium text-slate-700 text-sm">{rel.title}</div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {rel.relation_type.replace("_", " ")} · {Math.round(rel.strength * 100)}% match
                    </div>
                  </div>
                  <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-brand-500 rounded-full"
                      style={{ width: `${rel.strength * 100}%` }}
                    />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
