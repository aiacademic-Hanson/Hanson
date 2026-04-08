export interface KnowledgeItem {
  id: string;
  title: string;
  content: string;
  summary?: string;
  source_url?: string;
  source_type: string;
  category?: string;
  domain?: string;
  tags: string[];
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface SearchResult {
  item: KnowledgeItem;
  score: number;
  match_type: "semantic" | "fulltext" | "graph";
  connection_path: string[];
}

export interface SearchResponse {
  query: string;
  results: SearchResult[];
  total: number;
}

export interface GraphNode {
  id: string;
  label: string;
  category?: string;
  domain?: string;
  tags: string[];
  size: number;
}

export interface GraphEdge {
  source: string;
  target: string;
  type: string;
  weight: number;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  stats: { node_count: number; edge_count: number; clusters: number };
}

export type SynthesisType = "general" | "business_opportunity" | "pattern_analysis" | "action_plan";
