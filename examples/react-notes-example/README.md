# react-notes-example

The notes feature as its own React Router app.

```bash
yarn workspace react-notes-example dev   # http://localhost:5175
```

[`web-notes-feature`](../web-notes-feature) declares its tree from its own root (`/`, `/note/[id]`) and generates its route objects from it. This app passes them to `createBrowserRouter` at the top level, with no `Mount`.

[`react-example`](../react-example) nests the very same route objects under `{ path: 'notes' }` and wraps its shell in `<notesRoutes.Mount prefix="/notes">`. Neither app changes a line of the feature.
