import type { CSSProperties } from 'react';

export const card: CSSProperties = {
  border: '1px solid #e5e7eb',
  borderRadius: 8,
  padding: '0.75rem 1rem',
  marginBottom: '0.75rem',
  background: '#fff',
};
export const caption: CSSProperties = { fontSize: 13, color: '#6b7280', margin: '0 0 0.75rem' };
export const code: CSSProperties = {
  fontFamily: 'ui-monospace, monospace',
  fontSize: 12,
  background: '#f3f4f6',
  padding: '0 0.25rem',
  borderRadius: 4,
};
export const link: CSSProperties = { marginRight: '0.75rem', fontSize: 14, color: '#2563eb' };
export const button: CSSProperties = { fontSize: 14, padding: '0.25rem 0.75rem', marginRight: '0.75rem', cursor: 'pointer' };
