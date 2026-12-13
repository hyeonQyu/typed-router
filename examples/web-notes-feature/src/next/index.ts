/**
 * The notes feature for the Next.js App Router.
 *
 * `notesRoutes` is server-safe: a host's `layout.tsx` renders `notesRoutes.Mount` and
 * `notesRoutes.TypedLink` as server components. The screens are client components.
 */
export { notesRoutes } from './routes';
export { NoteScreen, NotesListScreen } from './screens';
