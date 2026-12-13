# AGENTS.md: working on the CDC Connect mobile app

Expo SDK 58, React Native, **JavaScript** (no TypeScript), Expo Router. Mirrors the web app in
`../../CDC-CONNECT_W/frontend`: same features, screens, strings and design. Keep the two in step.
The API is `../backend` (FastAPI); see the root `AGENTS.md`.

## Expo has changed: do not trust your training data

Expo ships breaking changes every SDK release. Before using an Expo or React Native API, check the installed
package's types in `node_modules/<pkg>/build/*.d.ts` or the versioned docs at
`https://docs.expo.dev/versions/v58.0.0/`. Examples already in use: `expo-file-system` is the `File`/`Paths`
API (not `writeAsStringAsync`), `expo-image-manipulator` is `ImageManipulator.manipulate(...).renderAsync()`,
`@testing-library/react-native` v14 has an async `renderHook`.

## Commands

```bash
npx expo install <package>   # always, instead of npm install <package>: picks SDK-compatible versions
npx expo start
npm test                     # Jest
npm run lint                 # ESLint
npx expo-doctor
```

Run `npm test` and `npm run lint` before you finish.

## Rules

- Routes live in `src/routes` (the router root, set in `app.json`) and only render a page from `src/pages`.
  Navigators are `_layout.js` files; the root one re-exports `src/App.js` (providers and role guards).
- Folders: HTTP in `src/api` (`client.js` + one file per resource), hooks in `src/hooks`, navigator helpers in
  `src/layouts`, pure helpers in `src/utils`, images in `src/assets`.
- Role guards: the root `Stack.Protected` guards plus `RoleGate` in each group layout. A new authed screen goes
  inside `(alumni)` or `cdc/`, never at the root.
- Colors, radii, fonts: `src/theme.js` only. Fonts are one family per weight (`fonts.semibold`), never `fontWeight`.
- The app is English only. User-visible text lives in `src/utils/strings.js` and is read with `t()`;
  validators return keys from that file, not messages.
- API errors are `{ error: { code, message } }`; `ApiError.message` is safe to show. Use `useToast()` for action
  errors and `<ErrorState>` for failed loads.
- Dates from the API are `YYYY-MM-DD`; format with `utils/format.js`.
- Trim text inputs before sending.
- Load data with `useAsync` (it has the request race guard). Don't call `setState` from a raw `fetch` in an effect.
- `ios/` and `android/` are generated: configure native behaviour in `app.json` and config plugins.
- When a screen or endpoint changes, update `PARITY.md`.
