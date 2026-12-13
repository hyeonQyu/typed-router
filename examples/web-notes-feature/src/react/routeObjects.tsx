import { attachMetadata } from '@hyeonqyu/typed-router-react';
import type { RouteObject } from 'react-router-dom';
import { notesTree } from '../tree';
import { NoteScreen, NotesListScreen } from './screens';

/**
 * The feature's React Router config, generated from its tree with the screens attached.
 *
 * Paths are relative (`note/:id`), so the host decides where they go: at the top level in
 * the feature's own app, under `{ path: 'notes', children: notesRouteObjects() }` in a host.
 * The screens' hooks come from `notesRoutes`, not from this attached copy, so the host's
 * `notesRoutes.Mount` is the one that moves them.
 */
export const notesRouteObjects = (): RouteObject[] =>
  attachMetadata(notesTree)({
    '/': { element: <NotesListScreen /> },
    '/note/[id]': { element: <NoteScreen /> },
  }).toRouteObjects();
