import { NotesListScreen } from 'web-notes-feature/next';

/** The notes feature's `/`, served at `/notes` because `app/layout.tsx` mounts it there. */
export default function NotesPage() {
  return <NotesListScreen />;
}
