import type { ReactNode } from 'react';

export const metadata = { title: 'typed-router · notes, standalone (Next.js)' };

/**
 * The feature's own app: no `Mount`, so the notes tree lives at `/` — exactly as it was
 * declared. `next-example` mounts the very same package under `/notes`.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#f9fafb' }}>
        <main style={{ maxWidth: 720, margin: '0 auto', padding: '2rem 1.25rem', fontFamily: 'system-ui, sans-serif' }}>
          <h1 style={{ fontSize: 22, letterSpacing: '-0.02em', marginBottom: '1rem' }}>Notes · standalone</h1>
          {children}
        </main>
      </body>
    </html>
  );
}
