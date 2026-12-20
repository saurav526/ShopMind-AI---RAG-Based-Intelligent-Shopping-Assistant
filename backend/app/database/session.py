"""SQLAlchemy database engine and session factory with PostgreSQL primary and SQLite fallback."""

#  this module explain the SQLAlchemy database engine and session factory setup for the ShopMind AI application. It establishes a connection to a PostgreSQL database as the primary data store, with an optional fallback to SQLite if PostgreSQL is unavailable. The module defines a declarative base class for ORM models, configures the database engine with connection pooling and foreign key support, and provides a session generator for database interactions within FastAPI endpoints.

from pathlib import Path
from typing import Generator
from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import DATA_DIR, IS_VERCEL, WRITABLE_DATA_DIR, logger, settings

try:
    WRITABLE_DATA_DIR.mkdir(parents=True, exist_ok=True)
    if not IS_VERCEL:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
except OSError:
    pass


class Base(DeclarativeBase):
    pass


def _build_engine():
    db_url = settings.normalized_database_url
    if db_url.startswith("postgresql"):
        try:
            pool_size = 3 if IS_VERCEL else 10
            max_overflow = 5 if IS_VERCEL else 20
            eng = create_engine(
                db_url,
                pool_pre_ping=True,
                pool_size=pool_size,
                max_overflow=max_overflow,
                connect_args={"connect_timeout": 5},
            )
            with eng.connect() as conn:
                pass
            logger.info("Connected to PostgreSQL database successfully.")
            return eng
        except Exception as exc:
            if settings.USE_SQLITE_FALLBACK:
                fallback_url = settings.SQLITE_FALLBACK_URL
                tmp_prefix = f"sqlite:///{WRITABLE_DATA_DIR.as_posix()}"
                if IS_VERCEL and fallback_url.startswith("sqlite:///") and not fallback_url.startswith(tmp_prefix):
                    fallback_url = f"sqlite:///{(WRITABLE_DATA_DIR / 'shopmind.db').as_posix()}"
                logger.warning(
                    f"PostgreSQL connection unavailable ({exc}); falling back to SQLite at {fallback_url}"
                )
                db_url = fallback_url
            else:
                raise
    connect_args = {"check_same_thread": False} if db_url.startswith("sqlite") else {}
    eng = create_engine(db_url, connect_args=connect_args, pool_pre_ping=True)
    if db_url.startswith("sqlite"):
        @event.listens_for(eng, "connect")
        def _set_sqlite_pragma(dbapi_connection, connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()
    return eng


engine = _build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
