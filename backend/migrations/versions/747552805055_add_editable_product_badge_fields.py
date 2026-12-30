"""Add editable product badge fields

Revision ID: 747552805055
Revises: 868d820f8cb6
Create Date: 2026-12-30 18:13:12.608147

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '747552805055'
down_revision = '868d820f8cb6'
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_cols = {c['name'] for c in inspector.get_columns('products')}

    with op.batch_alter_table('products', schema=None) as batch_op:
        if 'show_discount_badge' not in existing_cols:
            batch_op.add_column(
                sa.Column('show_discount_badge', sa.Boolean(), nullable=False, server_default=sa.true())
            )
        if 'discount_badge_text' not in existing_cols:
            batch_op.add_column(
                sa.Column('discount_badge_text', sa.String(length=60), nullable=True)
            )
        if 'custom_badges_json' not in existing_cols:
            batch_op.add_column(
                sa.Column('custom_badges_json', sa.JSON(), nullable=False, server_default=sa.text("'[]'"))
            )


def downgrade():
    with op.batch_alter_table('products', schema=None) as batch_op:
        batch_op.drop_column('custom_badges_json')
        batch_op.drop_column('discount_badge_text')
        batch_op.drop_column('show_discount_badge')
