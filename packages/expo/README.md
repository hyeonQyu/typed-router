# @hyeonqyu/typed-router-expo

[한국어](./README.ko.md)

Type-safe routing for Expo Router. If you're new to typed-router, [the project overview](../../README.md) covers why it exists and how the route tree works in general. This doc is the complete guide for Expo Router: install, declare, use.

```bash
npx expo install @hyeonqyu/typed-router-expo zod
```

Peer dependencies: `expo-router` 57 or later, `react` 19 and `react-native`. `zod` is optional — any [Standard Schema](https://standardschema.dev) validator works, and a route that only names its query keys needs none.

## 1. Declare your tree

The keys mirror the files under `app/`, exactly as they do on Next.js: `note/[id].tsx` is `note: { '[id]': … }`, `index.tsx` is the empty key `''`, and `(tabs)` is a route group that adds no URL segment. Expo Router has no optional catch-all — it reads `[[...rest]]` as literal text — so declare catch-alls as `[...rest]`.

```ts
// src/routes.ts
import { defineRoutes } from '@hyeonqyu/typed-router-expo';
import { z } from 'zod';

export const routes = defineRoutes({
  '': {
    _metadata: { title: 'Notes', searchParamsSchema: z.object({ tag: z.enum(['work', 'home']).optional() }) },
  },
  note: {
    '[id]': {
      _metadata: {
        title: 'Note',
        paramSchema: z.number().int().positive(),
        searchParamsSchema: z.object({ mode: z.enum(['view', 'edit']).default('view') }),
      },
    },
  },
});

export const { TypedLink, useCurrentRoute, useTypedParams, useTypedRouter, useTypedSearchParams } = routes;
```

There is no provider and nothing to wrap your app in. The `app/` directory still decides which screens exist; [section 6](#6-keep-the-tree-and-app-in-step) checks the two agree.

## 2. Navigate

```tsx
import { useTypedRouter } from '../routes';

function Actions() {
  const router = useTypedRouter();

  router.push('/note/[id]', { params: { id: 42 }, searchParams: { mode: 'edit' } });
  router.replace('/', { searchParams: { tag: 'work' } });
  router.navigate('/note/[id]', { params: { id: 7 } }); // back to it if it is in the stack, pushed otherwise
  router.dismissTo('/');                                // pop stacked screens until `/` is reached
  router.prefetch('/note/[id]', { params: { id: 8 } });
  router.back();
  router.canGoBack();
}
```

Each call takes exactly the `params` and `searchParams` the tree declares for that pathname, as on every other adapter. Expo Router's own options sit beside them: `withAnchor` and `dangerouslySingular`. There is no `forward()` or `refresh()`: a native stack has neither.

## 3. Link

```tsx
import { TypedLink } from '../routes';

<TypedLink href="/note/[id]" params={{ id: 42 }}>Note 42</TypedLink>
<TypedLink href="/" searchParams={{ tag: 'home' }} replace>Home notes</TypedLink>
```

`TypedLink` renders Expo Router's `Link`, so every other prop — `replace`, `push`, `asChild`, `style`, `ref` — is forwarded untouched.

## 4. Read the current screen

```tsx
import { useTypedParams, useTypedSearchParams, useCurrentRoute } from '../routes';

export default function NoteScreen() {
  const { id } = useTypedParams('/note/[id]');           // number — `/note/abc` throws PathParamsParseError
  const { mode } = useTypedSearchParams('/note/[id]');   // 'view' | 'edit' — `?mode=delete` throws SearchParamsParseError
  const { pathname, url } = useCurrentRoute();           // '/note/[id]', '/note/42'
}
```

Expo Router hands a screen its path params and query params in one object. The adapter splits it by the screen's file segments, so `useTypedParams` sees only `id` and `useTypedSearchParams` sees only the query.

These hooks read **the screen they are rendered in**, not whichever screen is on top. In a stack, the screen underneath stays mounted after another is pushed over it. It keeps reading its own route: it does not throw, and it does not receive the new screen's `id`.

The pathname you pass is checked: a component rendered on another route throws `RouteMismatchError`. Both hooks take the same `onError` modes as the other adapters — `'throw'` (default), `'default'` and `'raw'`. A deep link is a hand-edited URL by another name, so decide on purpose what a bad one does: catch the parse errors in the route's `ErrorBoundary`, or read leniently with `{ onError: 'default' }`.

## 5. Mount a tree under a prefix

A feature can live in its own package and be placed at `/` in one app and at `/notes` in another, with no change to the feature's code. The feature declares its tree from its own root and never names a prefix. Each app supplies the prefix where it mounts the feature's screens:

```ts
// packages/notes-feature/src/routes.ts — the feature
import { defineRoutes } from '@hyeonqyu/typed-router-core';
import { bindRoutes } from '@hyeonqyu/typed-router-expo';

export const notesTree = defineRoutes({ '': { _metadata: {} }, note: { '[id]': { _metadata: {} } } });
export const notesRoutes = bindRoutes(notesTree);
```

```tsx
// the host app's src/app/_layout.tsx — the screens are under src/app/notes/
import { Stack } from 'expo-router';
import { notesRoutes } from '@acme/notes-feature';

export default function RootLayout() {
  return (
    <notesRoutes.Mount prefix="/notes">
      <Stack />
    </notesRoutes.Mount>
  );
}
```

Inside the `Mount`:

- **Outgoing hrefs gain the prefix.** `push('/note/[id]', { params: { id: 7 } })` goes to `/notes/note/7`, and `<TypedLink href="/">` links to `/notes`.
- **The current screen loses it** before it is read against the tree, so `useTypedParams('/note/[id]')` on `/notes/note/7` returns `{ id: 7 }` and `useCurrentRoute().pathname` is `/note/[id]`. `url` stays the live `/notes/note/7`.
- **Only this tree moves.** The host's own `TypedLink`s and hooks, rendered in the same place, are untouched.

With no `Mount` above it, the tree lives at `/` and behaves exactly as if `Mount` did not exist — the standalone app needs nothing.

Expo Router keeps one value per param name, so a host dynamic segment inside the prefix must not share a name with any of the tree's own segments: `workspace/[ws]` above `note/[id]`, never `workspace/[id]` above `note/[id]`. A clash throws an error that says so.

The prefix is a live pathname, not a pattern. To mount under a dynamic segment, build it with the host's tree: `<notesRoutes.Mount prefix={`${hostRoutes.buildHref('/workspace/[ws]', { params: { ws } })}/notes`}>`. The nearest `Mount` wins, and binding the same tree twice (the feature and the app both calling `bindRoutes`) still shares one `Mount`.

`routes.buildHref` is a plain function and cannot know where the tree is mounted. When a mounted feature needs an href string — to share, or to hand to a plain `Link` — use the router's: `useTypedRouter().buildHref('/note/[id]', { params: { id } })`.

## 6. Keep the tree and `app/` in step

The `app/` directory decides which screens exist, and the tree mirrors it by hand. `@hyeonqyu/typed-router-expo/check` compares the two in a test:

```ts
import { assertRoutesMatchAppDir } from '@hyeonqyu/typed-router-expo/check';
import { routes } from './routes';

test('the route tree matches src/app', () => {
  assertRoutesMatchAppDir(routes, 'src/app');
});
```

It reports both directions — a declared route whose screen was deleted, and a screen the tree never declared — and reads Expo Router's conventions: `index` stands for its folder, `(group)` and `(a,b)` folders add no segment, `.ios`/`.android`/`.web`/`.native` variants are one route, and `_layout`, `+not-found`, `+html`, `+native-intent`, `+middleware` and `*+api` files are not screens. A `[[...rest]]` route is reported on both sides, since Expo Router never treats it as a catch-all. `ignore` takes pathnames (`'/notes/*'`), and `extensions` narrows the screen file extensions (default `tsx`, `ts`, `jsx`, `js`).

For a mounted tree, point the check at the folder it is mounted at: `assertRoutesMatchAppDir(notesTree, 'src/app/notes')`, and check the host tree with `ignore: ['/notes/*']`.

The checker reads the filesystem, so it lives on its own entry point and never reaches your app bundle.

## Sharing a tree, attaching metadata

`bindRoutes(tree)` gives a tree declared with core the hooks, `TypedLink` and `Mount`. Unlike the Next.js adapter's, it takes no `useResolveHref` option. `attachMetadata(tree)(patch)` attaches this app's metadata by pathname and returns the full adapter in one step. See the [project overview](../../README.md#sharing-a-tree-between-apps).

## Example

[`examples/expo-notes-feature`](../../examples/expo-notes-feature) is a feature package. [`examples/expo-host-example`](../../examples/expo-host-example) mounts it under `/notes`, and [`examples/expo-standalone-example`](../../examples/expo-standalone-example) at `/`. Neither app changes a line of the feature.

## License

MIT
