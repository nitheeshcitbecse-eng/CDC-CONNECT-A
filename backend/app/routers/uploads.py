from fastapi import APIRouter, Response
from fastapi.concurrency import run_in_threadpool

from app.core.errors import NotFound
from app.deps import DbSession
from app.services import auth_service

# Served at the root (no /api prefix), the address profile photos have always had.
router = APIRouter(prefix="/uploads", include_in_schema=False)


@router.get("/avatars/{filename}")
async def avatar(filename: str, db: DbSession):
    found = await run_in_threadpool(auth_service.avatar_file, db, filename)
    if found is None:
        raise NotFound("Photo not found.")
    data, media_type = found
    # Each upload gets a new file name, so a photo never changes under its address.
    return Response(
        content=data,
        media_type=media_type,
        headers={"Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff"},
    )
