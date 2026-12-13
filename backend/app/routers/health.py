from fastapi import APIRouter
from sqlalchemy import text

from app import __version__
from app.config import settings
from app.deps import DbSession

router = APIRouter(tags=["health"])


@router.get("/health")
def health(db: DbSession):
    db.execute(text("SELECT 1"))
    return {"status": "ok", "app": settings.APP_NAME, "version": __version__}