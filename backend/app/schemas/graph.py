from uuid import UUID
from pydantic import BaseModel


class GraphNode(BaseModel):
    id: str
    label: str
    category: str | None
    domain: str | None
    tags: list[str]
    size: float  # degree centrality


class GraphEdge(BaseModel):
    source: str
    target: str
    type: str
    weight: float


class GraphStats(BaseModel):
    node_count: int
    edge_count: int
    clusters: int


class GraphResponse(BaseModel):
    nodes: list[GraphNode]
    edges: list[GraphEdge]
    stats: GraphStats
