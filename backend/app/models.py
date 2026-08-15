from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Float
from sqlalchemy.sql import func

from .database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Listing(Base):
    __tablename__ = "listings"

    id = Column(Integer, primary_key=True, index=True)

    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    garment_type = Column(String, nullable=False)
    fabric_type = Column(String, nullable=True)
    action = Column(String, nullable=False)
    price = Column(Float, nullable=True)
    status = Column(String, default="active", nullable=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now())