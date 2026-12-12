import { assertRoutesMatchAppDir, findRouteDrift, RouteDriftError } from '@hyeonqyu/typed-router-expo/check';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { hostRoutes } from '../examples/expo-host-example/src/routes';
import { notesTree } from '../examples/expo-notes-feature/src/routes';

const roots: string[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

/** Materialises an `app/` shape from a list of relative file paths. Contents never matter. */
const appDir = (files: readonly string[]): string => {
  const root = mkdtempSync(join(tmpdir(), 'typed-router-expo-check-'));
  roots.push(root);

  for (const file of files) {
    const full = join(root, file);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, '');
  }

  return root;
};

const tree = (...paths: string[]) => ({ paths });

// --- Expo Router's file conventions ----------------------------------------------

test('a file is a screen, and index stands for its folder', () => {
  const dir = appDir(['index.tsx', 'settings.tsx', 'notes/index.tsx', 'notes/note/[id].tsx']);

  expect(findRouteDrift(tree('/', '/settings', '/notes', '/notes/note/[id]'), dir).inSync).toBe(true);
});

test('layouts, + files and API routes are not screens', () => {
  const dir = appDir([
    '_layout.tsx',
    '+not-found.tsx',
    '+html.tsx',
    '+native-intent.tsx',
    '+middleware.ts',
    'api/users+api.ts',
    'notes/_layout.tsx',
    'notes/+not-found.tsx',
    'notes/index.tsx',
  ]);

  expect(findRouteDrift(tree('/notes'), dir)).toEqual({ missingFromAppDir: [], missingFromTree: [], inSync: true });
});

test('route groups, array groups included, add no URL segment', () => {
  const dir = appDir(['(tabs)/index.tsx', '(tabs)/(feed,search)/explore.tsx', '(auth)/login.tsx']);

  expect(findRouteDrift(tree('/', '/explore', '/login'), dir).inSync).toBe(true);
});

test('platform variants of a screen are one route', () => {
  const dir = appDir(['map.ios.tsx', 'map.android.tsx', 'map.web.tsx', 'chart.native.tsx', 'chart.tsx']);

  expect(findRouteDrift(tree('/map', '/chart'), dir).inSync).toBe(true);
});

test('dynamic and catch-all file names compare as the tree keys they mirror', () => {
  const dir = appDir(['note/[id].tsx', 'docs/[...slug].tsx', '[user]/index.tsx']);

  expect(findRouteDrift(tree('/note/[id]', '/docs/[...slug]', '/[user]'), dir).inSync).toBe(true);
});

test('an optional catch-all never agrees, because Expo Router serves [[...x]] as literal text', () => {
  const dir = appDir(['files/[[...path]].tsx']);
  const report = findRouteDrift(tree('/files/[[...path]]'), dir);

  expect(report).toEqual({ missingFromAppDir: ['/files/[[...path]]'], missingFromTree: ['/files/[[...path]]'], inSync: false });
  expect(() => assertRoutesMatchAppDir(tree('/files/[[...path]]'), dir)).toThrow(/no optional catch-all.*\[\.\.\.name\]/s);
});

test('type declarations, other extensions and dot folders are skipped', () => {
  const dir = appDir(['index.tsx', 'globals.d.ts', 'notes.md', 'logo.png', '.cache/stale.tsx']);

  expect(findRouteDrift(tree('/'), dir).inSync).toBe(true);
});

test('extensions narrows what counts as a screen file', () => {
  const dir = appDir(['index.tsx', 'legacy.js']);

  expect(findRouteDrift(tree('/'), dir, { extensions: ['tsx'] }).inSync).toBe(true);
});

// --- both directions of drift ---------------------------------------------------

test('reports a declared route whose screen file is missing, and a screen the tree never declares', () => {
  const dir = appDir(['index.tsx', 'settings.tsx']);
  const report = findRouteDrift(tree('/', '/profile'), dir);

  expect(report).toEqual({ missingFromAppDir: ['/profile'], missingFromTree: ['/settings'], inSync: false });
});

test('ignore takes declared pathnames, one route or a whole subtree', () => {
  const dir = appDir(['index.tsx', 'notes/index.tsx', 'notes/note/[id].tsx', 'debug.tsx']);

  expect(findRouteDrift(tree('/'), dir, { ignore: ['/notes/*', '/debug'] }).inSync).toBe(true);
});

test('assertRoutesMatchAppDir throws a RouteDriftError carrying the report', () => {
  const dir = appDir(['index.tsx']);

  try {
    assertRoutesMatchAppDir(tree('/', '/gone'), dir);
    expect.unreachable();
  } catch (error) {
    expect(error).toBeInstanceOf(RouteDriftError);
    expect((error as RouteDriftError).report.missingFromAppDir).toEqual(['/gone']);
    expect((error as RouteDriftError).message).toContain('/gone');
  }
});

test('a missing app directory is an error, not an empty report', () => {
  expect(() => findRouteDrift(tree('/'), join(tmpdir(), 'typed-router-does-not-exist'))).toThrow(/does not exist/);
});

// --- the examples: one feature tree, mounted at two places ------------------------

test('the notes feature matches its own app, where it is mounted at /', () => {
  assertRoutesMatchAppDir(notesTree, 'examples/expo-standalone-example/src/app');
});

test('the notes feature matches the host app directory it is mounted at', () => {
  assertRoutesMatchAppDir(notesTree, 'examples/expo-host-example/src/app/notes');
});

test('the host tree matches the rest of the host app', () => {
  assertRoutesMatchAppDir(hostRoutes, 'examples/expo-host-example/src/app', { ignore: ['/notes/*'] });
});
