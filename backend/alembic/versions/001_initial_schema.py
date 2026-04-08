"""initial schema

Revision ID: 001
Revises:
Create Date: 2026-04-08 00:00:00.000000
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
import os

# revision identifiers
revision = "001"
down_revision = None
branch_labels = None
depends_on = None

EMBEDDING_DIM = int(os.environ.get("EMBEDDING_DIM", "384"))


def upgrade() -> None:
    # Enable pgvector extension
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")
    op.execute('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"')

    # knowledge_items table
    op.create_table(
        "knowledge_items",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True,
                  server_default=sa.text("uuid_generate_v4()")),
        sa.Column("title", sa.String(512), nullable=False),
        sa.Column("content", sa.Text, nullable=False),
        sa.Column("summary", sa.Text, nullable=True),
        sa.Column("source_url", sa.String(2048), nullable=True),
        sa.Column("source_type", sa.String(50), nullable=False, server_default="text"),
        sa.Column("category", sa.String(255), nullable=True),
        sa.Column("domain", sa.String(100), nullable=True),
        sa.Column("tags", postgresql.ARRAY(sa.Text), nullable=False, server_default="{}"),
        sa.Column(
            "embedding",
            sa.Column.__class__,  # placeholder – set via raw SQL below
        ),
        sa.Column("metadata", postgresql.JSONB, nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.text("NOW()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.text("NOW()")),
    )

    # Recreate with proper vector column via raw SQL
    op.drop_table("knowledge_items")

    op.execute(f"""
        CREATE TABLE knowledge_items (
            id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
            title       VARCHAR(512) NOT NULL,
            content     TEXT NOT NULL,
            summary     TEXT,
            source_url  VARCHAR(2048),
            source_type VARCHAR(50) NOT NULL DEFAULT 'text',
            category    VARCHAR(255),
            domain      VARCHAR(100),
            tags        TEXT[] NOT NULL DEFAULT '{{}}',
            embedding   vector({EMBEDDING_DIM}),
            metadata    JSONB NOT NULL DEFAULT '{{}}',
            created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    """)

    # Vector index (IVFFlat cosine)
    op.execute(f"""
        CREATE INDEX idx_knowledge_embedding_cosine
        ON knowledge_items
        USING ivfflat (embedding vector_cosine_ops)
        WITH (lists = 10)
    """)

    # Other indexes
    op.execute("CREATE INDEX idx_knowledge_tags ON knowledge_items USING GIN(tags)")
    op.execute("CREATE INDEX idx_knowledge_metadata ON knowledge_items USING GIN(metadata)")
    op.execute("CREATE INDEX idx_knowledge_category ON knowledge_items(category)")
    op.execute("CREATE INDEX idx_knowledge_created ON knowledge_items(created_at DESC)")
    op.execute("CREATE INDEX idx_knowledge_source_type ON knowledge_items(source_type)")

    # Full-text search index
    op.execute("""
        CREATE INDEX idx_knowledge_fts
        ON knowledge_items
        USING GIN(to_tsvector('english', coalesce(title,'') || ' ' || coalesce(content,'') || ' ' || coalesce(summary,'')))
    """)

    # Auto-update trigger
    op.execute("""
        CREATE OR REPLACE FUNCTION update_updated_at()
        RETURNS TRIGGER AS $$
        BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
        $$ LANGUAGE plpgsql
    """)
    op.execute("""
        CREATE TRIGGER trg_knowledge_updated_at
        BEFORE UPDATE ON knowledge_items
        FOR EACH ROW EXECUTE FUNCTION update_updated_at()
    """)

    # knowledge_relations table
    op.execute("""
        CREATE TABLE knowledge_relations (
            id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
            source_id     UUID NOT NULL REFERENCES knowledge_items(id) ON DELETE CASCADE,
            target_id     UUID NOT NULL REFERENCES knowledge_items(id) ON DELETE CASCADE,
            relation_type VARCHAR(100) NOT NULL,
            strength      FLOAT NOT NULL DEFAULT 0.5,
            metadata      JSONB NOT NULL DEFAULT '{}',
            created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            CONSTRAINT no_self_loop CHECK (source_id != target_id),
            CONSTRAINT unique_relation UNIQUE (source_id, target_id, relation_type)
        )
    """)

    op.execute("CREATE INDEX idx_relations_source ON knowledge_relations(source_id)")
    op.execute("CREATE INDEX idx_relations_target ON knowledge_relations(target_id)")
    op.execute("CREATE INDEX idx_relations_type ON knowledge_relations(relation_type)")

    # syntheses table
    op.execute("""
        CREATE TABLE syntheses (
            id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
            query          TEXT NOT NULL,
            synthesis_type VARCHAR(50) NOT NULL DEFAULT 'general',
            knowledge_ids  UUID[] NOT NULL DEFAULT '{}',
            synthesis_text TEXT NOT NULL,
            insights       JSONB NOT NULL DEFAULT '[]',
            opportunities  JSONB NOT NULL DEFAULT '[]',
            model_used     VARCHAR(100) NOT NULL DEFAULT 'claude-sonnet-4-6',
            tokens_used    INTEGER,
            created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    """)

    op.execute("CREATE INDEX idx_syntheses_type ON syntheses(synthesis_type)")
    op.execute("CREATE INDEX idx_syntheses_created ON syntheses(created_at DESC)")


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS syntheses CASCADE")
    op.execute("DROP TABLE IF EXISTS knowledge_relations CASCADE")
    op.execute("DROP TABLE IF EXISTS knowledge_items CASCADE")
    op.execute("DROP FUNCTION IF EXISTS update_updated_at CASCADE")
    op.execute('DROP EXTENSION IF EXISTS vector')
    op.execute('DROP EXTENSION IF EXISTS "uuid-ossp"')
