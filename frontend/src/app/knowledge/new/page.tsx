"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { ArrowLeft, Loader2, Plus } from "lucide-react";
import Link from "next/link";

const SOURCE_TYPES = [
  { value: "text", label: "Text / Note" },
  { value: "url", label: "URL / Article" },
  { value: "idea", label: "Idea" },
  { value: "document", label: "Document" },
];

export default function AddKnowledge() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    title: "",
    content: "",
    source_url: "",
    source_type: "text",
    category: "",
    tags: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const tags = form.tags
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);

      const item = await api.knowledge.create({
        title: form.title || undefined,
        content: form.content,
        source_url: form.source_url || undefined,
        source_type: form.source_type,
        category: form.category || undefined,
        tags,
      });

      router.push(`/knowledge/${item.id}`);
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Failed to save knowledge. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 max-w-2xl mx-auto">
      <Link
        href="/knowledge"
        className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700 mb-6"
      >
        <ArrowLeft size={14} /> Back
      </Link>

      <h1 className="text-2xl font-bold text-slate-900 mb-1">Add Knowledge</h1>
      <p className="text-slate-500 text-sm mb-6">
        AI will auto-tag, summarize, and connect this to your existing knowledge.
      </p>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Source type */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">Type</label>
          <div className="flex gap-2 flex-wrap">
            {SOURCE_TYPES.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                onClick={() => setForm({ ...form, source_type: value })}
                className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${
                  form.source_type === value
                    ? "bg-brand-500 text-white border-brand-500"
                    : "border-slate-200 text-slate-600 hover:border-brand-300"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Title (optional) */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Title <span className="text-slate-400">(optional - AI will generate one)</span>
          </label>
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            placeholder="Leave blank for AI-generated title"
          />
        </div>

        {/* URL (if url type) */}
        {form.source_type === "url" && (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">URL</label>
            <input
              type="url"
              value={form.source_url}
              onChange={(e) => setForm({ ...form, source_url: e.target.value })}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              placeholder="https://..."
            />
          </div>
        )}

        {/* Content */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Content <span className="text-red-500">*</span>
          </label>
          <textarea
            required
            value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
            rows={10}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 resize-y"
            placeholder="Paste your knowledge, insight, or notes here..."
          />
        </div>

        {/* Category */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Category <span className="text-slate-400">(optional)</span>
          </label>
          <input
            type="text"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            placeholder="e.g. Business, Technology, Philosophy"
          />
        </div>

        {/* Tags */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Tags <span className="text-slate-400">(comma-separated, optional)</span>
          </label>
          <input
            type="text"
            value={form.tags}
            onChange={(e) => setForm({ ...form, tags: e.target.value })}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            placeholder="e.g. startup, marketing, leverage"
          />
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading || !form.content.trim()}
          className="w-full flex items-center justify-center gap-2 bg-brand-500 text-white py-2.5 rounded-lg font-medium hover:bg-brand-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {loading ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              AI is processing...
            </>
          ) : (
            <>
              <Plus size={16} />
              Save Knowledge
            </>
          )}
        </button>
      </form>
    </div>
  );
}
