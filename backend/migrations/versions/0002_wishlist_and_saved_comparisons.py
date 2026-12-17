"""Add wishlist_items and saved_comparisons tables

Revision ID: 0002_wishlist_saved_cmp
Revises: 0001_initial_schema
Create Date: 2026-12-18
"""

from alembic import op
import sqlalchemy as sa

revision = "0002_wishlist_saved_cmp"
down_revision = "0001_initial_schema"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    existing_tables = set(sa.inspect(bind).get_table_names())

    if "wishlist_items" not in existing_tables:
        op.create_table(
            "wishlist_items",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=False),
            sa.Column("product_id", sa.String(length=64), nullable=False),
            sa.Column("notes", sa.Text(), nullable=True),
            sa.Column("target_price", sa.Float(), nullable=True),
            sa.Column("alert_triggered", sa.Boolean(), nullable=False, server_default=sa.text("false")),
            sa.Column("triggered_price", sa.Float(), nullable=True),
            sa.Column("alert_triggered_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("last_checked_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
            sa.CheckConstraint("target_price IS NULL OR target_price >= 0", name="check_positive_target_price"),
            sa.ForeignKeyConstraint(["product_id"], ["products.product_id"], ondelete="CASCADE"),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("user_id", "product_id", name="uq_wishlist_user_product"),
        )
        op.create_index("ix_wishlist_items_id", "wishlist_items", ["id"], unique=False)
        op.create_index("ix_wishlist_items_user_id", "wishlist_items", ["user_id"], unique=False)
        op.create_index("ix_wishlist_items_product_id", "wishlist_items", ["product_id"], unique=False)

    if "saved_comparisons" not in existing_tables:
        op.create_table(
            "saved_comparisons",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("comparison_uid", sa.String(length=64), nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=False),
            sa.Column("title", sa.String(length=255), nullable=False),
            sa.Column("product_ids", sa.JSON(), nullable=False),
            sa.Column("notes", sa.Text(), nullable=True),
            sa.Column("comparison_snapshot", sa.JSON(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_saved_comparisons_id", "saved_comparisons", ["id"], unique=False)
        op.create_index("ix_saved_comparisons_comparison_uid", "saved_comparisons", ["comparison_uid"], unique=True)
        op.create_index("ix_saved_comparisons_user_id", "saved_comparisons", ["user_id"], unique=False)


def downgrade() -> None:
    bind = op.get_bind()
    existing_tables = set(sa.inspect(bind).get_table_names())
    if "saved_comparisons" in existing_tables:
        op.drop_table("saved_comparisons")
    if "wishlist_items" in existing_tables:
        op.drop_table("wishlist_items")
