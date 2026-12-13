# expo-standalone-example

An Expo Router app that is nothing but the notes feature from [`expo-notes-feature`](../expo-notes-feature), mounted at `/`.

```bash
yarn workspace expo-standalone-example web     # in a browser
yarn workspace expo-standalone-example start   # then press i or a for a simulator, or scan the QR code with Expo Go
```

Expo SDK 58 needs Node 22.13 or later.

[`src/app/_layout.tsx`](./src/app/_layout.tsx) renders a plain `<Stack />`: a tree at `/` needs no `Mount`. The screen files re-export the feature's screens.

Things to try:

- Push a note, then go back: the list screen underneath kept reading its own route the whole time.
- Open `/note/abc` — `PathParamsParseError`, because `[id]` declares a positive integer.
- Open `/note/1?mode=delete`, or tap "Open a stale deep link" — `SearchParamsParseError`, because `mode` is `view` or `edit`.
- On a device: `npx uri-scheme open "typedrouternotes://note/2?mode=edit" --ios` (or `--android`).

The same feature, mounted under `/notes`, is [`expo-host-example`](../expo-host-example).
