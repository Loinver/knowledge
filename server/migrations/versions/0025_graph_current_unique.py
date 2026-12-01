"""Keep the current graph pointer unique on migration-created databases."""

from __future__ import annotations

import sqlalchemy as sa
from alembic import context, op

revision = "0025_graph_current_unique"
down_revision = "0024_ontology_synonyms"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    if not context.is_offline_mode():
        if bind.dialect.name == "postgresql":
            # Block pointer writers until the check and index creation commit.
            bind.execute(
                sa.text("LOCK TABLE graph_revision IN SHARE ROW EXCLUSIVE MODE")
            )
        duplicates = (
            bind.execute(
                sa.text(
                    "SELECT id FROM graph_revision WHERE is_current = true "
                    "ORDER BY id LIMIT 2"
                )
            )
            .scalars()
            .all()
        )
        if len(duplicates) > 1:
            raise RuntimeError(
                "graph_current_not_unique: reconcile current graph revisions "
                "before migration; "
                f"conflicting_ids={duplicates}"
            )
        for index in sa.inspect(bind).get_indexes("graph_revision"):
            if index["name"] != "uq_graph_current":
                continue
            predicate = str(
                index.get("dialect_options", {}).get(f"{bind.dialect.name}_where", "")
            )
            predicate = "".join(predicate.lower().split()).strip("()")
            expected = "is_current=1" if bind.dialect.name == "sqlite" else "is_current"
            if (
                not index["unique"]
                or index["column_names"] != ["is_current"]
                or predicate != expected
            ):
                raise RuntimeError(
                    "graph_current_index_mismatch: inspect uq_graph_current "
                    "before migration"
                )
            return
    op.create_index(
        "uq_graph_current",
        "graph_revision",
        ["is_current"],
        unique=True,
        sqlite_where=sa.text("is_current = 1"),
        postgresql_where=sa.text("is_current"),
    )


def downgrade() -> None:
    op.drop_index("uq_graph_current", table_name="graph_revision")
