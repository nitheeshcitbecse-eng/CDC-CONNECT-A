import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app import __version__
from app.config import settings
from app.core.keep_awake import start_keep_awake
from app.core.llm import log_llm_config
from app.core.migrations import run_migrations
from app.database import SessionLocal, engine, warm_pool
from app.middleware import setup_middleware
from app.routers import alumni, applications, auth, health, invites, openings, referrals, users
from app.services.resume_scoring import recover_interrupted_scoring
from app.services.seed_service import ensure_cdc_admin, seed_demo

logging.basicConfig(
    level=settings.LOG_LEVEL.upper(),
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
log = logging.getLogger("cdc_connect")

API_PREFIX = "/api"


@asynccontextmanager
async def lifespan(_: FastAPI):
    if settings.AUTO_MIGRATE:
        run_migrations(engine)
    with SessionLocal() as db:
        ensure_cdc_admin(db)
        if settings.SEED_DEMO:
            seed_demo(db)
        # A restart kills in-flight resume scoring: let the CDC retry it.
        recovered = recover_interrupted_scoring(db)
        if recovered:
            log.warning("Marked %d interrupted resume scoring(s) as failed; the CDC can retry them", recovered)
    log_llm_config()
    warm_pool()
    keep_awake_task = start_keep_awake()
    log.info("%s API v%s started (%s)", settings.APP_NAME, __version__, settings.ENV)
    yield
    if keep_awake_task:
        keep_awake_task.cancel()


def create_app() -> FastAPI:
    app = FastAPI(
        title=f"{settings.APP_NAME} API",
        version=__version__,
        description="Alumni referrals and CDC openings for " + settings.COLLEGE_NAME,
        lifespan=lifespan,
        docs_url=None if settings.is_production else "/docs",
        redoc_url=None,
        openapi_url=None if settings.is_production else "/openapi.json",
    )
    setup_middleware(app)

    for router in (
        health.router,
        auth.router,
        users.router,
        referrals.router,
        openings.router,
        applications.router,
        alumni.router,
        invites.router,
    ):
        app.include_router(router, prefix=API_PREFIX)

    # Profile photos. Saved as <user id>-<random>.<png|jpg|webp> after a content check.
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

    @app.get("/", include_in_schema=False)
    def root():
        return {
            "app": settings.APP_NAME,
            "version": __version__,
            "docs": None if settings.is_production else "/docs",
            "health": f"{API_PREFIX}/health",
        }

    return app


app = create_app()
