import { parseSegment, safeDecode, splitPath } from './path.utils';

/**
 * Mounting a tree under a path prefix.
 *
 * A tree is declared from its own root — a notes feature declares `/` and `/note/[id]` —
 * and the app that hosts it decides where it lives in the URL: `/notes` in an app that
 * bundles several features, `/` in the feature's own app. These helpers are the two
 * halves of that move: an href built from the tree gains the prefix on the way out, and
 * a live URL loses it before it is matched against the tree.
 *
 * They are pure string functions. Where the prefix comes from (a React context, a
 * layout) is the adapter's business.
 */

/** `/notes/note/42?mode=edit#top` → `['/notes/note/42', '?mode=edit#top']`. */
const splitAtQuery = (url: string): [path: string, rest: string] => {
  const index = url.search(/[?#]/);
  return index === -1 ? [url, ''] : [url.slice(0, index), url.slice(index)];
};

/**
 * A mount prefix in canonical form: a leading `/`, no trailing one, and `/` for the root.
 *
 * Throws on anything that cannot name a place in the URL — no leading `/`, a query string
 * or a hash, or a segment still written as a pattern (`/workspace/[id]`) instead of
 * filled in. Build a prefix that contains a dynamic segment with the host's own
 * `buildHref`.
 */
export const normalizePathPrefix = (prefix: string): string => {
  if (!prefix.startsWith('/')) {
    throw new Error(`typed-router: a mount prefix is a pathname starting with "/", got "${prefix}".`);
  }

  if (/[?#]/.test(prefix)) {
    throw new Error(`typed-router: a mount prefix is a pathname only, without a query string or hash, got "${prefix}".`);
  }

  const parts = splitPath(prefix);
  const pattern = parts.find((part) => parseSegment(part).kind !== 'static');

  if (pattern !== undefined) {
    throw new Error(
      `typed-router: mount prefix "${prefix}" contains the pattern "${pattern}". ` +
        "A prefix is where the tree lives in the live URL — fill the segment in, e.g. with the host routes' buildHref.",
    );
  }

  return parts.length === 0 ? '/' : `/${parts.join('/')}`;
};

/**
 * Moves an href built from a mounted tree to where the tree lives in the URL.
 *
 * ```ts
 * joinPathPrefix('/notes', '/note/42?mode=edit'); // '/notes/note/42?mode=edit'
 * joinPathPrefix('/notes', '/');                  // '/notes'
 * joinPathPrefix('/', '/note/42');                // '/note/42' — a root mount changes nothing
 * ```
 *
 * `href` is what `buildHref` returns: a pathname starting with a single `/`, then any
 * query string and hash. Under a root prefix it is returned as it is, whatever it is.
 */
export const joinPathPrefix = (prefix: string, href: string): string => {
  const base = normalizePathPrefix(prefix);

  // A root mount changes nothing — not even which hrefs are accepted — so an app with no
  // `Mount` above a tree behaves exactly as one that never heard of mounting.
  if (base === '/') return href;

  if (!href.startsWith('/') || href.startsWith('//')) {
    throw new Error(`typed-router: joinPathPrefix expects an href built from a declared path, got "${href}".`);
  }

  const [path, rest] = splitAtQuery(href);
  return `${base}${path === '/' ? '' : path}${rest}`;
};

/**
 * The part of a live URL that lies under a mount prefix, written from the tree's root —
 * or `null` when the URL is somewhere else.
 *
 * ```ts
 * stripPathPrefix('/notes', '/notes/note/42?mode=edit'); // '/note/42?mode=edit'
 * stripPathPrefix('/notes', '/notes');                   // '/'
 * stripPathPrefix('/notes', '/notesy');                  // null — compared by segment, not by text
 * stripPathPrefix('/', '/note/42');                      // '/note/42'
 * ```
 *
 * Segments are compared decoded, so `/my%20notes` and `/my notes` name the same prefix.
 */
export const stripPathPrefix = (prefix: string, url: string): string | null => {
  const base = splitPath(normalizePathPrefix(prefix)).map(safeDecode);
  if (base.length === 0) return url;

  const [path, rest] = splitAtQuery(url);
  const parts = splitPath(path);

  if (parts.length < base.length) return null;
  if (base.some((segment, index) => safeDecode(parts[index]) !== segment)) return null;

  return `/${parts.slice(base.length).join('/')}${rest}`;
};
