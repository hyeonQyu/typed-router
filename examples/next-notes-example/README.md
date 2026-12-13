# next-notes-example

The notes feature as its own Next.js App Router app.

```bash
yarn workspace next-notes-example dev   # http://localhost:3002
```

[`web-notes-feature`](../web-notes-feature) declares its tree from its own root (`/`, `/note/[id]`), and this app serves it there: `src/app/page.tsx` and `src/app/note/[id]/page.tsx` render the feature's screens, and there is no `Mount`.

[`next-example`](../next-example) renders the very same screens under `/notes` by wrapping its root layout in `<notesRoutes.Mount prefix="/notes">`. Neither app changes a line of the feature.
