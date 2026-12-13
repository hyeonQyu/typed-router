import {
  assertRouteMatches,
  buildHref,
  createRouteTree,
  joinPathPrefix,
  mergeRouteMetadata,
  normalizePathPrefix,
  type AttachedTree,
  type BuildHrefArgs,
  type MetadataPatch,
  type MetadataPatchWithMeta,
  type OnlyRoutePaths,
  type ParsePathParamsOptions,
  type ParseSearchParamsOptions,
  type PathParamsOutput,
  type RouteArgsTuple,
  type RouteMatch,
  type RouteMetadata,
  type RoutePaths,
  type RouteTree,
  type RouteTreeInput,
  type RouteTreeInputWithMeta,
  type SearchParamsOutput,
  type UseCurrentRouteNode,
} from '@hyeonqyu/typed-router-core';
import { useCurrentRouteInfo, useRouter } from 'expo-router';
import { createContext, useContext, useMemo, type Context, type ReactElement, type ReactNode } from 'react';
import { resolveCurrentRoute, type RawCurrentRoute } from './currentRoute';
import type { NavigateArgsTuple, NavigateOptions } from './navigation.types';
import { createTypedLink, type TypedLinkProps } from './TypedLink';

export type CurrentRoute<TTree> = {
  /** The declared route pattern, e.g. `/note/[id]` — `null` when the screen is not one of this tree's routes. */
  pathname: RoutePaths<TTree> | null;
  /** The live pathname of the screen, mount prefix included, e.g. `/notes/note/42`. */
  url: string;
  node: RouteMatch['node'] | null;
  metadata: RouteMetadata | null;
  params: Record<string, string | string[]>;
};

export type TypedRouter<TTree> = {
  push: <TPath extends RoutePaths<TTree>>(pathname: TPath, ...args: NavigateArgsTuple<TTree, TPath>) => void;
  replace: <TPath extends RoutePaths<TTree>>(pathname: TPath, ...args: NavigateArgsTuple<TTree, TPath>) => void;
  /** Expo Router's `navigate`: goes back to the route if it is already in the stack, pushes it otherwise. */
  navigate: <TPath extends RoutePaths<TTree>>(pathname: TPath, ...args: NavigateArgsTuple<TTree, TPath>) => void;
  prefetch: <TPath extends RoutePaths<TTree>>(pathname: TPath, ...args: NavigateArgsTuple<TTree, TPath>) => void;
  /** Dismisses stacked screens until the route is reached, replacing the current one if it is not in the stack. */
  dismissTo: <TPath extends RoutePaths<TTree>>(pathname: TPath, ...args: NavigateArgsTuple<TTree, TPath>) => void;
  back: () => void;
  canGoBack: () => boolean;
  /**
   * The href `push` would navigate to — mount prefix included. `routes.buildHref` is a
   * plain function that cannot know where the tree is mounted; use this one inside a
   * mounted feature whenever the href leaves the tree's own navigation calls.
   */
  buildHref: <TPath extends RoutePaths<TTree>>(pathname: TPath, ...args: RouteArgsTuple<TTree, TPath>) => string;
};

export type MountProps = {
  /**
   * Where the tree lives in the URL: `/notes`, `/workspace/42/notes`. A live pathname, not
   * a pattern — build one with a dynamic segment through the host's own `buildHref`.
   */
  prefix: string;
  children?: ReactNode;
};

export type TypedRoutes<TTree> = RouteTree<TTree> & {
  /**
   * Places this tree under a path prefix for everything rendered inside it: hrefs gain
   * the prefix, and the current screen's URL loses it before it is read against the tree.
   * Without a `Mount` above it, the tree lives at `/` and behaves as if there were none.
   *
   * ```tsx
   * // the host app's src/app/_layout.tsx
   * <notesRoutes.Mount prefix="/notes">
   *   <Stack />
   * </notesRoutes.Mount>
   * ```
   *
   * It only moves this tree — the host's own routes, rendered in the same place, are untouched.
   */
  Mount: (props: MountProps) => ReactElement;
  TypedLink: <TPath extends RoutePaths<TTree>>(props: TypedLinkProps<TTree, TPath>) => ReactElement;
  useCurrentRoute: () => CurrentRoute<TTree>;
  useCurrentRouteNode: UseCurrentRouteNode<TTree>;
  useTypedParams: <TPath extends RoutePaths<TTree>>(pathname: TPath, options?: ParsePathParamsOptions) => PathParamsOutput<TPath, TTree>;
  useTypedPathname: () => RoutePaths<TTree> | null;
  useTypedRouter: () => TypedRouter<TTree>;
  useTypedSearchParams: <TPath extends RoutePaths<TTree>>(
    pathname: TPath,
    options?: ParseSearchParamsOptions,
  ) => SearchParamsOutput<TTree, TPath>;
  $types: { tree: TTree; pathname: RoutePaths<TTree> };
};

/**
 * One mount context per declared tree, keyed by the frozen tree object. Binding the same
 * tree twice — a feature package and the app that hosts it both calling `bindRoutes` —
 * therefore yields one `Mount`, and a `Mount` from either binding moves both.
 */
const mountContexts = new WeakMap<object, Context<string>>();

const mountContextOf = (tree: unknown): Context<string> => {
  const key = tree as object;
  let context = mountContexts.get(key);

  if (!context) {
    context = createContext('/');
    context.displayName = 'TypedRouterMount';
    mountContexts.set(key, context);
  }

  return context;
};

type RawNavigateArgs = BuildHrefArgs & NavigateOptions;
type RawNavigate = (pathname: string, args?: RawNavigateArgs) => void;

type RawTypedRouter = {
  push: RawNavigate;
  replace: RawNavigate;
  navigate: RawNavigate;
  prefetch: RawNavigate;
  dismissTo: RawNavigate;
  back: () => void;
  canGoBack: () => boolean;
  buildHref: (pathname: string, args?: BuildHrefArgs) => string;
};

/** Only the options the caller set, so Expo Router sees `undefined` rather than an object of `undefined`s. */
const toNavigationOptions = (args?: RawNavigateArgs): NavigateOptions | undefined => {
  if (args?.withAnchor === undefined && args?.dangerouslySingular === undefined) return undefined;

  const options: NavigateOptions = {};
  if (args.withAnchor !== undefined) options.withAnchor = args.withAnchor;
  if (args.dangerouslySingular !== undefined) options.dangerouslySingular = args.dangerouslySingular;
  return options;
};

type ParseParamsUntyped = (path: string, raw: Record<string, string | string[]>, options?: ParsePathParamsOptions) => unknown;
type ParseSearchUntyped = (path: string, raw: Record<string, string | string[]>, options?: ParseSearchParamsOptions) => unknown;

const bind = <TTree,>(source: RouteTree<TTree>): TypedRoutes<TTree> => {
  const untyped = source as RouteTree<unknown>;
  const MountContext = mountContextOf(source.routes);

  const useMountPrefix = (): string => useContext(MountContext);

  const Mount = ({ prefix, children }: MountProps): ReactElement => (
    <MountContext.Provider value={normalizePathPrefix(prefix)}>{children}</MountContext.Provider>
  );

  /** The route of the screen this component renders in — not the one on top of the stack. */
  const useRawCurrentRoute = (): RawCurrentRoute => {
    const info = useCurrentRouteInfo();
    const prefix = useMountPrefix();

    return useMemo(() => resolveCurrentRoute(untyped, info, prefix), [info, prefix]);
  };

  const useCurrentRoute = (): CurrentRoute<TTree> => {
    const { pathname, url, node, metadata, params } = useRawCurrentRoute();

    return useMemo(
      () => ({ pathname: pathname as RoutePaths<TTree> | null, url, node: node as RouteMatch['node'] | null, metadata, params }),
      [pathname, url, node, metadata, params],
    );
  };

  const useTypedParams = (pathname: string, options?: ParsePathParamsOptions): unknown => {
    const { pathname: matched, params } = useRawCurrentRoute();
    const onError = options?.onError;
    const parse = untyped.parseParams as ParseParamsUntyped;

    // Outside the memo, so every render is checked rather than only the ones that recompute.
    assertRouteMatches('useTypedParams', pathname, matched);

    return useMemo(() => parse(pathname, params, { onError }), [parse, pathname, params, onError]);
  };

  const useTypedSearchParams = (pathname: string, options?: ParseSearchParamsOptions): unknown => {
    const { searchParams } = useRawCurrentRoute();
    const onError = options?.onError;
    const parse = untyped.parseSearchParams as ParseSearchUntyped;

    return useMemo(() => parse(pathname, searchParams, { onError }), [parse, pathname, searchParams, onError]);
  };

  const useCurrentRouteNode = ((pathname?: string) => {
    const { pathname: matched, node } = useRawCurrentRoute();
    if (pathname !== undefined) assertRouteMatches('useCurrentRouteNode', pathname, matched);
    return node;
  }) as UseCurrentRouteNode<TTree>;

  const useRawTypedRouter = (): RawTypedRouter => {
    const router = useRouter();
    const prefix = useMountPrefix();

    return useMemo(() => {
      const hrefOf = (pathname: string, args?: BuildHrefArgs) => joinPathPrefix(prefix, buildHref(pathname, args));

      return {
        push: (pathname, args) => router.push(hrefOf(pathname, args), toNavigationOptions(args)),
        replace: (pathname, args) => router.replace(hrefOf(pathname, args), toNavigationOptions(args)),
        navigate: (pathname, args) => router.navigate(hrefOf(pathname, args), toNavigationOptions(args)),
        prefetch: (pathname, args) => router.prefetch(hrefOf(pathname, args), toNavigationOptions(args)),
        dismissTo: (pathname, args) => router.dismissTo(hrefOf(pathname, args), toNavigationOptions(args)),
        back: () => router.back(),
        canGoBack: () => router.canGoBack(),
        buildHref: hrefOf,
      };
    }, [router, prefix]);
  };

  return {
    ...source,

    Mount,

    TypedLink: createTypedLink<TTree>(useMountPrefix),

    useCurrentRoute,

    /** The declared route pattern of this screen (`/note/[id]`, not `/note/42`). */
    useTypedPathname: () => useRawCurrentRoute().pathname as RoutePaths<TTree> | null,

    /** The tree node behind this screen, checked against the pathname when one is given. */
    useCurrentRouteNode,

    /**
     * The dynamic segments of this screen, typed from the pathname you pass and validated
     * by whatever `paramSchema` each of its segments declared.
     *
     * The pathname is checked against the route the screen actually is, so calling this
     * from a component rendered elsewhere throws instead of returning another route's
     * params under this route's types. A screen left underneath in a stack keeps reading
     * its own route, not the one pushed over it.
     */
    useTypedParams: useTypedParams as TypedRoutes<TTree>['useTypedParams'],

    /**
     * This screen's search params, validated and coerced by the route's schema. Expo Router
     * hands path and query params over in one object; only the query half reaches the schema.
     */
    useTypedSearchParams: useTypedSearchParams as TypedRoutes<TTree>['useTypedSearchParams'],

    useTypedRouter: () => useRawTypedRouter() as TypedRouter<TTree>,

    $types: {} as TypedRoutes<TTree>['$types'],
  };
};

/**
 * Gives a route tree built elsewhere — core's `defineRoutes`, core's `attachMetadata`, a
 * shared feature package — the hooks, `TypedLink` and `Mount`, without declaring it again.
 *
 * ```ts
 * import { bindRoutes } from '@hyeonqyu/typed-router-expo';
 * import { notesRoutes } from '@acme/notes-routes'; // declared with core
 *
 * export const { useTypedRouter, TypedLink, useTypedParams, useTypedSearchParams, useCurrentRoute, Mount } =
 *   bindRoutes(notesRoutes);
 * ```
 *
 * The source's tree, paths and parsers are reused as they are, not rebuilt.
 */
// The tree is read off the source (`TSource['routes']`) rather than inferred back out of
// `RouteTree<TTree>`: solving `TTree` from members like `paths: RoutePaths<TTree>[]` is what
// costs instantiations in proportion to the tree, and gives up on a large one (TS2589 / TS2590).
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any tree is accepted; its type comes from `routes`
export const bindRoutes = <TSource extends RouteTree<any>>(source: TSource): TypedRoutes<TSource['routes']> =>
  bind<TSource['routes']>(source);

const create = <TTree,>(tree: TTree): TypedRoutes<TTree> => bind(createRouteTree(tree));

/**
 * Declares a route tree and returns everything Expo Router needs to navigate it type-safely.
 *
 * ```ts
 * export const routes = defineRoutes({
 *   '': { _metadata: { title: 'Notes' } },
 *   note: { '[id]': { _metadata: { title: 'Note' } } },
 * });
 * ```
 *
 * The keys mirror the files under `app/`: `note/[id].tsx` is `note: { '[id]': … }`.
 * Use `defineRoutes.withMeta<TMetadata, TContext>()` when every node should share a
 * metadata contract.
 */
export const defineRoutes = Object.assign(<const TTree extends RouteTreeInput>(tree: TTree): TypedRoutes<TTree> => create(tree), {
  withMeta:
    <TMetadata extends RouteMetadata, TContext = unknown>() =>
    <const TTree extends RouteTreeInputWithMeta<TMetadata, TContext>>(tree: TTree): TypedRoutes<TTree> =>
      create(tree),
});

/**
 * Attaches metadata to a tree declared elsewhere — typically a shared package that
 * declares only the structure — by pathname, and returns the full adapter on the result.
 *
 * Keys are the source's pathnames. Each entry is merged over the source's `_metadata`;
 * routes left out keep theirs, and `paramSchema` / `searchParamsSchema` stay the
 * source's. The source is not mutated, and the result is a tree of its own: mount it
 * with the result's `Mount`.
 */
export const attachMetadata = <TTree,>(source: { routes: TTree }) =>
  Object.assign(
    <const TPatch extends MetadataPatch<TTree>>(patch: TPatch & OnlyRoutePaths<TTree, TPatch>): TypedRoutes<AttachedTree<TTree, TPatch>> =>
      create<AttachedTree<TTree, TPatch>>(mergeRouteMetadata<TTree, TPatch>(source.routes, patch)),
    {
      withMeta:
        <TMetadata extends RouteMetadata, TContext = unknown>() =>
        <const TPatch extends MetadataPatchWithMeta<TTree, TMetadata, TContext>>(
          patch: TPatch & OnlyRoutePaths<TTree, TPatch>,
        ): TypedRoutes<AttachedTree<TTree, TPatch>> =>
          create<AttachedTree<TTree, TPatch>>(mergeRouteMetadata<TTree, TPatch>(source.routes, patch)),
    },
  );
