"""Every error leaves the API as {"error": {"code", "message"}}, whatever raised it."""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.errors import AppError, error_body

log = logging.getLogger(__name__)


def _validation_message(exc: RequestValidationError) -> str:
    """One readable sentence for the first invalid field, e.g. "Password: String should have..."."""
    errors = exc.errors()
    if not errors:
        return "Some fields are invalid."
    first = errors[0]
    field = next((str(part) for part in reversed(first.get("loc", ())) if isinstance(part, str)), "")
    message = str(first.get("msg", "is invalid")).removeprefix("Value error, ")
    if field and field != "body":
        return f"{field.replace('_', ' ').capitalize()}: {message}"
    return message


_SERVER_ERROR = error_body("server_error", "Something went wrong. Please try again.")


class UnhandledErrorMiddleware:
    """Turns an unexpected exception into the JSON 500, inside the other middleware.

    Starlette sends the Exception handler's response from its outermost layer, past CORS,
    the request id and the security headers. A browser then hides the 500 behind a CORS
    error ("can't reach the server"). Added innermost, this answers before those layers.
    """

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        started = False

        async def track_start(message: Message) -> None:
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
            await send(message)

        try:
            await self.app(scope, receive, track_start)
        except Exception as exc:
            if started:  # too late for a clean error response
                raise
            request_id = scope.get("state", {}).get("request_id")
            log.exception("Unhandled error on %s %s (id=%s): %s", scope["method"], scope["path"], request_id, exc)
            await JSONResponse(status_code=500, content=_SERVER_ERROR)(scope, receive, send)


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def handle_app_error(_: Request, exc: AppError):
        return JSONResponse(status_code=exc.status_code, content=error_body(exc.code, exc.message))

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(_: Request, exc: RequestValidationError):
        details = [
            {"field": ".".join(str(p) for p in err.get("loc", ())), "message": err.get("msg")}
            for err in exc.errors()
        ]
        return JSONResponse(
            status_code=422,
            content=error_body("validation_error", _validation_message(exc), details),
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_error(_: Request, exc: StarletteHTTPException):
        message = exc.detail if isinstance(exc.detail, str) else "Request failed."
        return JSONResponse(
            status_code=exc.status_code,
            content=error_body("http_error", message),
            headers=getattr(exc, "headers", None),
        )

    @app.exception_handler(Exception)
    async def handle_unexpected(request: Request, exc: Exception):
        log.exception("Unhandled error on %s %s: %s", request.method, request.url.path, exc)
        # Backstop only: UnhandledErrorMiddleware answers first.
        return JSONResponse(status_code=500, content=_SERVER_ERROR)
