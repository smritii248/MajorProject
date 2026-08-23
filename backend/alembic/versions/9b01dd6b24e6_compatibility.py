"""Restore the existing database migration marker.

This revision was already recorded in the database but its original file was
not present in the project. It intentionally performs no schema changes.
"""
revision = "9b01dd6b24e6"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass