"use client";

import { useEffect, useState, useRef } from "react";
import { api } from "@/lib/api";
import type { GraphData } from "@/lib/types";
import { Loader2, Network } from "lucide-react";
import dynamic from "next/dynamic";

// Dynamic import to avoid SSR issues with canvas
const ForceGraph2D = dynamic(() => import("react-force-graph-2d"), { ssr: false });

const DOMAIN_COLORS: Record<string, string> = {
  tech: "#4f6ef7",
  business: "#f59e0b",
  science: "#10b981",
  health: "#ef4444",
  finance: "#8b5cf6",
  philosophy: "#6366f1",
  education: "#06b6d4",
  other: "#94a3b8",
};

export default function GraphPage() {
  const [graphData, setGraphData] = useState<GraphData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedNode, setSelectedNode] = useState<any>(null);

  useEffect(() => {
    api.graph.get()
      .then((data) => setGraphData(data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="animate-spin text-brand-500" size={28} />
      </div>
    );
  }

  if (!graphData || graphData.nodes.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <Network className="mx-auto text-slate-300 mb-3" size={48} />
          <p className="text-slate-500 font-medium">No knowledge graph yet</p>
          <p className="text-slate-400 text-sm mt-1">Add at least 2 knowledge items to see connections</p>
        </div>
      </div>
    );
  }

  // Transform for react-force-graph-2d
  const fgData = {
    nodes: graphData.nodes.map((n) => ({
      id: n.id,
      label: n.label,
      category: n.category,
      domain: n.domain,
      tags: n.tags,
      val: n.size,
      color: DOMAIN_COLORS[n.domain || "other"] || "#94a3b8",
    })),
    links: graphData.edges.map((e) => ({
      source: e.source,
      target: e.target,
      type: e.type,
      value: e.weight,
    })),
  };

  return (
    <div className="relative h-full w-full bg-slate-950">
      {/* Stats overlay */}
      <div className="absolute top-4 left-4 z-10 bg-slate-900/90 backdrop-blur text-white rounded-xl p-4 text-sm">
        <div className="font-semibold mb-2 flex items-center gap-2">
          <Network size={14} /> Knowledge Graph
        </div>
        <div className="space-y-1 text-slate-300">
          <div>{graphData.stats.node_count} nodes</div>
          <div>{graphData.stats.edge_count} connections</div>
          <div>{graphData.stats.clusters} clusters</div>
        </div>
      </div>

      {/* Legend */}
      <div className="absolute top-4 right-4 z-10 bg-slate-900/90 backdrop-blur text-white rounded-xl p-4 text-xs">
        <div className="font-semibold mb-2">Domains</div>
        <div className="space-y-1">
          {Object.entries(DOMAIN_COLORS).slice(0, 6).map(([domain, color]) => (
            <div key={domain} className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
              <span className="text-slate-300 capitalize">{domain}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Selected node info */}
      {selectedNode && (
        <div className="absolute bottom-4 left-4 z-10 bg-slate-900/95 backdrop-blur text-white rounded-xl p-4 max-w-xs">
          <div className="font-semibold text-sm mb-1">{selectedNode.label}</div>
          {selectedNode.category && (
            <div className="text-xs text-slate-400">{selectedNode.category}</div>
          )}
          {selectedNode.tags?.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {selectedNode.tags.slice(0, 5).map((tag: string) => (
                <span key={tag} className="text-xs bg-slate-700 px-2 py-0.5 rounded-full">{tag}</span>
              ))}
            </div>
          )}
          <a
            href={`/knowledge/${selectedNode.id}`}
            className="mt-2 inline-block text-xs text-brand-400 hover:underline"
          >
            Open →
          </a>
        </div>
      )}

      <ForceGraph2D
        graphData={fgData}
        nodeLabel="label"
        nodeVal="val"
        nodeColor="color"
        linkWidth={(link: any) => link.value * 3}
        linkColor={() => "rgba(148, 163, 184, 0.3)"}
        backgroundColor="#020617"
        nodeCanvasObject={(node: any, ctx, globalScale) => {
          const label = node.label || "";
          const fontSize = Math.max(10, 12 / globalScale);
          const r = Math.sqrt(node.val) * 2.5;

          ctx.beginPath();
          ctx.arc(node.x, node.y, r, 0, 2 * Math.PI, false);
          ctx.fillStyle = node.color;
          ctx.fill();

          if (globalScale > 0.8) {
            ctx.font = `${fontSize}px Inter, sans-serif`;
            ctx.fillStyle = "rgba(255,255,255,0.8)";
            ctx.textAlign = "center";
            ctx.textBaseline = "top";
            ctx.fillText(label.length > 20 ? label.slice(0, 20) + "…" : label, node.x, node.y + r + 2);
          }
        }}
        onNodeClick={(node: any) => setSelectedNode(node)}
        onBackgroundClick={() => setSelectedNode(null)}
        cooldownTicks={100}
      />
    </div>
  );
}
