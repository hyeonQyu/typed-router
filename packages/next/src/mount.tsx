'use client';

import { joinPathPrefix, type RouteTree } from '@hyeonqyu/typed-router-core';
import Link from 'next/link';
import { createContext, forwardRef, useContext, useMemo, type ComponentPropsWithoutRef, type ReactElement, type ReactNode } from 'react';
import { mountKeyOf } from './mountKey';

/**
 * The client half of `Mount`, behind its own `'use client'` boundary.
 *
 * Server components cannot create or read React context, so the per-tree `Mount` and
 * `TypedLink` the server-safe module hands out render through the components below, and
 * name their tree by its mount key (`./mountKey`) — the one thing about a tree that both
 * the server and the browser can agree on.
 *
 * One context holds every mounted tree's prefix, keyed by that tree's key. A `Mount` adds
 * its own entry over the ones above it, so the nearest `Mount` of a tree wins and the
 * trees mounted next to it keep theirs.
 *
 * It is a module of its own, rather than part of `./client`, so the Pages Router entry
 * can use it without pulling `next/navigation` in.
 */

type Mounts = Readonly<Record<string, string>>;

const MountsContext = createContext<Mounts>({});
MountsContext.displayName = 'TypedRouterMounts';

/** Where the tree behind `mountKey` lives in the URL: the nearest `Mount`'s prefix, `/` without one. */
const useMountPrefix = (mountKey: string): string => useContext(MountsContext)[mountKey] ?? '/';

/** Where `routes` lives in the URL — what the App Router and Pages Router hooks both read. */
export const useTreePrefix = (routes: RouteTree<unknown>): string => useMountPrefix(mountKeyOf(routes));

/** `next/link`'s props without `href` — what `TypedLink` forwards. */
export type AnchorProps = Omit<ComponentPropsWithoutRef<typeof Link>, 'href'>;

export type MountProviderProps = {
  mountKey: string;
  /** Already normalized by the server-safe `Mount`. */
  prefix: string;
  children?: ReactNode;
};

export const MountProvider = ({ mountKey, prefix, children }: MountProviderProps): ReactElement => {
  const parent = useContext(MountsContext);
  const mounts = useMemo(() => ({ ...parent, [mountKey]: prefix }), [parent, mountKey, prefix]);

  return <MountsContext.Provider value={mounts}>{children}</MountsContext.Provider>;
};

export type MountedLinkProps = AnchorProps & {
  mountKey: string;
  /** An href built from the tree, written from its root. */
  href: string;
};

/** `next/link` with the tree's mount prefix put in front of `href`. */
export const MountedLink = forwardRef<HTMLAnchorElement, MountedLinkProps>(function MountedLink({ mountKey, href, ...linkProps }, ref) {
  const prefix = useMountPrefix(mountKey);

  return <Link {...linkProps} ref={ref} href={joinPathPrefix(prefix, href)} />;
});
