"use client";

import { useState, useRef, useEffect } from "react";
import { api } from "@/lib/api";
import type { SynthesisType } from "@/lib/types";
import { Lightbulb, Send, Loader2, Sparkles } from "lucide-react";
import ReactMarkdown from "react-markdown";

const SYNTHESIS_TYPES: { value: SynthesisType; label: string; desc: string }[] = [
  { value: "general", label: "General Synthesis", desc: "Answer a question using your knowledge" },
  { value: "business_opportunity", label: "$10M Opportunities", desc: "Find business opportunities from your knowledge" },
  { value: "pattern_analysis", label: "Pattern Analysis", desc: "Find patterns across all your knowledge" },
  { value: "action_plan", label: "Action Plan", desc: "Create a specific action plan" },
];

const EXAMPLE_PROMPTS = [
  "What business can I build from my knowledge?",
  "What are the most valuable patterns in my knowledge base?",
  "Where do I have an unfair advantage based on what I know?",
  "Connect my knowledge and show me the $10M opportunity",
];

interface Message {
  role: "user" | "advisor";
  content: string;
  metadata?: { tokens: number; items: number };
}

export default function AdvisorPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [synthesisType, setSynthesisType] = useState<SynthesisType>("business_opportunity");
  const [streaming, setStreaming] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const streamingMsgRef = useRef("");

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || streaming) return;

    const userMessage: Message = { role: "user", content: input };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setStreaming(true);
    streamingMsgRef.current = "";

    // Add placeholder for streaming response
    setMessages((prev) => [...prev, { role: "advisor", content: "" }]);

    api.synthesis.streamSynthesisSSE(
      userMessage.content,
      synthesisType,
      // onChunk
      (text) => {
        streamingMsgRef.current += text;
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = { role: "advisor", content: streamingMsgRef.current };
          return updated;
        });
      },
      // onStart
      (data) => {
        // Start acknowledged
      },
      // onDone
      (data) => {
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            role: "advisor",
            content: streamingMsgRef.current,
            metadata: { tokens: data.tokens_used, items: 0 },
          };
          return updated;
        });
        setStreaming(false);
      },
      // onError
      (err) => {
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            role: "advisor",
            content: `Error: ${err}. Make sure you have an Anthropic API key configured and some knowledge added.`,
          };
          return updated;
        });
        setStreaming(false);
      }
    );
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="border-b border-slate-100 bg-white px-6 py-4">
        <div className="flex items-center gap-2 mb-3">
          <Lightbulb className="text-amber-500" size={20} />
          <h1 className="font-bold text-slate-900">Wise Advisor</h1>
          <span className="text-xs bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full">AI</span>
        </div>

        {/* Mode selector */}
        <div className="flex gap-2 flex-wrap">
          {SYNTHESIS_TYPES.map(({ value, label }) => (
            <button
              key={value}
              onClick={() => setSynthesisType(value)}
              className={`px-3 py-1.5 rounded-lg text-xs border transition-colors ${
                synthesisType === value
                  ? "bg-amber-500 text-white border-amber-500"
                  : "border-slate-200 text-slate-600 hover:border-amber-300"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-auto px-6 py-4 space-y-6">
        {messages.length === 0 && (
          <div className="text-center py-12">
            <div className="text-4xl mb-3">🧙</div>
            <h2 className="font-semibold text-slate-700 text-lg">The Wise Advisor</h2>
            <p className="text-slate-500 text-sm mt-2 max-w-sm mx-auto">
              I've internalized your entire knowledge base. Ask me anything — patterns, insights,
              or where to find your $10M opportunity.
            </p>

            <div className="mt-6 space-y-2">
              {EXAMPLE_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => setInput(prompt)}
                  className="block w-full max-w-md mx-auto text-left text-sm text-slate-600 bg-white border border-slate-100 rounded-xl px-4 py-3 hover:border-amber-200 hover:bg-amber-50/30 transition-colors"
                >
                  <Sparkles size={12} className="inline mr-2 text-amber-500" />
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            {msg.role === "advisor" && (
              <div className="mr-2 flex-shrink-0 text-lg mt-1">🧙</div>
            )}
            <div
              className={`max-w-2xl rounded-2xl px-5 py-4 ${
                msg.role === "user"
                  ? "bg-brand-500 text-white"
                  : "bg-white border border-slate-100 shadow-sm text-slate-800"
              }`}
            >
              {msg.role === "advisor" ? (
                <div className={`prose prose-sm prose-slate max-w-none ${streaming && i === messages.length - 1 && !msg.content ? "cursor-blink" : ""}`}>
                  {msg.content ? (
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                  ) : (
                    <span className="text-slate-400 italic cursor-blink">Thinking...</span>
                  )}
                </div>
              ) : (
                <p>{msg.content}</p>
              )}

              {msg.metadata && (
                <div className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-400">
                  {msg.metadata.tokens} tokens used
                </div>
              )}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="border-t border-slate-100 bg-white px-6 py-4">
        <form onSubmit={handleSubmit} className="flex gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={streaming}
            className="flex-1 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:bg-slate-50"
            placeholder="Ask the Wise Advisor anything about your knowledge..."
          />
          <button
            type="submit"
            disabled={streaming || !input.trim()}
            className="bg-amber-500 text-white px-4 py-3 rounded-xl hover:bg-amber-600 disabled:opacity-50 transition-colors"
          >
            {streaming ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          </button>
        </form>
      </div>
    </div>
  );
}
