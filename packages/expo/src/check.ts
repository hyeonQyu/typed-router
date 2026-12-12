import { isRouteGroup } from '@hyeonqyu/typed-router-core';
import { readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * The only thing this module needs from a route tree. Structural on purpose, so
 * `findRouteDrift(routes, …)` accepts a `defineRoutes()` result without dragging
 * React Native's types into a Node-only entry point.
 */
export type RoutesLike = {
  paths: readonly string[];
};

/** The extensions Expo Router reads a route file from. */
const DEFAULT_EXTENSIONS = ['tsx', 'ts', 'jsx', 'js'] as const;

/** `note.ios.tsx`, `note.web.tsx` and `note.tsx` are one route, served per platform. */
const PLATFORM_EXTENSIONS = ['ios', 'android', 'web', 'native'] as const;

export type FindRouteDriftOptions = {
  /**
   * Pathnames to leave out of the report, as declared pathnames rather than file names:
   * `'/admin/secret'` for one route, `'/admin/*'` for a route and everything under it.
   * The Expo Router files that address no screen of their own — `_layout`, `+not-found`,
   * `+html`, `+native-intent`, `+middleware`, `+api` routes — are skipped already and
   * never need listing here.
   */
  ignore?: readonly string[];
  /** The file extensions that make a route. Defaults to `['tsx', 'ts', 'jsx', 'js']`. */
  extensions?: readonly string[];
};

export type RouteDriftReport = {
  /** Declared in the tree with no screen file under `app/` — type-checks, then lands on `+not-found`. */
  missingFromAppDir: string[];
  /** A screen file under `app/` the tree never declares — live, but absent from `routes.paths`. */
  missingFromTree: string[];
  /** True when both lists are empty. */
  inSync: boolean;
};

/**
 * The route name of a file under `app/`, or `undefined` when it is not a screen.
 *
 * `note.ios.tsx` → `note`, `index.tsx` → `index`. Layouts, `+` files (`+not-found`,
 * `+html`, `+native-intent`, `+middleware`) and API routes (`users+api.ts`) are not
 * screens, and neither are type declarations.
 */
const screenNameOf = (fileName: string, extensions: readonly string[]): string | undefined => {
  if (fileName.endsWith('.d.ts')) return undefined;

  const extension = extensions.find((candidate) => fileName.endsWith(`.${candidate}`));
  if (extension === undefined) return undefined;

  let name = fileName.slice(0, -(extension.length + 1));

  const platform = PLATFORM_EXTENSIONS.find((candidate) => name.endsWith(`.${candidate}`));
  if (platform !== undefined) name = name.slice(0, -(platform.length + 1));

  if (name === '_layout' || name.startsWith('+') || name.endsWith('+api')) return undefined;
  return name;
};

/**
 * Every pathname `app/` serves, in the notation the tree uses — Expo Router file names
 * and tree keys share their syntax (`[id]`, `[...rest]`, `(group)`), so the two sides
 * compare as plain strings. A file is a screen; `index` stands for its folder.
 */
const collectAppDirPaths = (appDir: string, extensions: readonly string[]): string[] => {
  const found = new Set<string>();

  const walk = (directory: string, url: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const { name } = entry;
      if (name.startsWith('.') || name === 'node_modules') continue;

      if (entry.isDirectory()) {
        // `(group)` and `(a,b)` organise the screens without adding a URL segment.
        walk(join(directory, name), isRouteGroup(name) ? url : `${url}/${name}`);
        continue;
      }

      const screen = screenNameOf(name, extensions);
      if (screen === undefined) continue;

      const path = screen === 'index' ? url : `${url}/${screen}`;
      found.add(path === '' ? '/' : path);
    }
  };

  walk(appDir, '');
  return [...found];
};

/**
 * Expo Router has no optional catch-all: it reads `[[...rest]]` as a plain folder or
 * file name, served at that literal text. A path that contains one never agrees with
 * the other side, whatever the strings say.
 */
const hasOptionalCatchAll = (pathname: string): boolean =>
  pathname.split('/').some((segment) => segment.startsWith('[[...') && segment.endsWith(']]'));

const isIgnored = (pathname: string, patterns: readonly string[]): boolean =>
  patterns.some((pattern) => {
    if (!pattern.endsWith('/*')) return pathname === pattern;

    const prefix = pattern.slice(0, -2);
    return pathname === prefix || pathname.startsWith(`${prefix}/`);
  });

/**
 * Compares the routes declared in the tree against the screens that exist under `app/`,
 * and reports the pathnames only one side knows about.
 *
 * ```ts
 * const report = findRouteDrift(routes, 'src/app');
 * if (!report.inSync) console.error(report.missingFromAppDir, report.missingFromTree);
 * ```
 *
 * For a tree mounted under a prefix, pass the directory it is mounted at —
 * `'src/app/notes'` for a tree mounted at `/notes` — and leave that directory out of
 * the host's own check with `ignore: ['/notes/*']`.
 *
 * `appDir` is resolved from the current working directory. Node-only: this module
 * reads the filesystem and is published on its own entry point so `fs` never reaches
 * an app bundle.
 */
export const findRouteDrift = (routes: RoutesLike, appDir: string, options: FindRouteDriftOptions = {}): RouteDriftReport => {
  const { ignore = [], extensions = DEFAULT_EXTENSIONS } = options;
  const root = resolve(appDir);

  if (!statSync(root, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error(`typed-router: app directory "${appDir}" does not exist (resolved to "${root}").`);
  }

  const declared = new Set(routes.paths);
  const served = new Set(collectAppDirPaths(root, extensions));

  const missingFromAppDir = [...declared]
    .filter((path) => (!served.has(path) || hasOptionalCatchAll(path)) && !isIgnored(path, ignore))
    .sort();
  const missingFromTree = [...served]
    .filter((path) => (!declared.has(path) || hasOptionalCatchAll(path)) && !isIgnored(path, ignore))
    .sort();

  return { missingFromAppDir, missingFromTree, inSync: missingFromAppDir.length === 0 && missingFromTree.length === 0 };
};

const describe = (appDir: string, report: RouteDriftReport): string => {
  const lines = [`typed-router: the route tree and "${appDir}" disagree.`];

  if (report.missingFromAppDir.length > 0) {
    lines.push('  declared in the tree, but no screen file exists — these type-check and land on +not-found:');
    lines.push(...report.missingFromAppDir.map((path) => `    ${path}`));
  }

  if (report.missingFromTree.length > 0) {
    lines.push('  a screen file exists, but the tree never declares it — live, yet missing from routes.paths:');
    lines.push(...report.missingFromTree.map((path) => `    ${path}`));
  }

  if ([...report.missingFromAppDir, ...report.missingFromTree].some(hasOptionalCatchAll)) {
    lines.push('  Expo Router has no optional catch-all: it serves [[...name]] as literal text. Use [...name] on both sides.');
  }

  return lines.join('\n');
};

export class RouteDriftError extends Error {
  /** The drift that caused the throw, so a caller can inspect it instead of parsing the message. */
  readonly report: RouteDriftReport;

  constructor(report: RouteDriftReport, appDir: string) {
    super(describe(appDir, report));
    this.name = 'RouteDriftError';
    this.report = report;
  }
}

/**
 * Throws {@link RouteDriftError} unless the tree and `app/` declare exactly the same
 * pathnames. Written for a test:
 *
 * ```ts
 * import { assertRoutesMatchAppDir } from '@hyeonqyu/typed-router-expo/check';
 * import { routes } from '@/routes';
 *
 * test('the route tree matches src/app', () => {
 *   assertRoutesMatchAppDir(routes, 'src/app');
 * });
 * ```
 */
export const assertRoutesMatchAppDir = (routes: RoutesLike, appDir: string, options?: FindRouteDriftOptions): void => {
  const report = findRouteDrift(routes, appDir, options);
  if (!report.inSync) throw new RouteDriftError(report, appDir);
};
