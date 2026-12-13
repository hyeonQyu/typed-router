import { bindRoutes } from '@hyeonqyu/typed-router-next';
import { notesTree } from '../tree';

/**
 * The tree bound to the Next.js App Router: hooks, `TypedLink`, and the `Mount` a host
 * app places it with. Safe to import from server components — only the hooks are
 * client-side.
 */
export const notesRoutes = bindRoutes(notesTree);
