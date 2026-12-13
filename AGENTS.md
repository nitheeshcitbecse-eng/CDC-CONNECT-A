# AGENTS.md: working on CDC Connect

Two apps in one repo. Read the one for the folder you change:

- `frontend/`: the Expo mobile app. Its rules are in [`frontend/AGENTS.md`](frontend/AGENTS.md).
- `backend/`: the FastAPI API, below.

The mobile app and the web app (`../CDC-CONNECT_W/frontend`) use the same API. Don't change a request or response
shape without changing every client. Record route ↔ screen ↔ endpoint changes in [`PARITY.md`](PARITY.md).

## Backend commands (from `backend/`, with the venv active)

```bash
pip install -r requirements.txt
uvicorn app.main:app --reload
pytest                                         # SQLite; never touches DATABASE_URL
ruff check .
alembic revision --autogenerate -m "message"   # after changing a model; review the file it writes
alembic upgrade head                           # the app also does this on startup (AUTO_MIGRATE)
```

Run `pytest` and `ruff check .` before you finish.

## Backend rules

- Routers (`app/routers`) are thin: parse, call a service, serialize. Business rules live in `app/services`.
- Raise `BadRequest`/`Forbidden`/`NotFound`/`Conflict` from `app/core/errors.py`. The message reaches people as
  is, so write a clear sentence. Every error leaves the API as `{"error": {"code", "message"}}`.
- Role checks are dependencies (`CdcUser`, `AlumniUser`, `VerifiedAlumni` in `app/deps.py`), not `if` statements
  in routes. Alumni only ever see their own referrals: another alumnus's is a 404, not a 403.
- Input validation and trimming are in `app/schemas` (`clean_text`). Dates are `YYYY-MM-DD`.
- A model change needs an Alembic migration in `migrations/versions`; `tests/test_migrations.py` fails when the
  migrations and models disagree.
- Never read or commit `.env` files. Settings go in `app/config.py` with a line in `.env.example`.
- Text that people typed and that ends up in a CSV goes through `safe_cell` (formula injection).
