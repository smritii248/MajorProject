"""Persist uploaded listings and their impact estimates."""
from alembic import op
import sqlalchemy as sa

revision = "0002_create_listings"
down_revision = "0001_create_users"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "listings",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("demo_session_id", sa.String(36), nullable=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("garment_type", sa.String(80), nullable=False),
        sa.Column("listing_type", sa.String(20), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("image_digest", sa.String(64), nullable=False),
        sa.Column("image_data", sa.LargeBinary(), nullable=False),
        sa.Column("image_media_type", sa.String(100), nullable=False),
        sa.Column("classification", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("user_id", "image_digest", name="uq_listings_user_image"),
        sa.UniqueConstraint("demo_session_id", "image_digest", name="uq_listings_demo_image"),
    )
    op.create_index("ix_listings_user_id", "listings", ["user_id"])
    op.create_index("ix_listings_demo_session_id", "listings", ["demo_session_id"])


def downgrade():
    op.drop_index("ix_listings_demo_session_id", table_name="listings")
    op.drop_index("ix_listings_user_id", table_name="listings")
    op.drop_table("listings")
