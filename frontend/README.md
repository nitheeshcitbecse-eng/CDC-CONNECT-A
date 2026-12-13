# CDC Connect (mobile)

The mobile app for CDC Connect, the alumni-referral and placement app of the college's Career Development Cell.
It has the same features, screens and design as the web app (`CDC-CONNECT_W/frontend`) and talks to the
FastAPI backend in `../backend` (same API as the web app's backend).

- **Alumni** see CDC openings for their batch and apply, and post referrals from their company.
- **CDC** verifies alumni, posts openings, sees and exports applicants, and sees every referral.

Expo SDK 58 · React Native · JavaScript · Expo Router.

## Setup

```bash
npm install
cp .env.example .env      # then set EXPO_PUBLIC_API_URL
npx expo start
```

| Variable | What it is |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | Backend host **without** `/api`, e.g. `https://cdc-connect-api.onrender.com`. On a phone, `localhost` is the phone: use your computer's LAN IP (`http://192.168.1.20:8000`). |
| `EXPO_PUBLIC_WEB_URL` | Optional. The deployed web app. Invite links the CDC shares become `https://<web>/join/<token>`; without it they use the app link `cdcconnect://join/<token>`. |
| `EXPO_PUBLIC_COLLEGE_NAME` | Shown on the sign-in screen. |

`EXPO_PUBLIC_*` values are baked in when the bundle is built: restart `expo start` after changing `.env`.

### Expo Go or a development build?

Everything works in Expo Go **except "Scan post"** (reading a job-post photo). Text recognition runs on the device
(ML Kit on Android, Apple Vision on iOS, through `expo-text-extractor`), which is native code Expo Go doesn't include.
In Expo Go the button explains this instead of failing. For scanning, use a development build:

```bash
npx expo run:android          # or: npx expo run:ios (macOS)
# or in the cloud: npx eas-cli@latest build --profile development
```

A plain-`http://` backend works in development. Release builds need HTTPS (or allowing cleartext traffic with
`expo-build-properties`).

## Scripts

```bash
npm test          # unit + navigation tests (Jest, jest-expo)
npm run lint      # ESLint (eslint-config-expo)
npm run doctor    # expo-doctor dependency checks
```

## How it is put together

| Folder | What goes there |
| --- | --- |
| `src/App.js` | The app root: providers (toast, auth), fonts, splash screen and the role guards. |
| `src/routes` | Routes (Expo Router, set as the router root in `app.json`). Thin files that render a page. `_layout.js` files are navigators; the root one re-exports `App.js`. |
| `src/pages` | One file per screen: `auth/`, `alumni/`, `cdc/`, plus the shared `ProfileScreen`. |
| `src/layouts` | Navigator helpers: `RoleGate` (role check per group) and the tab bar options. |
| `src/components` | Reusable UI: Button, Badge, Avatar, ChipSelect, Segmented, form fields, cards, feedback states, screen layout. No API calls. |
| `src/api` | `client.js` (JWT, errors, 401 sign-out, timeout) and one file per backend resource. |
| `src/hooks` | `useAsync` (loading with the request race guard), `useApply`, `usePendingCheck`. |
| `src/context` | `AuthContext` (session, role) and `ToastContext`. |
| `src/utils` | Pure helpers: `strings.js` (all the app's text, read with `t()`), formatting, validation, constants, secure storage, CSV sharing, the request tracker, and `ocr/` (job-post scanning and the text parser shared with the web app). |
| `src/assets` | App icon, splash and Android adaptive icons. |
| `src/theme.js` | Colors, radii, fonts, shadows. |
| `src/__tests__` | Jest tests. |

**Sessions and roles.** The JWT and the last user are kept in the OS keystore (`expo-secure-store`). The root
layout (`src/App.js`) uses `Stack.Protected` guards: signed-out users only reach `(auth)`, alumni only
`(alumni)`, the CDC only `cdc/`. Every group layout also checks the role (`RoleGate`). A 401, or the CDC rejecting
the account, signs the user out. Opening the app again refreshes the account, so a pending alumnus sees their
verification without signing in again.

**Navigation.** Alumni tabs: Home, Post, My posts, Profile. CDC tabs: Referrals (dashboard), Openings, Alumni;
Profile is in the dashboard header. Detail and form screens are pushed over the tabs with a back button.
`/join/<token>` opens registration with an invite (deep link: `cdcconnect://join/<token>`); "Have an invite link?"
on the sign-in screen accepts a pasted link.

**Request races.** `useAsync` only lets the newest request update the screen (`utils/requestTracker.js`), and the
Alumni list also remembers which tab it was loaded for. A slow response can never show a pending alumnus under
"Verified".
