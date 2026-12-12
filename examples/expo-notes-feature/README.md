# expo-notes-feature

A feature package: a notes list and a note screen, with the route tree they are written against. It is not an app. Two apps mount it:

- [`expo-standalone-example`](../expo-standalone-example) at `/`
- [`expo-host-example`](../expo-host-example) under `/notes`

Neither app changes a line of this package.

- [`src/routes.ts`](./src/routes.ts) declares the tree from the feature's own root with core's `defineRoutes`, and binds it once with `bindRoutes` from `@hyeonqyu/typed-router-expo`. It never names a prefix.
- [`src/screens/NotesListScreen.tsx`](./src/screens/NotesListScreen.tsx) navigates with `TypedLink` and `push`, filters by a typed `?tag=`, and links to a stale deep link (`?mode=delete`) to show a validation failure.
- [`src/screens/NoteScreen.tsx`](./src/screens/NoteScreen.tsx) reads `id` as a number with `useTypedParams` and `mode` with `useTypedSearchParams`, and exports `NoteErrorBoundary`, which tells a bad path segment from a bad query value.

An app puts these screens under its `app/` directory by re-exporting them:

```ts
// app/note/[id].tsx, or app/notes/note/[id].tsx in a host
export { NoteScreen as default, NoteErrorBoundary as ErrorBoundary } from 'expo-notes-feature';
```
