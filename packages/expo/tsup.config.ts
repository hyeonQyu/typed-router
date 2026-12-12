import type { Options } from 'tsup';
import { defineConfig } from 'tsup';

const shared = {
  external: ['react', 'react-native', 'expo-router', '@hyeonqyu/typed-router-core'],
  bundle: true,
  splitting: false,
  sourcemap: true,
  minify: false,
  keepNames: true,
  treeshake: true,
  dts: {
    resolve: true,
    compilerOptions: {
      composite: false,
      incremental: false,
    },
  },
} satisfies Options;

export default defineConfig([
  {
    ...shared,
    entry: { index: 'src/index.ts' },
    format: ['cjs', 'esm'],
    clean: true,
  },
  // `src/check.ts` reads the filesystem, so it ships as its own entry point and is never
  // reachable from `.` — that is what keeps `node:fs` out of the app bundle Metro builds.
  {
    ...shared,
    entry: { check: 'src/check.ts' },
    format: ['cjs', 'esm'],
    platform: 'node',
  },
]);
