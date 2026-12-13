import { buildHref, joinPathPrefix, type RouteArgs, type RoutePaths } from '@hyeonqyu/typed-router-core';
import { Link, type LinkProps } from 'expo-router';
import type { ReactElement } from 'react';

type BaseLinkProps = Omit<LinkProps, 'href'>;

/**
 * Expo Router's `Link` props — `push`, `replace`, `asChild`, `ref` and the rest — with
 * `href` narrowed to a declared pathname, and `params`, `searchParams` and `hash` next
 * to it as ordinary props, so the same link markup compiles against every adapter.
 */
export type TypedLinkProps<TTree, TPath extends string> = BaseLinkProps & { href: TPath } & RouteArgs<TTree, TPath>;

export const createTypedLink = <TTree,>(useMountPrefix: () => string) => {
  // React 19 passes `ref` to a function component as a prop, so it reaches `Link` with the rest.
  function TypedLink(props: TypedLinkProps<TTree, string>) {
    const { href, params, searchParams, hash, ...linkProps } = props;
    const prefix = useMountPrefix();

    return <Link {...(linkProps as BaseLinkProps)} href={joinPathPrefix(prefix, buildHref(href, { params, searchParams, hash }))} />;
  }

  // The implementation is written against `string`; this cast restores per-`href` inference at the call site.
  return TypedLink as unknown as <TPath extends RoutePaths<TTree>>(props: TypedLinkProps<TTree, TPath>) => ReactElement;
};
