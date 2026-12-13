# expo-host-example

An Expo Router app with routes of its own that mounts the notes feature from [`expo-notes-feature`](../expo-notes-feature) under `/notes`.

```bash
yarn workspace expo-host-example web     # in a browser
yarn workspace expo-host-example start   # then press i or a for a simulator, or scan the QR code with Expo Go
```

Expo SDK 58 needs Node 22.13 or later.

- [`src/app/_layout.tsx`](./src/app/_layout.tsx) wraps the stack in `<notesRoutes.Mount prefix="/notes">`. That one line is the whole difference from [`expo-standalone-example`](../expo-standalone-example).
- [`src/app/notes/`](./src/app/notes) re-exports the feature's screens, so they are served at `/notes` and `/notes/note/[id]`.
- [`src/routes.ts`](./src/routes.ts) is the host's own tree (`/`, `/settings`). Its links are rendered inside the same `Mount` and are not moved by it.

Inside the feature, `push('/note/[id]', { params: { id: 2 } })` now goes to `/notes/note/2`, and `useTypedParams('/note/[id]')` on `/notes/note/2` still returns `{ id: 2 }`.

Things to try:

- Open `/notes/note/abc` — `PathParamsParseError`.
- Open `/notes/note/1?mode=delete` — `SearchParamsParseError`.
- On a device: `npx uri-scheme open "typedrouterhost://notes/note/2?mode=edit" --ios` (or `--android`).

`tests/expo-check.test.ts` checks the notes tree against `src/app/notes` and the host tree against `src/app` with `ignore: ['/notes/*']`.
