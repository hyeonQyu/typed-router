import { defineRoutes } from '@hyeonqyu/typed-router-expo';

/**
 * The host app's own screens. The notes feature is not declared here — it brings its
 * own tree, and `src/app/_layout.tsx` mounts it at `/notes`.
 */
export const hostRoutes = defineRoutes({
  '': { _metadata: { title: 'Home' } },
  settings: { _metadata: { title: 'Settings' } },
});
