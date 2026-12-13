import { defineRoutes } from '@hyeonqyu/typed-router-core';
import { z } from 'zod';

/**
 * The notes feature's information architecture, declared from the feature's own root.
 *
 * Nothing here says where the feature lives in an app's URL. The host apps mount it at
 * `/notes`; the feature's own apps mount it at `/`. Neither changes a line of this
 * package — the app that renders these screens supplies the prefix with `Mount`.
 *
 * It is declared with core, so the same tree binds to Next.js (`./next`) and to React
 * Router (`./react`).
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
        paramSchema: z.number().int().positive(),
        searchParamsSchema: z.object({ mode: z.enum(['view', 'edit']).default('view') }),
      },
    },
  },
});
