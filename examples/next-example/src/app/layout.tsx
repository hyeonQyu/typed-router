import type { ReactNode } from 'react';
import { notesRoutes } from 'web-notes-feature/next';
import { Nav } from '../components/Nav';
import { page, subtleLink } from '../components/ui';

export const metadata = { title: 'typed-router · Next.js example' };

/**
 * A server component. It places the notes feature — a tree of its own, declared from
 * its own root in `web-notes-feature` — under `/notes`, and links into it, without the
 * feature's code ever naming that prefix.
 *
 * `Mount` wraps the whole app rather than only `app/notes/` so that links *into* the
 * feature from anywhere — the one below included — get the prefix too. It only moves the
 * notes tree: this app's own `routes` links rendered in the same place are untouched.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#f9fafb' }}>
        <notesRoutes.Mount prefix="/notes">
          <main style={page}>
            <h1 style={{ fontSize: 22, letterSpacing: '-0.02em', marginBottom: '0.25rem' }}>typed-router · Next.js</h1>
            <p style={{ color: '#6b7280', marginTop: 0, fontSize: 14 }}>
              One route tree drives the pathnames, params and search params below.
            </p>
            <Nav />
            <p style={{ fontSize: 14, marginTop: '-1rem', marginBottom: '1.5rem' }}>
              Mounted feature: {/* Rendered by this server component; the feature's tree says `/`, the URL says `/notes`. */}
              <notesRoutes.TypedLink href="/" style={subtleLink} data-testid="notes-entry">
                Notes
              </notesRoutes.TypedLink>
              <notesRoutes.TypedLink href="/note/[id]" params={{ id: 2 }} style={subtleLink}>
                Note 2
              </notesRoutes.TypedLink>
            </p>
            {children}
          </main>
        </notesRoutes.Mount>
      </body>
    </html>
  );
}
