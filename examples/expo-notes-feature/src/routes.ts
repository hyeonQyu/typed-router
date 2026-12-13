import { defineRoutes } from '@hyeonqyu/typed-router-core';
import { bindRoutes } from '@hyeonqyu/typed-router-expo';
import { z } from 'zod';

/**
 * The notes feature's information architecture, declared from the feature's own root.
 *
 * Nothing here says where the feature lives in an app's URL. The host app mounts it at
 * `/notes`; the feature's own app mounts it at `/`. Neither changes a line of this
 * package — the app that renders these screens supplies the prefix with `Mount`.
 */
export const notesTree = defineRoutes({
  '': {
    _metadata: {
      title: 'Notes',
      searchParamsSchema: z.object({ tag: z.enum(['work', 'home']).optional() }),
    },
  },
  note: {
    '[id]': {
      _metadata: {
        title: 'Note',
        // `/note/abc` is a link nobody in the app can build — but a deep link can carry it.
        paramSchema: z.number().int().positive(),
        searchParamsSchema: z.object({ mode: z.enum(['view', 'edit']).default('view') }),
      },
    },
  },
});

/** The tree bound to Expo Router: hooks, `TypedLink`, and the `Mount` the host app places it with. */
export const notesRoutes = bindRoutes(notesTree);
