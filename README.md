# CDC Connect

The alumni-referral and placement app of the college's Career Development Cell (CDC).

- **Alumni** register (or join through a CDC invite link), see CDC openings for their batch and apply, and post
  referrals from their company. A new account stays *pending* until the CDC verifies it.
- **The CDC** verifies alumni, posts hiring drives, interviews and internships, sees and exports applicants (CSV),
  and sees every referral with the alumnus's contact details.

| Folder | What it is |
| --- | --- |
| [`frontend/`](frontend/) | Mobile app: Expo SDK 58, React Native, JavaScript, Expo Router. English only. |
| [`backend/`](backend/) | API: FastAPI, SQLAlchemy 2, Alembic, PostgreSQL. JWT auth with two roles (`alumni`, `cdc`). |
| `docker-compose.yml` | PostgreSQL + the backend, for local development. |
| [`PARITY.md`](PARITY.md) | Web route ↔ mobile screen ↔ API endpoint. |

## Quick start

### 1. Backend

With Docker (PostgreSQL included):

```bash
cp backend/.env.example backend/.env      # optional; set SEED_DEMO=true for sample data
docker compose up --build
```

The API is on <http://localhost:8000> (interactive docs at `/docs`, health at `/api/health`). The database is
published on `localhost:5433` (change with `DB_PORT`).

Without Docker (Python 3.12, and a PostgreSQL you point `DATABASE_URL` at):

```bash
cd backend
python -m venv .venv
.venv/Scripts/activate            # Windows;  source .venv/bin/activate  on macOS/Linux
pip install -r requirements.txt
cp .env.example .env              # then edit DATABASE_URL and JWT_SECRET
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

On startup the backend applies pending migrations and, the first time only, creates the CDC admin account from
`CDC_ADMIN_EMAIL` / `CDC_ADMIN_PASSWORD` (after that, change them in the app). With `SEED_DEMO=true` it also loads sample alumni (password `Alumni@123`), referrals and
openings.

### 2. Mobile app

```bash
cd frontend
npm install
cp .env.example .env              # EXPO_PUBLIC_API_URL=http://<your computer's LAN IP>:8000
npx expo start
```

Open it in Expo Go or a development build (scanning job posts needs a development build); see
[`frontend/README.md`](frontend/README.md).

## Tests and checks

```bash
cd backend  && pytest && ruff check .
cd frontend && npm test && npm run lint && npx expo-doctor
```

Backend tests use a throwaway SQLite database and never touch `DATABASE_URL`. To run them on PostgreSQL, set
`TEST_DATABASE_URL` to a scratch database (its tables are dropped).

## Backend layout

| Path | What goes there |
| --- | --- |
| `app/main.py` | Builds the app: middleware, routers under `/api`, profile photos at `/uploads/avatars/` (from the database), startup (migrations, admin, demo data). |
| `app/config.py` | Settings from the environment / `.env` (see `.env.example`). Refuses a weak `JWT_SECRET` in production. |
| `app/database.py` | Engine, sessions (GET requests use a cheaper autocommit session), `Base`. |
| `app/deps.py` | `CurrentUser`, `CdcUser`, `AlumniUser`, `VerifiedAlumni` dependencies. |
| `app/routers/` | Thin HTTP layer: auth, users, referrals, openings, alumni, invite, health. |
| `app/services/` | Business rules, one module per area, plus seeding. |
| `app/models/` | SQLAlchemy models: User, Referral, Opening, Application, InviteLink. |
| `app/schemas/` | Pydantic request/response models (inputs are trimmed and validated here). |
| `app/middleware/` | Error handlers (`{"error": {"code", "message"}}`), CORS, request id + access log, security headers. |
| `app/core/` | Errors, password hashing and JWTs, running migrations, keep-awake pinger. |
| `app/utils/` | Pure helpers: text cleaning, CSV export, image type detection, serializers. |
| `migrations/` | Alembic. `alembic upgrade head` / `alembic revision --autogenerate -m "..."`. |
| `scripts/` | `python -m scripts.seed_demo`, `python -m scripts.seed_sample`, `python -m scripts.reset_db --yes` (dev only). |
| `tests/` | pytest. |

## API at a glance

All endpoints are under `/api`. Errors are `{"error": {"code": "...", "message": "..."}}`; the message is
written to be shown to people.

| Area | Endpoints |
| --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login` (`identifier` = email or roll number), `GET /auth/me` |
| Profile | `PATCH /users/me`, `POST /users/me/password`, `POST /users/me/avatar` (PNG/JPEG/WebP, max 2 MB) |
| Referrals | `POST /referrals`, `GET /referrals/mine`, `GET /referrals` (CDC; `q`, `status`, `limit`, `offset`, `X-Total-Count`), `GET`/`PATCH`/`DELETE /referrals/{id}` |
| Openings | `GET`/`POST /openings`, `GET`/`PATCH`/`DELETE /openings/{id}`, `POST`/`DELETE /openings/{id}/apply`, `GET /openings/{id}/applicants`, `GET /openings/{id}/applicants/export` (CSV) |
| Alumni (CDC) | `GET /alumni?status=&q=`, `GET /alumni/counts`, `PATCH /alumni/{id}/status` |
| Invite link | `GET`/`POST`/`DELETE /invite` (CDC), `GET /invite/{token}` (public check) |
| Health | `GET /health` |

## Deploying the backend

Any host that runs a Docker image or Python works (Render, Railway, Fly.io, a VM). Set at least `ENV=production`,
`DATABASE_URL`, a random `JWT_SECRET` (32+ characters), `CDC_ADMIN_EMAIL`/`CDC_ADMIN_PASSWORD` and
`CORS_ORIGINS` (browser origins only). `TIMEZONE` (default `Asia/Kolkata`) decides when apply-by dates pass,
whatever time zone the host runs in. Profile photos are stored in the database, so the host needs no persistent
disk. On a database that isn't on the same computer, the server refuses to start without `JWT_SECRET`, and won't
create the CDC account with the example password `ChangeMe@123`.
Then set the mobile app's `EXPO_PUBLIC_API_URL` to the HTTPS host.
