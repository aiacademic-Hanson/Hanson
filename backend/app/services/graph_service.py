"""
Knowledge graph service.
Builds an in-memory NetworkX graph from the knowledge_relations table.
Provides graph data for visualization and path-finding for search explanations.
"""
import networkx as nx
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
import structlog

from app.schemas.graph import GraphResponse, GraphNode, GraphEdge, GraphStats

log = structlog.get_logger()

# Module-level in-memory graph (refreshed on demand)
_graph: nx.DiGraph | None = None


async def load_graph(db: AsyncSession) -> nx.DiGraph:
    """Load (or reload) graph from the database."""
    global _graph
    G = nx.DiGraph()

    # Load all knowledge items as nodes
    items = await db.execute(
        text("SELECT id, title, category, domain, tags FROM knowledge_items")
    )
    for row in items.fetchall():
        G.add_node(
            str(row.id),
            title=row.title,
            category=row.category,
            domain=row.domain,
            tags=row.tags or [],
        )

    # Load all relations as edges
    relations = await db.execute(
        text("SELECT source_id, target_id, relation_type, strength FROM knowledge_relations")
    )
    for row in relations.fetchall():
        G.add_edge(
            str(row.source_id),
            str(row.target_id),
            type=row.relation_type,
            weight=float(row.strength),
        )

    _graph = G
    log.info("Graph loaded", nodes=G.number_of_nodes(), edges=G.number_of_edges())
    return G


async def get_graph_response(db: AsyncSession) -> GraphResponse:
    """Return graph data in a format suitable for D3 / react-force-graph-2d."""
    G = await load_graph(db)

    if G.number_of_nodes() == 0:
        return GraphResponse(
            nodes=[],
            edges=[],
            stats=GraphStats(node_count=0, edge_count=0, clusters=0),
        )

    # Compute degree centrality for node sizing
    centrality = nx.degree_centrality(G)

    # Community detection
    try:
        undirected = G.to_undirected()
        communities = list(nx.community.greedy_modularity_communities(undirected))
        num_clusters = len(communities)
    except Exception:
        num_clusters = 0

    nodes = []
    for node_id, data in G.nodes(data=True):
        nodes.append(
            GraphNode(
                id=node_id,
                label=data.get("title", node_id[:8]),
                category=data.get("category"),
                domain=data.get("domain"),
                tags=data.get("tags", []),
                size=max(5.0, centrality.get(node_id, 0) * 50),
            )
        )

    edges = []
    for src, tgt, data in G.edges(data=True):
        edges.append(
            GraphEdge(
                source=src,
                target=tgt,
                type=data.get("type", "related"),
                weight=data.get("weight", 0.5),
            )
        )

    return GraphResponse(
        nodes=nodes,
        edges=edges,
        stats=GraphStats(
            node_count=G.number_of_nodes(),
            edge_count=G.number_of_edges(),
            clusters=num_clusters,
        ),
    )


async def get_related_items(db: AsyncSession, item_id: str, limit: int = 10) -> list[dict]:
    """Get first-degree neighbors of an item, ordered by relation strength."""
    result = await db.execute(
        text("""
            SELECT ki.id, ki.title, ki.summary, ki.category, ki.tags,
                   kr.relation_type, kr.strength
            FROM knowledge_relations kr
            JOIN knowledge_items ki ON ki.id = kr.target_id
            WHERE kr.source_id = :item_id
            ORDER BY kr.strength DESC
            LIMIT :limit
        """),
        {"item_id": item_id, "limit": limit},
    )
    rows = result.fetchall()
    return [
        {
            "id": str(row.id),
            "title": row.title,
            "summary": row.summary,
            "category": row.category,
            "tags": row.tags or [],
            "relation_type": row.relation_type,
            "strength": float(row.strength),
        }
        for row in rows
    ]
