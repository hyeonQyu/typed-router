import { buildHref, type RouteArgs, type RoutePaths, type RouteTree } from '@hyeonqyu/typed-router-core';
import Link from 'next/link';
import { forwardRef, type ReactElement, type Ref } from 'react';
import { MountedLink, type AnchorProps } from './mount';
import { mountKeyOf } from './mountKey';
import { toResolvedHref, type UseRawResolveHref } from './resolveHref';

/**
 * `params`, `searchParams` and `hash` sit next to `href` as ordinary props, so the
 * required ones are visible in autocomplete instead of hidden inside an object.
 */
export type TypedLinkProps<TTree, TPath extends string> = AnchorProps & { href: TPath } & RouteArgs<TTree, TPath>;

export const createTypedLink = <TTree,>(routes: RouteTree<unknown>, useResolveHref: UseRawResolveHref) => {
  const mountKey = mountKeyOf(routes);

  // No context is read here, so the link still renders from a server component: the mount
  // prefix is put in front by `MountedLink`, a client component, as `next/link` is anyway.
  const TypedLink = forwardRef<HTMLAnchorElement, TypedLinkProps<TTree, string>>(function TypedLink(props, ref) {
    const { href, params, searchParams, hash, ...linkProps } = props;
    const args = { params, searchParams, hash };
    const resolved = toResolvedHref(routes, useResolveHref(), href, args);

    // A resolved URL is not a route path, so it is rendered as is — and an absolute one
    // needs nothing special either: `<Link>` renders it as a plain anchor.
    if (resolved !== undefined) return <Link {...linkProps} ref={ref} href={resolved} />;

    return <MountedLink {...linkProps} ref={ref} mountKey={mountKey} href={buildHref(href, args)} />;
  });

  // forwardRef erases generics; this cast restores per-`href` inference at the call site.
  return TypedLink as unknown as <TPath extends RoutePaths<TTree>>(
    props: TypedLinkProps<TTree, TPath> & { ref?: Ref<HTMLAnchorElement> },
  ) => ReactElement;
};
