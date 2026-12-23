"""Store published listing details and seller contact information."""
from alembic import op
import sqlalchemy as sa

revision = "0003_marketplace_details"
down_revision = "0002_create_listings"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "marketplace_details",
        sa.Column("listing_id", sa.Integer(), sa.ForeignKey("listings.id"), primary_key=True),
        sa.Column("category", sa.String(80), nullable=False),
        sa.Column("size", sa.String(40), nullable=False),
        sa.Column("condition", sa.String(40), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("price", sa.Numeric(12, 2), nullable=False),
        sa.Column("published_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_table(
        "seller_profiles",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("demo_session_id", sa.String(36), nullable=True),
        sa.Column("display_name", sa.String(100), nullable=False),
        sa.Column("location", sa.String(160), nullable=False),
        sa.Column("phone", sa.String(40), nullable=False),
        sa.UniqueConstraint("user_id", name="uq_seller_profiles_user"),
        sa.UniqueConstraint("demo_session_id", name="uq_seller_profiles_demo"),
    )


def downgrade():
    op.drop_table("seller_profiles")
    op.drop_table("marketplace_details")
