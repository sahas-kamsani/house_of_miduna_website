"""Add Myntra-style customer profile fields to users table

Revision ID: b2c3d4e5f6a7
Revises: a1b2c3d4e5f6
Create Date: 2027-01-01 22:05:00.000000

"""
from alembic import op
import sqlalchemy as sa


revision = "b2c3d4e5f6a7"
down_revision = "a1b2c3d4e5f6"
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing = {c["name"] for c in inspector.get_columns("users")}

    for col_name, col_type in [
        ("alternate_phone", sa.String(length=32)),
        ("gender", sa.String(length=24)),
        ("date_of_birth", sa.String(length=16)),
        ("location", sa.String(length=120)),
        ("preferred_size", sa.String(length=24)),
    ]:
        if col_name not in existing:
            op.add_column("users", sa.Column(col_name, col_type, nullable=True))


def downgrade():
    for col_name in ["preferred_size", "location", "date_of_birth", "gender", "alternate_phone"]:
        op.drop_column("users", col_name)
