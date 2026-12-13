import {
  assertRouteMatches,
  buildHref,
  createRouteTree,
  joinPathPrefix,
  mergeRouteMetadata,
  normalizePathPrefix,
  stripPathPrefix,
  type AttachedTree,
  type MetadataPatch,
  type MetadataPatchWithMeta,
  type OnlyRoutePaths,
  type ParsePathParamsOptions,
  type ParseSearchParamsOptions,
  type PathParamsOutput,
  type RouteMatch,
  type RouteMetadata,
  type RoutePaths,
  type RouteTree,
  type RouteTreeInput,
  type RouteTreeInputWithMeta,
  type SearchParamsOutput,
  type UseCurrentRouteNode,
} from '@hyeonqyu/typed-router-core';
import { createContext, useContext, useMemo, type Context, type ReactElement, type ReactNode, type Ref } from 'react';
import { useLocation, useNavigate, useRoutes, type RouteObject } from 'react-router-dom';
import type { NavigateArgsTuple, RawNavigateArgs } from './navigation.types';
import { toRouteObjects } from './toRouteObjects';
import { createTypedLink, type TypedLinkProps } from './TypedLink';

export type CurrentRoute<TTree> = {
  /** The declared route pattern, e.g. `/products/[id]` — `null` when nothing matches. */
  pathname: RoutePaths<TTree> | null;
  /** The live URL pathname, mount prefix included, e.g. `/products/123`. */
  url: string;
  node: RouteMatch['node'] | null;
  metadata: RouteMetadata | null;
  params: Record<string, string | string[]>;
};

export type TypedRouter<TTree> = {
  push: <TPath extends RoutePaths<TTree>>(pathname: TPath, ...args: NavigateArgsTuple<TTree, TPath>) => void;
  replace: <TPath extends RoutePaths<TTree>>(pathname: TPath, ...args: NavigateArgsTuple<TTree, TPath>) => void;
  /**
   * No-op in React Router's library mode, which has no client-side prefetching.
   * Kept so navigation code ports between the React and Next.js adapters unchanged.
   */
  prefetch: <TPath extends RoutePaths<TTree>>(pathname: TPath, ...args: NavigateArgsTuple<TTree, TPath>) => void;
  back: () => void;
  forward: () => void;
  /** Re-navigates to the current entry, re-running loaders in a data router. */
  refresh: () => void;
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
   * the prefix, and the current URL loses it before it is read against the tree.
   * Without a `Mount` above it, the tree lives at `/` and behaves as if there were none.
   *
   * ```tsx
   * createBrowserRouter([
   *   {
   *     element: (
   *       <notesRoutes.Mount prefix="/notes">
   *         <Outlet />
   *       </notesRoutes.Mount>
   *     ),
   *     children: [{ path: 'notes', children: notesRoutes.toRouteObjects() }, ...hostRoutes.toRouteObjects()],
   *   },
   * ]);
   * ```
   *
   * The route objects are nested under the prefix by the host; `Mount` tells the hooks and
   * links where they are. It only moves this tree — the host's own routes, rendered in the
   * same place, are untouched.
   */
  Mount: (props: MountProps) => ReactElement;
  TypedLink: <TPath extends RoutePaths<TTree>>(props: TypedLinkProps<TTree, TPath> & { ref?: Ref<HTMLAnchorElement> }) => ReactElement;
  /** Plain React Router `RouteObject[]` built from the tree — yours to modify. */
  toRouteObjects: () => RouteObject[];
  /** Renders the generated routes. Convenience wrapper over `useRoutes(toRouteObjects())`. */
  TypedRoutes: () => ReactElement | null;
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

type RawTypedRouter = {
  push: (pathname: string, args?: RawNavigateArgs) => void;
  replace: (pathname: string, args?: RawNavigateArgs) => void;
  prefetch: (pathname: string, args?: RawNavigateArgs) => void;
  back: () => void;
  forward: () => void;
  refresh: () => void;
};

/**
 * One mount context per declared tree, keyed by the frozen tree object. Binding the same
 * tree twice — a feature package and the app that hosts it both calling `bindRoutes` —
 * therefore yields one `Mount`, and a `Mount` from either binding moves both.
 */
const mountContexts = new WeakMap<object, Context<string>>();

const mountContextOf = (tree: object): Context<string> => {
  let context = mountContexts.get(tree);

  if (!context) {
    context = createContext('/');
    context.displayName = 'TypedRouterMount';
    mountContexts.set(tree, context);
  }

  return context;
};

const bind = <TTree,>(routes: RouteTree<TTree>): TypedRoutes<TTree> => {
  type Pathname = RoutePaths<TTree>;

  const MountContext = mountContextOf(routes.routes as object);

  /** Where this tree lives in the URL: the nearest `Mount`'s prefix, `/` without one. */
  const useMountPrefix = (): string => useContext(MountContext);

  const Mount = ({ prefix, children }: MountProps): ReactElement => (
    <MountContext.Provider value={normalizePathPrefix(prefix)}>{children}</MountContext.Provider>
  );

  const buildRouteObjects = () => toRouteObjects(routes.routes);

  /** Resolves the live URL back to the declared route it came from. */
  const useCurrentRoute = (): CurrentRoute<TTree> => {
    const { pathname: url } = useLocation();
    const prefix = useMountPrefix();

    return useMemo(() => {
      // A URL outside the mount prefix is none of this tree's routes.
      const own = stripPathPrefix(prefix, url);
      const matched = own === null ? null : routes.match(own);

      return {
        pathname: (matched?.path ?? null) as Pathname | null,
        url,
        node: matched?.node ?? null,
        metadata: (matched?.metadata as RouteMetadata | undefined) ?? null,
        params: matched?.params ?? {},
      };
    }, [url, prefix]);
  };

  /** The current path params, validated and coerced by each segment's declared schema. */
  const useTypedParams = <TPath extends Pathname>(pathname: TPath, options?: ParsePathParamsOptions): PathParamsOutput<TPath, TTree> => {
    const { pathname: matched, params } = useCurrentRoute();
    const onError = options?.onError;

    // Outside the memo, so every render is checked rather than only the ones that recompute.
    assertRouteMatches('useTypedParams', pathname, matched);

    return useMemo(() => routes.parseParams(pathname, params, { onError }), [pathname, params, onError]);
  };

  /** The tree node behind the current URL, checked against the pathname when one is given. */
  const useCurrentRouteNode = ((pathname?: Pathname) => {
    const { pathname: matched, node } = useCurrentRoute();
    if (pathname !== undefined) assertRouteMatches('useCurrentRouteNode', pathname, matched);
    return node;
  }) as UseCurrentRouteNode<TTree>;

  /** The current search params, validated and coerced by the route's schema. */
  const useTypedSearchParams = <TPath extends Pathname>(
    pathname: TPath,
    options?: ParseSearchParamsOptions,
  ): SearchParamsOutput<TTree, TPath> => {
    const { search } = useLocation();
    const onError = options?.onError;

    return useMemo(
      () => routes.parseSearchParams(pathname, Array.from(new URLSearchParams(search).entries()), { onError }),
      [pathname, search, onError],
    );
  };

  const useRawTypedRouter = (): RawTypedRouter => {
    const navigate = useNavigate();
    const prefix = useMountPrefix();

    return useMemo(() => {
      const toHref = (pathname: string, args?: RawNavigateArgs) => joinPathPrefix(prefix, buildHref(pathname, args));

      return {
        push: (pathname, args) => navigate(toHref(pathname, args), args),
        replace: (pathname, args) => navigate(toHref(pathname, args), { ...args, replace: true }),
        prefetch: () => undefined,
        back: () => navigate(-1),
        forward: () => navigate(1),
        refresh: () => navigate(0),
      };
    }, [navigate, prefix]);
  };

  return {
    ...routes,

    Mount,

    TypedLink: createTypedLink<TTree>(useMountPrefix),

    toRouteObjects: buildRouteObjects,

    TypedRoutes: () => useRoutes(buildRouteObjects()),

    useCurrentRoute,

    /** The declared route pattern of the current URL (`/products/[id]`, not `/products/123`). */
    useTypedPathname: () => useCurrentRoute().pathname,

    useCurrentRouteNode,

    /**
     * The dynamic segments of the current URL, typed from the pathname you pass and
     * validated by whatever `paramSchema` each of its segments declared.
     * Read from the URL rather than `useParams()`, so catch-alls keep their declared
     * name instead of React Router's anonymous `*`.
     *
     * The pathname is checked against the route the URL actually matched, so calling
     * this from a component rendered elsewhere throws instead of returning another
     * route's params under this route's types.
     */
    useTypedParams,

    useTypedSearchParams,

    useTypedRouter: () => useRawTypedRouter() as TypedRouter<TTree>,

    $types: {} as TypedRoutes<TTree>['$types'],
  };
};

/**
 * Gives a route tree built elsewhere — core's `defineRoutes`, core's `attachMetadata`, a
 * shared feature package — the hooks, `TypedLink`, `toRouteObjects` and `Mount`, without
 * declaring it again.
 *
 * ```ts
 * import { bindRoutes } from '@hyeonqyu/typed-router-react';
 * import { notesTree } from '@acme/notes-routes'; // declared with core
 *
 * export const notesRoutes = bindRoutes(notesTree);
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
 * Declares a route tree and returns everything React Router needs to navigate it
 * type-safely — including the router configuration itself.
 *
 * ```tsx
 * export const routes = defineRoutes({
 *   products: {
 *     _metadata: { title: 'Products', element: <ProductList /> },
 *     '[id]': { _metadata: { title: 'Detail', element: <ProductDetail /> } },
 *   },
 * });
 *
 * createBrowserRouter(routes.toRouteObjects());
 * ```
 *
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
 * declares only the structure — by pathname, and returns the full adapter on the result,
 * so the hooks, `TypedLink` and `toRouteObjects` see it like any other.
 *
 * ```ts
 * export const routes = attachMetadata(accountRoutes).withMeta<{ title: TranslationKey }>()({
 *   '/info': { title: 'GNB_USER_INFO' },
 * });
 * ```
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
