/**
 * Stands in for `expo-router` under vitest, via an alias in `vitest.config.mts`.
 *
 * The real package needs a React Native runtime and a navigation container, which a unit
 * test cannot stand up. What the adapter takes from it is small: the route info of the
 * screen a component renders in, the imperative router, and `Link`. These stand-ins
 * reproduce exactly that, so what is under test is everything the adapter does with them.
 *
 * Route info is per screen in Expo Router — a screen left underneath in a stack keeps
 * its own — so it is provided by `<Screen>` here rather than held in one global.
 */
import { createContext, useContext, type ReactElement, type ReactNode } from 'react';
import { vi } from 'vitest';

export type StubRouteInfo = {
  pathname: string;
  segments: string[];
  params: Record<string, unknown>;
};

const isGroup = (segment: string): boolean => segment.startsWith('(') && segment.endsWith(')');

/**
 * The route info Expo Router builds for a screen: its file segments, the params bag that
 * mixes path and query params, and the live pathname those resolve to.
 */
export const screenInfo = (segments: string[], params: Record<string, unknown> = {}): StubRouteInfo => {
  const parts = segments.filter((segment) => !isGroup(segment)).flatMap((segment) => {
    const catchAll = /^\[\.\.\.(.+)\]$/.exec(segment);
    if (catchAll) {
      const value = params[catchAll[1]];
      return Array.isArray(value) ? value.map(String) : value === undefined ? [] : [String(value)];
    }

    const dynamic = /^\[(.+)\]$/.exec(segment);
    return dynamic ? [String(params[dynamic[1]])] : [segment];
  });

  return { pathname: `/${parts.join('/')}`, segments, params };
};

const ScreenContext = createContext<StubRouteInfo | undefined>(undefined);

/** Renders `children` as the content of one screen with the given route info. */
export const Screen = ({ info, children }: { info: StubRouteInfo; children?: ReactNode }): ReactElement => (
  <ScreenContext.Provider value={info}>{children}</ScreenContext.Provider>
);

export const useCurrentRouteInfo = (): StubRouteInfo | undefined => useContext(ScreenContext);

export const router = {
  push: vi.fn(),
  replace: vi.fn(),
  navigate: vi.fn(),
  prefetch: vi.fn(),
  dismissTo: vi.fn(),
  back: vi.fn(),
  canGoBack: vi.fn(() => true),
};

export const useRouter = (): typeof router => router;

type StubLinkProps = {
  href: string;
  children?: ReactNode;
  replace?: boolean;
  push?: boolean;
  testID?: string;
};

/** A plain anchor, enough to read back the href `TypedLink` handed over and the props it forwarded. */
export const Link = ({ href, children, replace, push, testID }: StubLinkProps): ReactElement => (
  <a href={href} data-testid={testID} data-replace={replace ? '' : undefined} data-push={push ? '' : undefined}>
    {children}
  </a>
);
