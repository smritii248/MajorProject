"""Database sessions for the existing development demo mode.

Use the configured database when available. Otherwise persist demo listings in
the project directory so local development does not require PostgreSQL.
"""
import os
from functools import lru_cache
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from authentication.models import Base
from listing_models import Listing
from marketplace_models import MarketplaceDetails, SellerProfile


@lru_cache(maxsize=1)
def local_demo_session_factory():
    database_path = Path(__file__).resolve().parent / "ecothread_demo.sqlite3"
    engine = create_engine(f"sqlite:///{database_path.as_posix()}", connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine, tables=[Base.metadata.tables["users"], Listing.__table__,
                                           MarketplaceDetails.__table__, SellerProfile.__table__])
    return sessionmaker(bind=engine, autocommit=False, autoflush=False)


def get_demo_db():
    if os.getenv("DATABASE_URL"):
        from authentication.database import get_db
        yield from get_db()
        return
    with local_demo_session_factory()() as db:
        yield db
