from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.middleware.request_context import REQUEST_ID_HEADER


def add_cors(app: FastAPI) -> None:
    """Browser clients only (web app, Expo web). The native app is not subject to CORS."""
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        # The apps read these: the referral total for paging and the CSV file name.
        expose_headers=["X-Total-Count", "Content-Disposition", REQUEST_ID_HEADER],
    )
