# PARITY.md: web app ↔ mobile app ↔ API

Which web route each mobile screen reproduces, and the endpoints it uses. Keep it updated.

Screens are in `frontend/src/pages`, routes in `frontend/src/routes`, endpoints in `backend/app/routers`
(all under `/api`).

## Alumni

| Web route | Mobile route | Screen | API |
| --- | --- | --- | --- |
| `/login` | `/login` | `auth/LoginScreen` | `POST /api/auth/login` |
| `/register` | `/register` | `auth/RegisterScreen` | `POST /api/auth/register` |
| `/join/:token` | `/join/[token]` (deep link `cdcconnect://join/<token>`) | `auth/RegisterScreen` | `GET /api/invite/{token}`, `POST /api/auth/register` (`invite_token`) |
| – | `/invite` (paste a join link) | `auth/JoinInviteScreen` | – |
| `/home` | `/home` (tab) | `alumni/HomeScreen` | `GET /api/openings`, `GET /api/referrals/mine`, `POST /api/openings/{id}/applications` (resume) |
| `/openings` | `/openings` | `alumni/OpeningsScreen` | `GET /api/openings`, `POST /api/openings/{id}/applications` (resume) |
| `/openings/:id` | `/openings/[id]` | `alumni/OpeningDetailScreen` | `GET /api/openings/{id}`, `GET /api/openings/{id}/applications/me`, `POST /api/openings/{id}/applications` (resume), `DELETE /api/openings/{id}/apply` |
| `/referrals/new` | `/referrals/new` (Post tab) | `alumni/PostReferralScreen` | `POST /api/referrals` |
| `/referrals/:id/edit` | `/referrals/[id]/edit` | `alumni/PostReferralScreen` | `GET`/`PATCH /api/referrals/{id}` |
| `/my-posts` | `/my-posts` (tab) | `alumni/MyPostsScreen` | `GET /api/referrals/mine`, `PATCH`/`DELETE /api/referrals/{id}` |
| `/profile` | `/profile` (tab) | `ProfileScreen` | `PATCH /api/users/me`, `POST /api/users/me/avatar`, `POST /api/users/me/password` |

## CDC

| Web route | Mobile route | Screen | API |
| --- | --- | --- | --- |
| `/cdc` | `/cdc` (Referrals tab) | `cdc/DashboardScreen` | `GET /api/referrals?q=&status=&limit=&offset=`, `GET /api/openings`, `GET /api/alumni/counts` |
| `/cdc/referrals/:id` | `/cdc/referrals/[id]` | `cdc/ReferralDetailScreen` | `GET /api/referrals/{id}` |
| `/cdc/openings` | `/cdc/openings` (tab) | `cdc/CdcOpeningsScreen` | `GET /api/openings?status=` |
| `/cdc/openings/new` | `/cdc/openings/new` | `cdc/OpeningFormScreen` | `POST /api/openings` (with `required_skills`, `shortlist_size`) |
| – | `/cdc/openings/[id]/edit` | `cdc/OpeningFormScreen` | `GET`/`PATCH /api/openings/{id}` (changed fields only) |
| `/cdc/openings/:id/applicants` | `/cdc/openings/[id]/applicants` | `cdc/ApplicantsScreen` | `GET /api/openings/{id}`, `GET .../applicants`, `GET .../applicants/export`, `PATCH`/`DELETE /api/openings/{id}` |
| – | `/cdc/openings/[id]/shortlist` | `cdc/ShortlistScreen` | `GET /api/openings/{id}/shortlist`, `POST /api/openings/{id}/shortlist/rescore` |
| `/cdc/alumni` | `/cdc/alumni` (tab) | `cdc/AlumniScreen` | `GET /api/alumni?status=&q=`, `GET /api/alumni/counts`, `PATCH /api/alumni/{id}/status`, `GET`/`POST`/`DELETE /api/invite` |
| `/cdc/profile` | `/cdc/profile` | `ProfileScreen` | `PATCH /api/users/me`, `POST /api/users/me/avatar`, `POST /api/users/me/password` |

## Mobile differences

- **Scan post** uses on-device OCR (`expo-text-extractor`: ML Kit / Apple Vision) instead of tesseract.js, with the
  same `parseJobText`. It needs a development or store build; Expo Go shows a message instead.
- **CSV export** writes the file to the cache and opens the share sheet (`expo-file-system` + `expo-sharing`).
- **Invite link** can also be shared through the share sheet. It points at `EXPO_PUBLIC_WEB_URL` when set.
- **Pending alumni** see a full "awaiting verification" card on the Post screen (web: a disabled form), and
  "Check again" re-reads the account.
- **Edit opening** (`PATCH /api/openings/{id}`) has a form here; the date rules apply only when a date changes.
- **Language**: the mobile app is English only. The web app's English/Tamil switch has no mobile equivalent.
- **CDC dashboard** pages referrals 50 at a time with "Load more".
- **AI resume shortlisting** is mobile only for now. Alumni apply with a PDF resume
  (`POST /api/openings/{id}/applications`, multipart field `resume`); the web app still uses the one-tap
  `POST /api/openings/{id}/apply`, which still works and stores the application as `no_resume` (not scored).
  The web app has no skills / shortlist-size fields and no Shortlist page yet. Both apps read the new
  `required_skills` and `shortlist_size` fields on openings, so nothing breaks there.
