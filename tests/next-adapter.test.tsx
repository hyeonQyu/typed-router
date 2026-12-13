// @vitest-environment jsdom

/**
 * The Next.js adapter, actually rendered.
 *
 * Next's navigation hooks need an App Router runtime, which a unit test has no way to
 * stand up — so `next/navigation` and `next/link` are aliased to the stubs next door.
 * What is under test is everything the adapter does *with* those values, which is where
 * all of its own logic lives.
 */
import { attachMetadata as attachCoreMetadata, defineRoutes as defineCoreRoutes } from '@hyeonqyu/typed-router-core';
import { attachMetadata, bindRoutes, defineRoutes, RouteMismatchError, type RouteMetadata } from '@hyeonqyu/typed-router-next';
import { cleanup, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createContext, useCallback, useContext, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { z } from 'zod';
import { runtimeGraph } from './runtime-graph';
import { router, setLocation } from './stubs/next-navigation';

const routes = defineRoutes({
  '': { _metadata: { title: 'Index' } },
  home: { _metadata: { title: 'Home' } },
  products: {
    _metadata: {
      title: 'Products',
      searchParamsSchema: z.object({ page: z.number().default(1), sort: z.enum(['asc', 'desc']).optional() }),
    },
    '[id]': {
      _metadata: { title: 'Detail', paramSchema: z.number() },
      reviews: { _metadata: { title: 'Reviews' } },
    },
  },
  docs: { '[...slug]': { _metadata: { title: 'Docs' } } },
});

/** Puts the app at `url` — the one thing the stubbed `next/navigation` needs to know. */
const at = (url: string, children: ReactNode) => {
  setLocation(url);
  return render(<>{children}</>);
};

const Show = ({ value }: { value: unknown }) => <span data-testid="out">{JSON.stringify(value)}</span>;

const out = (): unknown => JSON.parse(screen.getByTestId('out').textContent ?? 'null');

beforeEach(() => {
  setLocation('/');
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('useTypedParams', () => {
  test('reads the live URL and coerces each segment by its declared schema', () => {
    const Probe = () => <Show value={routes.useTypedParams('/products/[id]')} />;

    at('/products/42', <Probe />);
    expect(out()).toEqual({ id: 42 });
  });

  test('a catch-all keeps its declared name rather than Next s anonymous slug', () => {
    const Probe = () => <Show value={routes.useTypedParams('/docs/[...slug]')} />;

    at('/docs/a/b/c', <Probe />);
    expect(out()).toEqual({ slug: ['a', 'b', 'c'] });
  });

  test('an ancestor route may be read from a component rendered underneath it', () => {
    const Probe = () => <Show value={routes.useTypedParams('/products/[id]')} />;

    at('/products/42/reviews', <Probe />);
    expect(out()).toEqual({ id: 42 });
  });

  test('a pathname the URL did not come from throws, where it used to return another route s params', () => {
    const Probe = () => <Show value={routes.useTypedParams('/products/[id]')} />;

    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => at('/docs/a', <Probe />)).toThrow(/was called under "\/docs\/\[\.\.\.slug\]"/);
  });

  test('a URL matching no declared route throws too', () => {
    const Probe = () => <Show value={routes.useTypedParams('/products/[id]')} />;

    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => at('/nope', <Probe />)).toThrow(/matches no declared route/);
  });
});

describe('useCurrentRouteNode', () => {
  test('with a pathname, it checks the URL came from that route', () => {
    const Probe = () => <Show value={Boolean(routes.useCurrentRouteNode('/products/[id]'))} />;

    at('/products/42', <Probe />);
    expect(out()).toBe(true);
  });

  test('with the wrong pathname it throws', () => {
    const Probe = () => <Show value={Boolean(routes.useCurrentRouteNode('/products/[id]'))} />;

    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => at('/home', <Probe />)).toThrow(/was called under "\/home"/);
  });

  test('without a pathname it stays the unchecked call it always was', () => {
    const Probe = () => <Show value={routes.useCurrentRouteNode() !== null} />;

    at('/home', <Probe />);
    expect(out()).toBe(true);
  });
});

describe('useCurrentRoute and useTypedPathname', () => {
  test('resolve a live URL back to the route it was declared as', () => {
    const Probe = () => {
      const current = routes.useCurrentRoute();
      return <Show value={{ pathname: current.pathname, url: current.url, params: current.params }} />;
    };

    at('/products/42/reviews', <Probe />);
    expect(out()).toEqual({ pathname: '/products/[id]/reviews', url: '/products/42/reviews', params: { id: '42' } });
  });

  test('the root is a route like any other', () => {
    const Probe = () => <Show value={routes.useTypedPathname()} />;

    at('/', <Probe />);
    expect(out()).toBe('/');
  });
});

describe('attachMetadata', () => {
  test('the hooks read the attached metadata and the shared schemas together', () => {
    /** Declared with core, as a shared package would. */
    const shared = defineCoreRoutes({ orders: { '[id]': { _metadata: { paramSchema: z.number() } } } });
    const app = attachMetadata(shared)({ '/orders/[id]': { title: 'Order' } });

    const Probe = () => {
      const current = app.useCurrentRoute();
      return <Show value={{ title: current.metadata?.title, params: app.useTypedParams('/orders/[id]') }} />;
    };

    at('/orders/7', <Probe />);
    expect(out()).toEqual({ title: 'Order', params: { id: 7 } });
  });
});

describe('bindRoutes', () => {
  test('gives a tree declared with core the hooks, reusing its parsers as they are', () => {
    const shared = defineCoreRoutes({ orders: { '[id]': { _metadata: { title: 'Order', paramSchema: z.number() } } } });
    const app = bindRoutes(shared);

    const Probe = () => <Show value={{ pathname: app.useTypedPathname(), params: app.useTypedParams('/orders/[id]') }} />;

    at('/orders/7', <Probe />);
    expect(out()).toEqual({ pathname: '/orders/[id]', params: { id: 7 } });
    expect(app.parseParams).toBe(shared.parseParams);
    expect(app.routes).toBe(shared.routes);
  });
});

describe('useTypedSearchParams', () => {
  test('applies the schema, including its defaults', () => {
    const Probe = () => <Show value={routes.useTypedSearchParams('/products')} />;

    at('/products?sort=desc', <Probe />);
    expect(out()).toEqual({ sort: 'desc', page: 1 });
  });
});

describe('useTypedRouter', () => {
  test('builds the href before handing it to Next s router', () => {
    const Probe = () => {
      const typed = routes.useTypedRouter();
      typed.push('/products/[id]', { params: { id: 42 } });
      typed.replace('/products', { searchParams: { page: 2 } });
      typed.prefetch('/home');
      return <Show value={null} />;
    };

    at('/home', <Probe />);

    expect(router.push).toHaveBeenCalledWith('/products/42', { scroll: undefined });
    expect(router.replace).toHaveBeenCalledWith('/products?page=2', { scroll: undefined });
    expect(router.prefetch).toHaveBeenCalledWith('/home');
  });
});

describe('TypedLink', () => {
  test('renders an anchor whose href is built from the params it was given', () => {
    const { TypedLink } = routes;

    at(
      '/home',
      <TypedLink href="/products/[id]" params={{ id: 42 }}>
        detail
      </TypedLink>,
    );

    expect(screen.getByRole('link', { name: 'detail' }).getAttribute('href')).toBe('/products/42');
  });

  test('search params and hash reach the href too', () => {
    const { TypedLink } = routes;

    at(
      '/home',
      <TypedLink href="/products" searchParams={{ page: 2 }} hash="top">
        list
      </TypedLink>,
    );

    expect(screen.getByRole('link', { name: 'list' }).getAttribute('href')).toBe('/products?page=2#top');
  });
});

describe('useResolveHref', () => {
  const Language = createContext('en');

  // A tree whose `/blog` lives on another domain, as a shared package plus an app's metadata would declare it.
  const linked = bindRoutes(
    attachCoreMetadata(
      defineCoreRoutes({
        home: { _metadata: {} },
        blog: { _metadata: { searchParamsSchema: z.object({ ref: z.string().optional(), tags: z.array(z.string()).optional() }) } },
        products: { '[id]': { _metadata: {} } },
      }),
    ).withMeta<{ href?: (context: { language: string }) => string }>()({
      '/blog': { href: ({ language }) => `https://blog.example.com/${language}` },
    }),
    {
      useResolveHref: () => {
        const language = useContext(Language);
        return useCallback(
          ({ metadata }: { metadata: RouteMetadata }) =>
            (metadata.href as ((c: { language: string }) => string) | undefined)?.({ language }),
          [language],
        );
      },
    },
  );

  test('push, replace and TypedLink go where the resolver says, reading React context to decide', () => {
    const { TypedLink } = linked;
    const Probe = () => {
      const typed = linked.useTypedRouter();
      typed.push('/blog');
      typed.replace('/blog', { scroll: false });
      return <TypedLink href="/blog">blog</TypedLink>;
    };

    setLocation('/home');
    render(
      <Language.Provider value="ko">
        <Probe />
      </Language.Provider>,
    );

    expect(router.push).toHaveBeenCalledWith('https://blog.example.com/ko', { scroll: undefined });
    expect(router.replace).toHaveBeenCalledWith('https://blog.example.com/ko', { scroll: false });
    expect(screen.getByRole('link', { name: 'blog' }).getAttribute('href')).toBe('https://blog.example.com/ko');
  });

  test('a resolved URL keeps the search params and hash the caller passed', () => {
    const { TypedLink } = linked;
    const Probe = () => {
      const typed = linked.useTypedRouter();
      typed.push('/blog', { searchParams: { ref: 'nav' }, hash: 'latest' });
      typed.replace('/blog', { hash: 'top' });
      return (
        <TypedLink href="/blog" searchParams={{ tags: ['a', 'b'] }}>
          blog
        </TypedLink>
      );
    };

    at('/home', <Probe />);

    expect(router.push).toHaveBeenCalledWith('https://blog.example.com/en?ref=nav#latest', { scroll: undefined });
    expect(router.replace).toHaveBeenCalledWith('https://blog.example.com/en#top', { scroll: undefined });
    expect(screen.getByRole('link', { name: 'blog' }).getAttribute('href')).toBe('https://blog.example.com/en?tags=a&tags=b');
  });

  test('a route the resolver returns nothing for keeps its own href', () => {
    const { TypedLink } = linked;
    const Probe = () => {
      linked.useTypedRouter().push('/products/[id]', { params: { id: '7' } });
      return <TypedLink href="/home">home</TypedLink>;
    };

    at('/home', <Probe />);

    expect(router.push).toHaveBeenCalledWith('/products/7', { scroll: undefined });
    expect(screen.getByRole('link', { name: 'home' }).getAttribute('href')).toBe('/home');
  });

  test('prefetch skips a resolved absolute URL but still prefetches a resolved local one', () => {
    const aliased = bindRoutes(defineCoreRoutes({ old: { _metadata: {} }, docs: { _metadata: {} } }), {
      useResolveHref: () => (route) =>
        route.pathname === '/old' ? '/new' : route.pathname === '/docs' ? 'https://docs.example.com' : undefined,
    });
    const Probe = () => {
      const typed = aliased.useTypedRouter();
      typed.prefetch('/docs');
      typed.prefetch('/old');
      return null;
    };

    at('/', <Probe />);

    expect(router.prefetch).toHaveBeenCalledTimes(1);
    expect(router.prefetch).toHaveBeenCalledWith('/new');
  });

  test('the resolver sees the route s pathname, metadata, params, search params and hash', () => {
    const seen = vi.fn(() => undefined);
    const searchParamsSchema = z.object({ tab: z.string().optional() });
    const watched = bindRoutes(defineCoreRoutes({ products: { '[id]': { _metadata: { title: 'Detail', searchParamsSchema } } } }), {
      useResolveHref: () => seen,
    });
    const Probe = () => {
      watched.useTypedRouter().push('/products/[id]', { params: { id: '7' }, searchParams: { tab: 'info' }, hash: 'top' });
      return null;
    };

    at('/', <Probe />);

    expect(seen).toHaveBeenCalledWith({
      pathname: '/products/[id]',
      metadata: { title: 'Detail', searchParamsSchema },
      params: { id: '7' },
      searchParams: { tab: 'info' },
      hash: 'top',
    });
    expect(router.push).toHaveBeenCalledWith('/products/7?tab=info#top', { scroll: undefined });
  });
});

describe('mounting under a path prefix', () => {
  const notesTree = defineCoreRoutes({
    '': { _metadata: { title: 'Notes', searchParamsSchema: z.object({ tag: z.enum(['work', 'home']).optional() }) } },
    note: { '[id]': { _metadata: { title: 'Note', paramSchema: z.number() } } },
  });
  const notes = bindRoutes(notesTree);
  const host = defineRoutes({ '': { _metadata: { title: 'Home' } }, settings: { _metadata: { title: 'Settings' } } });

  const mounted = (prefix: string, url: string, children: ReactNode) => {
    setLocation(url);
    return render(<notes.Mount prefix={prefix}>{children}</notes.Mount>);
  };

  test('the URL loses the prefix before it is read against the tree', () => {
    const Probe = () => {
      const { pathname, url } = notes.useCurrentRoute();
      return (
        <Show
          value={{
            pathname,
            url,
            typed: notes.useTypedPathname(),
            node: notes.useCurrentRouteNode('/note/[id]') !== null,
            params: notes.useTypedParams('/note/[id]'),
          }}
        />
      );
    };

    mounted('/notes', '/notes/note/42', <Probe />);
    expect(out()).toEqual({ pathname: '/note/[id]', url: '/notes/note/42', typed: '/note/[id]', node: true, params: { id: 42 } });
  });

  test('the prefix itself is the tree’s root, and search params read as usual', () => {
    const Probe = () => <Show value={{ pathname: notes.useTypedPathname(), query: notes.useTypedSearchParams('/') }} />;

    mounted('/notes', '/notes?tag=work', <Probe />);
    expect(out()).toEqual({ pathname: '/', query: { tag: 'work' } });
  });

  test('a URL outside the prefix is none of the tree’s routes — compared by segment, not by text', () => {
    const Probe = () => <Show value={notes.useTypedPathname()} />;

    mounted('/notes', '/notesy/note/1', <Probe />);
    expect(out()).toBeNull();
  });

  test('without a Mount the tree lives at `/`: a URL under /notes is not one of its routes', () => {
    const Probe = () => <Show value={notes.useTypedPathname()} />;

    at('/notes/note/42', <Probe />);
    expect(out()).toBeNull();

    const Params = () => <Show value={notes.useTypedParams('/note/[id]')} />;
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => at('/notes/note/42', <Params />)).toThrow(RouteMismatchError);
  });

  test('push, replace, prefetch and TypedLink gain the prefix', () => {
    const Probe = () => {
      const typed = notes.useTypedRouter();
      typed.push('/note/[id]', { params: { id: 42 } });
      typed.replace('/', { searchParams: { tag: 'home' } });
      typed.prefetch('/note/[id]', { params: { id: 7 } });
      return null;
    };

    mounted(
      '/notes',
      '/notes',
      <>
        <Probe />
        <notes.TypedLink href="/note/[id]" params={{ id: 9 }} hash="top">
          deep
        </notes.TypedLink>
        <notes.TypedLink href="/">root</notes.TypedLink>
      </>,
    );

    expect(router.push).toHaveBeenCalledWith('/notes/note/42', { scroll: undefined });
    expect(router.replace).toHaveBeenCalledWith('/notes?tag=home', { scroll: undefined });
    expect(router.prefetch).toHaveBeenCalledWith('/notes/note/7');
    expect(screen.getByRole('link', { name: 'deep' }).getAttribute('href')).toBe('/notes/note/9#top');
    expect(screen.getByRole('link', { name: 'root' }).getAttribute('href')).toBe('/notes');
  });

  test('a Mount moves only its own tree: host links and hooks rendered inside it are untouched', () => {
    const HostProbe = () => <Show value={host.useTypedPathname()} />;

    mounted(
      '/notes',
      '/settings',
      <>
        <host.TypedLink href="/settings">settings</host.TypedLink>
        <notes.TypedLink href="/">notes</notes.TypedLink>
        <HostProbe />
      </>,
    );

    expect(screen.getByRole('link', { name: 'settings' }).getAttribute('href')).toBe('/settings');
    expect(screen.getByRole('link', { name: 'notes' }).getAttribute('href')).toBe('/notes');
    expect(out()).toBe('/settings');
  });

  test('two trees mounted side by side each keep their own prefix', () => {
    const tasks = bindRoutes(defineCoreRoutes({ '': { _metadata: {} }, task: { '[id]': { _metadata: {} } } }));

    render(
      <notes.Mount prefix="/notes">
        <tasks.Mount prefix="/tasks">
          <notes.TypedLink href="/">notes</notes.TypedLink>
          <tasks.TypedLink href="/task/[id]" params={{ id: '1' }}>
            task
          </tasks.TypedLink>
        </tasks.Mount>
      </notes.Mount>,
    );

    expect(screen.getByRole('link', { name: 'notes' }).getAttribute('href')).toBe('/notes');
    expect(screen.getByRole('link', { name: 'task' }).getAttribute('href')).toBe('/tasks/task/1');
  });

  test('binding the same tree twice shares one Mount, and the nearest Mount wins', () => {
    const again = bindRoutes(notesTree);

    render(
      <notes.Mount prefix="/notes">
        <again.TypedLink href="/">outer</again.TypedLink>
        <notes.Mount prefix="/archive/">
          <again.TypedLink href="/">inner</again.TypedLink>
        </notes.Mount>
      </notes.Mount>,
    );

    expect(screen.getByRole('link', { name: 'outer' }).getAttribute('href')).toBe('/notes');
    expect(screen.getByRole('link', { name: 'inner' }).getAttribute('href')).toBe('/archive');
  });

  test('a URL returned by useResolveHref is not a route path, so it is never prefixed', () => {
    const resolved = bindRoutes(notesTree, {
      useResolveHref: () => (route) => (route.pathname === '/' ? '/legacy-notes' : undefined),
    });
    const Probe = () => {
      const typed = resolved.useTypedRouter();
      typed.push('/');
      typed.push('/note/[id]', { params: { id: 1 } });
      return <resolved.TypedLink href="/">list</resolved.TypedLink>;
    };

    mounted('/notes', '/notes', <Probe />);

    expect(router.push).toHaveBeenNthCalledWith(1, '/legacy-notes', { scroll: undefined });
    expect(router.push).toHaveBeenNthCalledWith(2, '/notes/note/1', { scroll: undefined });
    expect(screen.getByRole('link', { name: 'list' }).getAttribute('href')).toBe('/legacy-notes');
  });

  test('a root Mount changes nothing', () => {
    const Probe = () => <Show value={notes.useTypedParams('/note/[id]')} />;

    mounted('/', '/note/5', <Probe />);
    expect(out()).toEqual({ id: 5 });
  });

  test('a prefix still written as a pattern is refused', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<notes.Mount prefix="/workspace/[ws]/notes">{null}</notes.Mount>)).toThrow(/contains the pattern "\[ws\]"/);
  });

  /**
   * `Mount` and `TypedLink` are rendered from server components, where React context does
   * not exist. Every module the package root loads that is not behind `'use client'` must
   * therefore stay clear of it — a regression here would only show up in a real RSC build.
   */
  test('the server-safe half of the entry never touches React context', () => {
    const source = resolve(__dirname, '../packages/next/src');
    const { files } = runtimeGraph(resolve(source, 'index.ts'), { stopAtClientBoundary: true });

    for (const file of files) expect(readFileSync(file, 'utf8'), file).not.toMatch(/\b(createContext|useContext)\b/);
    expect(files.map((file) => file.slice(source.length + 1))).toEqual(
      expect.arrayContaining(['index.ts', 'defineRoutes.tsx', 'TypedLink.tsx', 'mountKey.ts']),
    );
  });
});
