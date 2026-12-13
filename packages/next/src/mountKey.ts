import type { RouteTree } from '@hyeonqyu/typed-router-core';

/**
 * Which tree a `Mount` moves, written as something a server component can hand a client
 * component.
 *
 * `Mount` and `TypedLink` render from server components, and the prefix they carry is
 * read back by hooks running on the client. React context cannot cross that boundary
 * keyed by the tree object itself — a tree holds schemas and functions, which do not
 * serialize, and the server and the browser each evaluate the routes module on their
 * own, so neither the object nor the order trees were bound in is shared. What both
 * sides do share is the tree's declared pathnames. The key is a hash of them: short, so
 * every link does not carry the whole tree in the RSC payload.
 *
 * Two trees that declare exactly the same set of pathnames get the same key and so share
 * a `Mount` — a tree and its own `attachMetadata` result, for instance.
 *
 * This module has no `'use client'` directive on purpose: the server-safe half of the
 * adapter calls it, and a function exported from a client module cannot be called there.
 */

/** cyrb53: a fast, well-mixed 53-bit string hash. Not cryptographic — it only has to tell trees apart. */
const hash = (text: string): string => {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;

  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }

  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);

  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
};

const keys = new WeakMap<object, string>();

export const mountKeyOf = (routes: RouteTree<unknown>): string => {
  let key = keys.get(routes);

  if (key === undefined) {
    key = hash([...(routes.paths as readonly string[])].sort().join('\n'));
    keys.set(routes, key);
  }

  return key;
};
