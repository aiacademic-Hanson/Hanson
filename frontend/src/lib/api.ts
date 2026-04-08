import axios from "axios";
import type { KnowledgeItem, SearchResponse, GraphData, SynthesisType } from "./types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL
  ? `${process.env.NEXT_PUBLIC_API_URL}/api/v1`
  : "/api/v1";

const client = axios.create({ baseURL: API_BASE });

// Knowledge
export const api = {
  knowledge: {
    list: (params?: { page?: number; page_size?: number; category?: string; domain?: string }) =>
      client.get("/knowledge", { params }).then((r) => r.data),

    get: (id: string) => client.get<KnowledgeItem>(`/knowledge/${id}`).then((r) => r.data),

    create: (data: {
      content: string;
      title?: string;
      source_url?: string;
      source_type?: string;
      category?: string;
      tags?: string[];
    }) => client.post<KnowledgeItem>("/knowledge", data).then((r) => r.data),

    delete: (id: string) => client.delete(`/knowledge/${id}`),

    related: (id: string, limit = 10) =>
      client.get(`/knowledge/${id}/related`, { params: { limit } }).then((r) => r.data),
  },

  search: {
    query: (q: string, limit = 20) =>
      client.get<SearchResponse>("/search", { params: { q, limit } }).then((r) => r.data),
  },

  graph: {
    get: () => client.get<GraphData>("/graph").then((r) => r.data),
  },

  synthesis: {
    history: () => client.get("/synthesis/history").then((r) => r.data),

    streamSynthesis: (
      query: string,
      synthesisType: SynthesisType,
      onChunk: (text: string) => void,
      onDone: (data: { synthesis_id: string; tokens_used: number }) => void,
      onError: (err: string) => void
    ) => {
      const baseUrl = process.env.NEXT_PUBLIC_API_URL
        ? `${process.env.NEXT_PUBLIC_API_URL}/api/v1`
        : "/api/v1";

      fetch(`${baseUrl}/synthesis`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, synthesis_type: synthesisType, max_knowledge_items: 30 }),
      })
        .then(async (response) => {
          if (!response.body) throw new Error("No response body");
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";

            for (const line of lines) {
              if (line.startsWith("data: ")) {
                try {
                  const data = JSON.parse(line.slice(6));
                  if (line.includes("event: chunk\n") || buffer.includes("chunk")) {
                    onChunk(data.text || "");
                  } else if (data.synthesis_id) {
                    onDone(data);
                  } else if (data.message) {
                    onError(data.message);
                  }
                } catch {}
              } else if (line.startsWith("event: chunk")) {
                // handled in next iteration
              } else if (line.startsWith("event: done")) {
                // handled in next iteration
              } else if (line.startsWith("event: error")) {
                // handled in next iteration
              }
            }
          }
        })
        .catch((err) => onError(String(err)));
    },

    streamSynthesisSSE: (
      query: string,
      synthesisType: SynthesisType,
      onChunk: (text: string) => void,
      onStart: (data: { item_count: number }) => void,
      onDone: (data: { synthesis_id: string; tokens_used: number }) => void,
      onError: (err: string) => void
    ) => {
      const baseUrl = process.env.NEXT_PUBLIC_API_URL || "";

      fetch(`${baseUrl}/api/v1/synthesis`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, synthesis_type: synthesisType, max_knowledge_items: 30 }),
      })
        .then(async (response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          if (!response.body) throw new Error("No response body");

          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          let currentEvent = "";

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";

            for (const line of lines) {
              if (line.startsWith("event: ")) {
                currentEvent = line.slice(7).trim();
              } else if (line.startsWith("data: ")) {
                try {
                  const data = JSON.parse(line.slice(6));
                  if (currentEvent === "chunk") onChunk(data.text || "");
                  else if (currentEvent === "start") onStart(data);
                  else if (currentEvent === "done") onDone(data);
                  else if (currentEvent === "error") onError(data.message || "Unknown error");
                } catch {}
                currentEvent = "";
              }
            }
          }
        })
        .catch((err) => onError(String(err)));
    },
  },
};
