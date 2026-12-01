"""Add finite ownership leases without changing existing task outcomes."""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0026_extraction_task_lease"
down_revision = "0025_graph_current_unique"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("extraction_task", sa.Column("owner_id", sa.String(64)))
    op.add_column(
        "extraction_task", sa.Column("lease_expires_at", sa.DateTime(timezone=True))
    )
    op.create_index("ix_task_lease", "extraction_task", ["status", "lease_expires_at"])


def downgrade() -> None:
    op.drop_index("ix_task_lease", table_name="extraction_task")
    op.drop_column("extraction_task", "lease_expires_at")
    op.drop_column("extraction_task", "owner_id")
