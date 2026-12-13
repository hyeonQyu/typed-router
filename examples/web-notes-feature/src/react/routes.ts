import { bindRoutes } from '@hyeonqyu/typed-router-react';
import { notesTree } from '../tree';

/** The tree bound to React Router: hooks, `TypedLink`, and the `Mount` a host app places it with. */
export const notesRoutes = bindRoutes(notesTree);
