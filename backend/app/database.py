import logging
import time
from collections.abc import Generator
from concurrent.futures import ThreadPoolExecutor

from fastapi import Request
from sqlalchemy import create_engine, event, exc
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings

log = logging.getLogger(__name__)

POOL_SIZE = 5
# A pooled connection idle longer than this is pinged before use, so one the database
# dropped (e.g. a serverless Postgres suspending an idle compute) is replaced instead of
# failing the request. Busy connections skip the ping: each ping is a network round trip.
PING_IF_IDLE_SECONDS = 60


def _engine_options(url: str) -> dict:
    if url.startswith("sqlite"):
        return {"connect_args": {"check_same_thread": False}}
    return {"pool_size": POOL_SIZE, "max_overflow": 10, "pool_recycle": 1800}


engine = create_engine(settings.DATABASE_URL, **_engine_options(settings.DATABASE_URL))

# Reads run in autocommit: psycopg then skips the BEGIN before the first query and the
# ROLLBACK when the connection goes back to the pool, two round trips per request.
read_engine = engine.execution_options(isolation_level="AUTOCOMMIT")

SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
ReadSessionLocal = sessionmaker(bind=read_engine, autoflush=False, expire_on_commit=False)


@event.listens_for(engine, "checkin")
def _remember_checkin(_dbapi_connection, connection_record):
    connection_record.info["checked_in_at"] = time.monotonic()


@event.listens_for(engine, "checkout")
def _ping_if_idle(dbapi_connection, connection_record, _connection_proxy):
    checked_in_at = connection_record.info.get("checked_in_at")
    if checked_in_at is None or time.monotonic() - checked_in_at < PING_IF_IDLE_SECONDS:
        return
    autocommit = getattr(dbapi_connection, "autocommit", None)
    try:
        if autocommit is False:
            dbapi_connection.autocommit = True  # ping without opening a transaction
        cursor = dbapi_connection.cursor()
        try:
            cursor.execute("SELECT 1")
        finally:
            cursor.close()
    except Exception as error:
        # The pool discards this connection and checks out a fresh one.
        raise exc.DisconnectionError() from error
    finally:
        if autocommit is False:
            try:
                dbapi_connection.autocommit = False
            except Exception:
                pass


def warm_pool(size: int = 3) -> None:
    """Open connections ahead of time so the first requests don't pay the slow connect."""
    if engine.dialect.name == "sqlite":
        return
    try:
        with ThreadPoolExecutor(max_workers=size) as pool:
            connections = list(pool.map(lambda _: engine.connect(), range(size)))
        for connection in connections:
            connection.close()  # back to the pool, still open
    except Exception as error:  # never block startup on this
        log.warning("Could not pre-open database connections: %s", error)


class Base(DeclarativeBase):
    pass


def get_db(request: Request) -> Generator[Session, None, None]:
    # GET endpoints only read, so they use the cheaper autocommit session.
    factory = ReadSessionLocal if request.method in ("GET", "HEAD") else SessionLocal
    db = factory()
    try:
        yield db
    finally:
        db.close()
