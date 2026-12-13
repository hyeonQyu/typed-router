import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Outlet, RouterProvider } from 'react-router-dom';
import { notesRouteObjects } from 'web-notes-feature/react';

const Shell = () => (
  <main style={{ maxWidth: 720, margin: '0 auto', padding: '2rem 1.25rem', fontFamily: 'system-ui, sans-serif' }}>
    <h1 style={{ fontSize: 22, letterSpacing: '-0.02em', marginBottom: '1rem' }}>Notes · standalone</h1>
    <Outlet />
  </main>
);

/**
 * The feature's own app: its route objects at the top level and no `Mount`, so the notes
 * tree lives at `/` — exactly as it was declared. `react-example` mounts the very same
 * package under `/notes`.
 */
const router = createBrowserRouter([{ element: <Shell />, children: notesRouteObjects() }]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
