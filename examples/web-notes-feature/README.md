# web-notes-feature

A feature package for the web: a notes list and a note screen, with the route tree they are written against. It is not an app. Four apps run it:

|                    | mounted under `/notes`              | at `/`                                          |
| ------------------ | ----------------------------------- | ----------------------------------------------- |
| Next.js App Router | [`next-example`](../next-example)   | [`next-notes-example`](../next-notes-example)   |
| React Router       | [`react-example`](../react-example) | [`react-notes-example`](../react-notes-example) |

None of them changes a line of this package.

- [`src/tree.ts`](./src/tree.ts) declares the tree from the feature's own root with core's `defineRoutes`. It never names a prefix.
- [`src/screens.tsx`](./src/screens.tsx) writes the two screens once, against the tree bound to either adapter — the hooks and `TypedLink` take the same arguments on both.
- [`src/next/`](./src/next) binds the tree with `bindRoutes` from `@hyeonqyu/typed-router-next` and makes the screens client components, each in `<Suspense>` for Next's `useSearchParams`. A host renders `notesRoutes.Mount` and `notesRoutes.TypedLink` from its server `layout.tsx`.
- [`src/react/`](./src/react) binds it with `bindRoutes` from `@hyeonqyu/typed-router-react` and exports `notesRouteObjects()`: the tree's React Router config with the screens attached, relative paths a host nests under `{ path: 'notes' }`.

Every screen prints the live URL next to the declared route, so under `/notes` it reads `Live URL /notes/note/2 · declared route /note/[id]`, and at `/` it reads `Live URL /note/2 · declared route /note/[id]`.
