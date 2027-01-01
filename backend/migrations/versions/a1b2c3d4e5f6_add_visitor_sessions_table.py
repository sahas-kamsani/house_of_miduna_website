"""Add visitor_sessions table for visitor and logged-in user tracking

Revision ID: a1b2c3d4e5f6
Revises: 747552805055
Create Date: 2027-01-01 21:30:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "a1b2c3d4e5f6"
down_revision = "747552805055"
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "visitor_sessions" in inspector.get_table_names():
        return
    op.create_table(
        "visitor_sessions",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("session_id", sa.String(length=120), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("ip_address", sa.String(length=64), nullable=True),
        sa.Column("user_agent", sa.String(length=500), nullable=True),
        sa.Column("device_type", sa.String(length=32), nullable=True),
        sa.Column("browser", sa.String(length=64), nullable=True),
        sa.Column("os_name", sa.String(length=64), nullable=True),
        sa.Column("referrer", sa.String(length=500), nullable=True),
        sa.Column("source", sa.String(length=80), nullable=True),
        sa.Column("utm_source", sa.String(length=80), nullable=True),
        sa.Column("landing_path", sa.String(length=255), nullable=True),
        sa.Column("last_path", sa.String(length=255), nullable=True),
        sa.Column("page_views", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("first_seen_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_seen_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("session_id"),
    )
    op.create_index("ix_visitor_sessions_session_id", "visitor_sessions", ["session_id"], unique=True)
    op.create_index("ix_visitor_sessions_user_id", "visitor_sessions", ["user_id"], unique=False)
    op.create_index("ix_visitor_sessions_last_seen_at", "visitor_sessions", ["last_seen_at"], unique=False)


def downgrade():
    op.drop_index("ix_visitor_sessions_last_seen_at", table_name="visitor_sessions")
    op.drop_index("ix_visitor_sessions_user_id", table_name="visitor_sessions")
    op.drop_index("ix_visitor_sessions_session_id", table_name="visitor_sessions")
    op.drop_table("visitor_sessions")
