import {
  isRouteGroup,
  parseSegment,
  splitPath,
  type CollectedRoute,
  type RawSearchParams,
  type RouteMetadata,
  type RouteTree,
} from '@hyeonqyu/typed-router-core';

/**
 * The fields of expo-router's `useCurrentRouteInfo()` this adapter reads: the route of
 * the screen the calling component renders in, not the route currently on top.
 */
export type ScreenRouteInfo = {
  /** The live pathname of that screen, route groups removed: `/notes/note/42`. */
  pathname: string;
  /** Its file segments, route groups kept, `index` dropped: `['(tabs)', 'notes', 'note', '[id]']`. */
  segments: readonly string[];
  /** Path params and query params in one bag, decoded once by Expo Router. */
  params: Readonly<Record<string, unknown>>;
};

export type RawCurrentRoute = {
  pathname: string | null;
  url: string;
  node: unknown;
  metadata: RouteMetadata | null;
  params: Record<string, string | string[]>;
  /** The query half of the screen's params: every key that is not a path segment of its file. */
  searchParams: RawSearchParams;
};

/** Expo Router puts the hash in the params bag under this key. */
const HASH_KEY = '#';

/** `+not-found` keeps the unmatched path in a param of this name. */
const NOT_FOUND_SEGMENT = '+not-found';
const NOT_FOUND_PARAM = 'not-found';

const decodeSegment = (segment: string): string => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
};

/** A param value's text form, or `undefined` for one with no faithful text form (an object, `null`). */
const toText = (value: unknown): string | undefined => {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') return String(value);
  return undefined;
};

const toTextList = (value: unknown): string[] =>
  (Array.isArray(value) ? value : [value]).map(toText).filter((text): text is string => text !== undefined);

/** The names of every dynamic segment in a screen's file path — the host's as well as the mounted tree's. */
const pathParamNames = (segments: readonly string[]): Set<string> => {
  const names = new Set<string>();

  for (const segment of segments) {
    if (segment === NOT_FOUND_SEGMENT) names.add(NOT_FOUND_PARAM);

    const pattern = parseSegment(segment);
    if (pattern.kind !== 'static') names.add(pattern.name);
  }

  return names;
};

const collectSearchParams = (params: ScreenRouteInfo['params'], segments: readonly string[]): RawSearchParams => {
  const excluded = pathParamNames(segments);
  const searchParams: RawSearchParams = {};

  for (const [key, value] of Object.entries(params)) {
    if (key === HASH_KEY || excluded.has(key)) continue;

    if (Array.isArray(value)) {
      searchParams[key] = toTextList(value);
      continue;
    }

    const text = toText(value);
    if (text !== undefined) searchParams[key] = text;
  }

  return searchParams;
};

/**
 * The file segments of the screen with the mount prefix removed, or `null` when the
 * screen does not live under the prefix.
 *
 * The prefix is a live path (`/workspace/42/notes`) while the segments are a pattern
 * (`workspace/[ws]/notes`), so each prefix segment is compared against what the file
 * segment resolved to on this screen: its own name when static, its param when dynamic.
 */
const stripMountPrefix = (segments: readonly string[], params: ScreenRouteInfo['params'], prefix: string): string[] | null => {
  const prefixParts = splitPath(prefix).map(decodeSegment);
  if (segments.length < prefixParts.length) return null;

  const mountPoint = segments.slice(0, prefixParts.length).map(parseSegment);
  const own = segments.slice(prefixParts.length);

  // The folders first, so a screen elsewhere in the app never reaches the param checks below.
  for (const [index, pattern] of mountPoint.entries()) {
    // A catch-all swallows a variable number of URL segments, so it cannot sit inside a mount point.
    if (pattern.kind === 'catchAll' || pattern.kind === 'optionalCatchAll') return null;
    if (pattern.kind === 'static' && pattern.value !== prefixParts[index]) return null;
  }

  const ownNames = pathParamNames(own);

  for (const [index, pattern] of mountPoint.entries()) {
    if (pattern.kind !== 'dynamic') continue;

    // Expo Router keeps one value per param name, the deepest segment's. A host segment
    // sharing a name with one of the tree's would be compared against the tree's value.
    if (ownNames.has(pattern.name)) {
      throw new Error(
        `typed-router: the mount prefix "${prefix}" runs through the dynamic segment "[${pattern.name}]", and the screen ` +
          `"/${own.join('/')}" below it has a segment of the same name. Expo Router keeps one value per param name, ` +
          `so the two cannot be told apart — rename one of them.`,
      );
    }

    if (toText(params[pattern.name]) !== prefixParts[index]) return null;
  }

  return own;
};

const readParams = (route: CollectedRoute, params: ScreenRouteInfo['params']): Record<string, string | string[]> => {
  const read: Record<string, string | string[]> = {};

  for (const segment of route.segments) {
    if (segment.kind === 'static') continue;

    const value = params[segment.name];
    if (value === undefined || value === null) continue;

    if (segment.kind === 'dynamic') {
      const [text] = toTextList(value);
      if (text !== undefined) read[segment.name] = text;
      continue;
    }

    // A catch-all reads back as a list even when Expo Router hands over a single segment.
    const list = toTextList(value);
    if (list.length > 0) read[segment.name] = list;
  }

  return read;
};

/**
 * Resolves the screen a component renders in back to the declared route it came from.
 *
 * The route is read off the screen's *file* segments rather than re-matched from its
 * URL: Expo Router's file notation is the tree's key notation, so once route groups
 * and the mount prefix are removed the segments spell the declared pathname exactly,
 * and the params are the ones Expo Router already decoded — no second decode, and no
 * confusion when a param value contains a `/`.
 */
export const resolveCurrentRoute = (routes: RouteTree<unknown>, info: ScreenRouteInfo | undefined, prefix: string): RawCurrentRoute => {
  if (!info) return { pathname: null, url: '', node: null, metadata: null, params: {}, searchParams: {} };

  const fileSegments = info.segments.filter((segment) => !isRouteGroup(segment));
  const searchParams = collectSearchParams(info.params, fileSegments);
  const unmatched: RawCurrentRoute = { pathname: null, url: info.pathname, node: null, metadata: null, params: {}, searchParams };

  const own = stripMountPrefix(fileSegments, info.params, prefix);
  if (own === null) return unmatched;

  const declared = `/${own.join('/')}`;
  const route = (routes.collected as readonly CollectedRoute[]).find((candidate) => candidate.path === declared);
  if (!route) return unmatched;

  return {
    pathname: route.path,
    url: info.pathname,
    node: route.node,
    metadata: route.metadata ?? null,
    params: readParams(route, info.params),
    searchParams,
  };
};
