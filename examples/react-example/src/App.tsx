import { createBrowserRouter, Navigate, Outlet, RouterProvider } from 'react-router-dom';
import { notesRouteObjects, notesRoutes } from 'web-notes-feature/react';
import { Nav } from './components/Nav';
import { card, page, subtleLink } from './components/ui';
import { routes } from './routes';

const Shell = () => (
  <main style={page}>
    <h1 style={{ fontSize: 22, letterSpacing: '-0.02em', marginBottom: '0.25rem' }}>typed-router · React Router</h1>
    <p style={{ color: '#6b7280', marginTop: 0, fontSize: 14 }}>
      One route tree drives the pathnames, params, search params — and the router config itself.
    </p>
    <Nav />
    <p style={{ fontSize: 14, marginTop: '-1rem', marginBottom: '1.5rem' }}>
      Mounted feature: {/* The feature's tree says `/`; the Mount around this shell puts it at `/notes`. */}
      <notesRoutes.TypedLink href="/" style={subtleLink} data-testid="notes-entry">
        Notes
      </notesRoutes.TypedLink>
      <notesRoutes.TypedLink href="/note/[id]" params={{ id: 2 }} style={subtleLink}>
        Note 2
      </notesRoutes.TypedLink>
    </p>
    <Outlet />
  </main>
);

const NotFound = () => (
  <div style={{ ...card, borderColor: '#fecaca', background: '#fef2f2' }}>
    <strong style={{ fontSize: 14 }}>404</strong>
    <p style={{ fontSize: 13, margin: '0.25rem 0 0', color: '#b91c1c' }}>
      A hand-written route, appended after the generated ones.
    </p>
  </div>
);

/**
 * `toRouteObjects()` returns plain `RouteObject[]`, so generation costs no freedom:
 * here it is nested under a hand-written shell and combined with an index redirect
 * and a catch-all that the tree knows nothing about.
 *
 * The zero-config version is simply `createBrowserRouter(routes.toRouteObjects())`.
 *
 * The notes feature brings its own tree, declared from its own root in
 * `web-notes-feature`. This app nests its route objects under `notes` and wraps the
 * shell in `notesRoutes.Mount`, so the feature's links and hooks agree with where it
 * now lives — without the feature naming `/notes` anywhere. The Mount sits above the
 * shell rather than on the `notes` route so the shell's links *into* the feature get the
 * prefix too; this app's own `routes` are untouched by it.
 */
const router = createBrowserRouter([
  {
    element: (
      <notesRoutes.Mount prefix="/notes">
        <Shell />
      </notesRoutes.Mount>
    ),
    children: [
      { index: true, element: <Navigate to="/home" replace /> },
      ...routes.toRouteObjects(),
      { path: 'notes', children: notesRouteObjects() },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
