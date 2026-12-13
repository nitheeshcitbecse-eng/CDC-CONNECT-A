from fastapi import FastAPI

from app.middleware.cors import add_cors
from app.middleware.error_handlers import UnhandledErrorMiddleware, register_exception_handlers
from app.middleware.request_context import RequestContextMiddleware
from app.middleware.security_headers import SecurityHeadersMiddleware


def setup_middleware(app: FastAPI) -> None:
    """Order matters: the middleware added last runs first on the way in."""
    register_exception_handlers(app)
    # Innermost, so even a crash's 500 gets the security, CORS and request id headers.
    app.add_middleware(UnhandledErrorMiddleware)
    app.add_middleware(SecurityHeadersMiddleware)
    add_cors(app)
    app.add_middleware(RequestContextMiddleware)


__all__ = ["setup_middleware"]
