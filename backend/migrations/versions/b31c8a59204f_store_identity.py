"""Pin Google identities, revoke sessions, keep private CRM notes and deduplicate purchases."""
from alembic import op
import sqlalchemy as sa

revision = "b31c8a59204f"
down_revision = "747552805055"
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table("users") as batch:
        batch.add_column(sa.Column("google_subject", sa.String(255)))
        batch.create_unique_constraint("uq_users_google_subject", ["google_subject"])
        batch.add_column(sa.Column("session_version", sa.Integer(), nullable=False, server_default="0"))
        batch.add_column(sa.Column("crm_notes", sa.Text()))
    with op.batch_alter_table("orders") as batch:
        batch.add_column(sa.Column("checkout_key", sa.String(100)))
        batch.create_unique_constraint("uq_orders_checkout_key", ["checkout_key"])


def downgrade():
    with op.batch_alter_table("orders") as batch:
        batch.drop_constraint("uq_orders_checkout_key", type_="unique")
        batch.drop_column("checkout_key")
    with op.batch_alter_table("users") as batch:
        batch.drop_constraint("uq_users_google_subject", type_="unique")
        for name in ("google_subject", "session_version", "crm_notes"):
            batch.drop_column(name)
