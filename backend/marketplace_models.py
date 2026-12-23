from datetime import datetime
from decimal import Decimal

from sqlalchemy import DateTime, ForeignKey, Numeric, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, backref, mapped_column, relationship

from authentication.models import Base
from listing_models import Listing


class MarketplaceDetails(Base):
    __tablename__ = "marketplace_details"

    listing_id: Mapped[int] = mapped_column(ForeignKey("listings.id"), primary_key=True)
    category: Mapped[str] = mapped_column(String(80), nullable=False)
    size: Mapped[str] = mapped_column(String(40), nullable=False)
    condition: Mapped[str] = mapped_column(String(40), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    published_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    listing: Mapped[Listing] = relationship(backref=backref("marketplace_details", uselist=False))


class SellerProfile(Base):
    __tablename__ = "seller_profiles"
    __table_args__ = (
        UniqueConstraint("user_id", name="uq_seller_profiles_user"),
        UniqueConstraint("demo_session_id", name="uq_seller_profiles_demo"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    demo_session_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    display_name: Mapped[str] = mapped_column(String(100), nullable=False, default="")
    location: Mapped[str] = mapped_column(String(160), nullable=False, default="")
    phone: Mapped[str] = mapped_column(String(40), nullable=False, default="")
