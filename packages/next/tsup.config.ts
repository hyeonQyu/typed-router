import type { Options } from 'tsup';
import { defineConfig } from 'tsup';

/**
 * `src/client.tsx` and `src/mount.tsx` carry a `'use client'` directive and must stay
 * modules of their own: if either were inlined into the entry, the directive would apply
 * to `defineRoutes` too and server components could no longer import the route tree.
 *
 * So the entry is bundled with `./client` and `./mount` left external, resolved to the
 * real file name for each format (Node ESM does no extension guessing). `./client` keeps
 * `./mount` external as well: the context `Mount` provides has to be the one the hooks
 * read, so there must be exactly one copy of that module.
 */
const keepClientBoundary = (extension: string, modules: readonly string[]): NonNullable<Options['esbuildPlugins']>[number] => ({
  name: 'keep-client-boundary',
  setup(build) {
    build.onResolve({ filter: new RegExp(`^\\./(?:${modules.join('|')})$`) }, (args) => ({
      path: `${args.path}${extension}`,
      external: true,
    }));
  },
});

const shared = {
  external: ['react', 'react-dom', 'next', '@hyeonqyu/typed-router-core'],
  bundle: true,
  splitting: false,
  sourcemap: true,
  minify: false,
  keepNames: true,
  treeshake: true,
} satisfies Options;

export default defineConfig([
  // esbuild drops module-level directives when bundling, and tsup's rollup-based
  // treeshaking strips them again — so re-attach the boundary and skip that pass.
  {
    ...shared,
    entry: { mount: 'src/mount.tsx' },
    format: ['esm', 'cjs'],
    clean: true,
    dts: false,
    banner: { js: '"use client";' },
    treeshake: false,
  },
  {
    ...shared,
    entry: { client: 'src/client.tsx' },
    format: ['esm'],
    dts: false,
    banner: { js: '"use client";' },
    treeshake: false,
    esbuildPlugins: [keepClientBoundary('.mjs', ['mount'])],
  },
  {
    ...shared,
    entry: { client: 'src/client.tsx' },
    format: ['cjs'],
    dts: false,
    banner: { js: '"use client";' },
    treeshake: false,
    esbuildPlugins: [keepClientBoundary('.js', ['mount'])],
  },
  {
    ...shared,
    entry: { index: 'src/index.ts' },
    format: ['esm'],
    dts: true,
    esbuildPlugins: [keepClientBoundary('.mjs', ['client', 'mount'])],
  },
  {
    ...shared,
    entry: { index: 'src/index.ts' },
    format: ['cjs'],
    dts: true,
    esbuildPlugins: [keepClientBoundary('.js', ['client', 'mount'])],
  },
  // The Pages Router entry. It imports `TypedLink` and the core, never `./client` or the
  // package root, so `next/navigation` cannot reach a Pages Router bundle through it.
  // It bundles its own copy of `./mount`: the Pages Router has no server components, and
  // its `Mount` and hooks all come from this one file.
  {
    ...shared,
    entry: { pages: 'src/pages/index.ts' },
    format: ['esm', 'cjs'],
    dts: true,
  },
  // `src/check.ts` reads the filesystem, so it ships as its own entry point and is
  // never reachable from `.` — that is what keeps `node:fs` out of browser bundles.
  {
    ...shared,
    entry: { check: 'src/check.ts' },
    format: ['esm', 'cjs'],
    platform: 'node',
    dts: true,
  },
]);
