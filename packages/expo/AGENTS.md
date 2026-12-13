# @hyeonqyu/typed-router-expo — agent guide

**Mental model:** the route tree object is the source of truth for the application's information architecture — its pathnames, params, search-param types and metadata. You declare the IA once as a nested object whose keys mirror `app/`; pathnames, path params, search-param types, navigation and route metadata are all *derived* from that declaration and checked by the compiler. Writing a URL string by hand, or keeping a second list of routes anywhere, defeats the entire point of the library.

**The same caveat as Next.js.** Expo Router's `app/` directory decides which screens *exist*; the tree mirrors it by hand, and the compiler does not check that the two agree. `assertRoutesMatchAppDir` from `@hyeonqyu/typed-router-expo/check` closes that gap in a test — recommend it whenever a consumer asks how to keep the two in step.

Import **everything** from `@hyeonqyu/typed-router-expo`. It re-exports the core surface — never add `@hyeonqyu/typed-router-core` to an app's dependencies. The exception is a *feature package* that declares a tree for several apps to mount: it declares with core's `defineRoutes` and binds with this package's `bindRoutes`. Peer deps: `expo-router >=57` (the adapter reads `useCurrentRouteInfo`, added in 57), `react ^19`, `react-native`; `zod` is optional.

## Setup (the whole thing)

```ts
// src/routes.ts
import { defineRoutes } from '@hyeonqyu/typed-router-expo';
import { z } from 'zod';

export const routes = defineRoutes({
  '': { _metadata: { title: 'Notes', searchParamsSchema: z.object({ tag: z.enum(['work', 'home']).optional() }) } }, // app/index.tsx
  note: {
    '[id]': {                                                    // app/note/[id].tsx
      _metadata: {
        title: 'Note',
        paramSchema: z.number().int().positive(),
        searchParamsSchema: z.object({ mode: z.enum(['view', 'edit']).default('view') }),
      },
    },
  },
  '(tabs)': { settings: { _metadata: { title: 'Settings' } } }, // app/(tabs)/settings.tsx → /settings
});

export const { TypedLink, useCurrentRoute, useTypedParams, useTypedRouter, useTypedSearchParams } = routes;
```

Keys mirror the files: `note/[id].tsx` → `note: { '[id]': … }`; `index.tsx` → the empty key `''` (called as `'/'`); `blog/index.tsx` → `blog: { _metadata }`; `(group)` adds no URL segment; `[...slug].tsx` → `'[...slug]'`. **There is no optional catch-all on Expo Router** — it reads `[[...slug]]` as literal text — so never declare `'[[...slug]]'` for this adapter; the screen would never match and the drift check reports it on both sides. A node is a navigable destination only when it carries `_metadata`.

## Navigating and linking

```tsx
const router = useTypedRouter();
router.push('/note/[id]', { params: { id: 42 }, searchParams: { mode: 'edit' } });
router.replace('/', { searchParams: { tag: 'work' } });
router.navigate('/note/[id]', { params: { id: 7 } });
router.dismissTo('/');
router.prefetch('/note/[id]', { params: { id: 8 } });
router.push('/note/[id]', { params: { id: 9 }, withAnchor: true }); // Expo Router options sit beside the route args
router.back();
router.canGoBack();
router.buildHref('/note/[id]', { params: { id: 1 } });              // the href push would use, mount prefix included

<TypedLink href="/note/[id]" params={{ id: 42 }} replace>Note</TypedLink>
```

The only navigation options are `withAnchor` and `dangerouslySingular`. `relativeToDirectory` is absent because every href is absolute. There is **no `forward()` and no `refresh()`** — never emit them for this adapter. `TypedLink` renders Expo Router's `Link` and forwards every other `LinkProps` prop, `ref` included (React 19 ref-as-prop, no `forwardRef`).

## Reading the screen

```tsx
const { id } = useTypedParams('/note/[id]');          // number, per the segment's paramSchema
const { mode } = useTypedSearchParams('/note/[id]');  // query half only, schema defaults applied
const { pathname, url, metadata } = useCurrentRoute(); // '/note/[id]', '/note/42'
```

- **Per screen, not global.** Every hook reads the screen the component renders in (`useCurrentRouteInfo`), not the focused route. A screen left underneath in a stack keeps reading its own route. Never tell a consumer to read `usePathname()` / `useGlobalSearchParams()` instead — those follow the top of the stack and would hand a background screen the wrong params.
- **Path and query are split.** Expo Router merges them into one params bag; the adapter removes every dynamic segment of the screen's file path (the host's included) and the `'#'` hash key before the query reaches `searchParamsSchema`.
- **Checked pathname.** `useTypedParams(p)` / `useCurrentRouteNode(p)` throw `RouteMismatchError` when the screen is not `p` or below it.
- **Parse failures.** `onError: 'throw'` (default) raises `PathParamsParseError` / `SearchParamsParseError`; `'default'` drops the bad fields; `'raw'` returns the coerced values. A deep link can carry anything, so catch them in the route's exported `ErrorBoundary` or read leniently on purpose.
- Outside any screen (a root layout before a screen renders), `useCurrentRoute()` returns `pathname: null`, `url: ''`.

## Mounting a tree under a prefix — `Mount`

The one exception to "no provider". It is optional: a tree with no `Mount` above it lives at `/` and behaves exactly as if `Mount` did not exist.

```ts
// a feature package — declares from its own root, never names a prefix
import { defineRoutes } from '@hyeonqyu/typed-router-core';
import { bindRoutes } from '@hyeonqyu/typed-router-expo';
export const notesTree = defineRoutes({ '': { _metadata: {} }, note: { '[id]': { _metadata: {} } } });
export const notesRoutes = bindRoutes(notesTree);
```

```tsx
// host app: src/app/_layout.tsx, with the feature's screens under src/app/notes/
<notesRoutes.Mount prefix="/notes">
  <Stack />
</notesRoutes.Mount>
```

- Inside it, `push` / `replace` / `navigate` / `prefetch` / `dismissTo` / `TypedLink` / `useTypedRouter().buildHref` prepend the prefix: `/note/7` → `/notes/note/7`, `/` → `/notes`.
- The screen's URL loses the prefix before it is matched, so `useTypedParams('/note/[id]')` works unchanged; `useCurrentRoute().url` stays the live, prefixed pathname. A screen outside the prefix reads as `pathname: null`.
- It moves **only its own tree**. The host's routes rendered in the same place are untouched. Binding the same tree twice shares one `Mount` (the context is keyed by the frozen tree object); the nearest `Mount` wins.
- The prefix is a **live pathname**, normalised (`'/notes/'` → `'/notes'`). A pattern such as `'/workspace/[ws]/notes'` throws — build it with the host's tree: `prefix={hostRoutes.buildHref('/workspace/[ws]', { params: { ws } }) + '/notes'}`.
- **Host and tree param names must not clash.** Expo Router keeps one value per param name, the deepest segment's, so a host dynamic segment inside the prefix sharing a name with one of the tree's (`workspace/[id]` above `note/[id]`) cannot be compared. The adapter throws an error naming the segment; rename one side (`workspace/[ws]`).
- **`routes.buildHref` never adds the prefix** — it is a plain function with no React context. Inside a mounted feature, use `useTypedRouter().buildHref(...)` for an href string.
- Put the feature's screen files under the mount folder by re-exporting them: `src/app/notes/note/[id].tsx` → `export { NoteScreen as default, NoteErrorBoundary as ErrorBoundary } from '@acme/notes-feature';`.

## Checking the tree against `app/`

Node-only entry point; import it from tests or scripts, never from app code.

```ts
import { assertRoutesMatchAppDir } from '@hyeonqyu/typed-router-expo/check';
assertRoutesMatchAppDir(routes, 'src/app');
assertRoutesMatchAppDir(notesTree, 'src/app/notes');                 // a tree mounted at /notes
assertRoutesMatchAppDir(hostRoutes, 'src/app', { ignore: ['/notes/*'] }); // the host, minus the mounted feature
```

Conventions: `index` stands for its folder; `(group)` and `(a,b)` folders are transparent; `.ios` / `.android` / `.web` / `.native` variants are one route; `_layout`, `+not-found`, `+html`, `+native-intent`, `+middleware`, any other `+` file, `*+api` routes, `.d.ts` files and dot folders are skipped. Options: `ignore` (pathnames, `'/x/*'` for a subtree) and `extensions` (default `['tsx', 'ts', 'jsx', 'js']`). `findRouteDrift` returns `{ missingFromAppDir, missingFromTree, inSync }`; `assertRoutesMatchAppDir` throws `RouteDriftError` with that `report`.

## Rules

- **Never hand-write a URL.** `router.push('/note/42')` and `` href={`/note/${id}`} `` are compile errors; pass the pattern and `params`.
- **Path params go in `params`, never in `searchParams`.**
- **The link prop is `href`, flat.** Not `to`, not `{ pathname, params }` (Expo Router's own object form is not accepted).
- **Do not invent a provider.** `Mount` is the only component, and only for a tree placed under a prefix.
- **Do not hard-code the prefix inside a feature.** The feature declares from its root; the app passes `prefix` to `Mount`.
- **The adapter needs `expo-router` 57 or later.** Older versions have no `useCurrentRouteInfo`.
- **Never re-declare routes elsewhere.** Derive: `typeof routes.$types.pathname`, `routes.paths`, `routes.getMetadata(path)`.

## API reference

Members of the object returned by `defineRoutes` / `bindRoutes` / `attachMetadata(...)(...)`, unless marked *(export)*. The core members — `paths`, `collected`, `routes`, `buildHref`, `match`, `parseParams`, `parseSearchParams`, `getNode`, `getMetadata`, `$types` — are as in the core package.

| Name | Signature | Notes |
| --- | --- | --- |
| `defineRoutes` *(export)* | `(tree) => TypedRoutes<TTree>` | `.withMeta<TMetadata, TContext>()(tree)` for a shared metadata contract. |
| `bindRoutes` *(export)* | `(source) => TypedRoutes<typeof source.routes>` | Adds the hooks, `TypedLink` and `Mount` to a tree built with core. Reuses the source's tree and parsers. No options: the Next.js adapter's `useResolveHref` does not exist here. |
| `attachMetadata` *(export)* | `(source) => (patch) => TypedRoutes` | Merges this app's metadata by pathname. The result is a new tree, so mount it with the result's own `Mount`. |
| `Mount` | `({ prefix, children }) => ReactElement` | Places this tree under `prefix` for everything rendered inside. |
| `TypedLink` | `<TPath>(props: TypedLinkProps<TTree, TPath>) => ReactElement` | Expo Router `Link`; `href`, `params`, `searchParams`, `hash` plus every `LinkProps` prop. |
| `useTypedRouter()` | `() => { push, replace, navigate, prefetch, dismissTo, back, canGoBack, buildHref }` | Navigation calls take `(pattern, args?)`; `args` also takes `withAnchor`, `dangerouslySingular`. |
| `useTypedParams(pattern, opts?)` | `(pattern, { onError? }?) => PathParamsOutput<TPath, TTree>` | This screen's path params, checked against the screen's route. |
| `useTypedSearchParams(pattern, opts?)` | `(pattern, { onError? }?) => SearchParamsOutput<TTree, TPath>` | This screen's query, validated by the route's schema. |
| `useTypedPathname()` | `() => RoutePaths<TTree> \| null` | The declared pattern of this screen. |
| `useCurrentRoute()` | `() => { pathname, url, node, metadata, params }` | `url` is the live pathname, mount prefix included. |
| `useCurrentRouteNode(pattern?)` | as on the other adapters | Checked when a pattern is given. |
| `TypedRoutes` / `TypedRouter` / `CurrentRoute` / `MountProps` / `TypedLinkProps` / `NavigateArgs` / `NavigateArgsTuple` / `NavigateOptions` *(type)* | | `NavigateOptions = { withAnchor?, dangerouslySingular? }`. |
| core re-exports *(export)* | `buildHref`, `appendHrefArgs`, `children`, `searchParamKeys`, `resolveMetadata`, the parse errors, `RouteMismatchError`, the type helpers | The same core list as the Next.js adapter; `BindRoutesOptions` / `ResolveHref` / `ResolveHrefRoute` are Next-only. |

From `@hyeonqyu/typed-router-expo/check`: `assertRoutesMatchAppDir`, `findRouteDrift`, `RouteDriftError`, and the types `RouteDriftReport`, `FindRouteDriftOptions`, `RoutesLike`.
