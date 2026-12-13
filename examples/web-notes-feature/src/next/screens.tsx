'use client';

import { Suspense } from 'react';
import { createNotesScreens } from '../screens';
import { notesRoutes } from './routes';

const { NotesList, Note } = createNotesScreens(notesRoutes);

/*
 * `useTypedSearchParams` reads Next's `useSearchParams`, so each screen sits in
 * `<Suspense>`, as Next requires on a statically prerendered page.
 */

export function NotesListScreen() {
  return (
    <Suspense fallback={null}>
      <NotesList />
    </Suspense>
  );
}

export function NoteScreen() {
  return (
    <Suspense fallback={null}>
      <Note />
    </Suspense>
  );
}
