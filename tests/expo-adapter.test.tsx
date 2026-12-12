// @vitest-environment jsdom

/**
 * The Expo Router adapter, actually rendered.
 *
 * `expo-router` is aliased to a stub that provides per-screen route info through
 * `<Screen>`, the imperative router and a plain-anchor `Link`. What is under test is
 * everything the adapter does with those: reading a screen back to its declared route,
 * splitting Expo Router's one params bag into path and query halves, and mounting a tree
 * under a path prefix.
 */
import { defineRoutes as defineCoreRoutes, PathParamsParseError, RouteMismatchError, SearchParamsParseError } from '@hyeonqyu/typed-router-core';
import { bindRoutes, defineRoutes } from '@hyeonqyu/typed-router-expo';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { z } from 'zod';
import { router, Screen, screenInfo } from './stubs/expo-router';

const notesTree = defineCoreRoutes({
  '': { _metadata: { title: 'Notes', searchParamsSchema: z.object({ tag: z.enum(['work', 'home']).optional() }) } },
  note: {
    '[id]': {
      _metadata: {
        title: 'Note',
        paramSchema: z.number(),
        searchParamsSchema: z.object({ mode: z.enum(['view', 'edit']).default('view') }),
      },
      comments: { _metadata: { title: 'Comments' } },
    },
  },
  docs: { '[...slug]': { _metadata: { title: 'Docs' } } },
});

const notes = bindRoutes(notesTree);

/** The host app's own tree, rendered next to the mounted feature. */
const host = defineRoutes({
  '': { _metadata: { title: 'Home' } },
  settings: { _metadata: { title: 'Settings' } },
});

/** Renders `children` as the content of a screen with these file segments and params. */
const on = (segments: string[], params: Record<string, unknown>, children: ReactNode) =>
  render(<Screen info={screenInfo(segments, params)}>{children}</Screen>);

const Show = ({ id = 'out', value }: { id?: string; value: unknown }) => <span data-testid={id}>{JSON.stringify(value)}</span>;

const out = (id = 'out'): unknown => JSON.parse(screen.getByTestId(id).textContent ?? 'null');

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('reading the current screen', () => {
  test('useTypedParams reads the screen and coerces each segment by its declared schema', () => {
    const Probe = () => <Show value={notes.useTypedParams('/note/[id]')} />;

    on(['note', '[id]'], { id: '42' }, <Probe />);
    expect(out()).toEqual({ id: 42 });
  });

  test('useTypedSearchParams sees only the query half of the params bag', () => {
    const Probe = () => <Show value={notes.useTypedSearchParams('/note/[id]')} />;

    on(['note', '[id]'], { id: '42', mode: 'edit', '#': 'top' }, <Probe />);
    expect(out()).toEqual({ mode: 'edit' });
  });

  test('a path param never leaks into the search params, even when the schema would accept it', () => {
    const Probe = () => <Show value={notes.useTypedSearchParams('/note/[id]', { onError: 'raw' })} />;

    on(['note', '[id]'], { id: '42' }, <Probe />);
    expect(out()).toEqual({ mode: 'view' });
  });

  test('search-param defaults apply when the query is empty', () => {
    const Probe = () => <Show value={notes.useTypedSearchParams('/note/[id]')} />;

    on(['note', '[id]'], { id: '42' }, <Probe />);
    expect(out()).toEqual({ mode: 'view' });
  });

  test('a deep link with a bad query value throws SearchParamsParseError, or falls back on request', () => {
    const Strict = () => <Show value={notes.useTypedSearchParams('/note/[id]')} />;
    const Lenient = () => <Show value={notes.useTypedSearchParams('/note/[id]', { onError: 'default' })} />;

    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => on(['note', '[id]'], { id: '1', mode: 'delete' }, <Strict />)).toThrow(SearchParamsParseError);

    on(['note', '[id]'], { id: '1', mode: 'delete' }, <Lenient />);
    expect(out()).toEqual({ mode: 'view' });
  });

  test('a deep link with a bad path segment throws PathParamsParseError', () => {
    const Probe = () => <Show value={notes.useTypedParams('/note/[id]')} />;

    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => on(['note', '[id]'], { id: 'abc' }, <Probe />)).toThrow(PathParamsParseError);
  });

  test('a nested route reads its ancestor segment', () => {
    const Probe = () => <Show value={notes.useTypedParams('/note/[id]/comments')} />;

    on(['note', '[id]', 'comments'], { id: '7' }, <Probe />);
    expect(out()).toEqual({ id: 7 });
  });

  test('a catch-all reads back as a list, even when Expo Router hands over one segment', () => {
    const Probe = () => <Show value={notes.useTypedParams('/docs/[...slug]')} />;

    on(['docs', '[...slug]'], { slug: ['guide', 'intro'] }, <Probe />);
    expect(out()).toEqual({ slug: ['guide', 'intro'] });

    cleanup();
    on(['docs', '[...slug]'], { slug: 'guide' }, <Probe />);
    expect(out()).toEqual({ slug: ['guide'] });
  });

  test('route groups in the file path are transparent', () => {
    const Probe = () => <Show value={notes.useCurrentRoute().pathname} />;

    on(['(tabs)', 'note', '[id]'], { id: '1' }, <Probe />);
    expect(out()).toBe('/note/[id]');
  });

  test('useCurrentRoute reports the declared route, the live pathname and the metadata', () => {
    const Probe = () => {
      const { pathname, url, metadata, params } = notes.useCurrentRoute();
      return <Show value={{ pathname, url, title: metadata?.title, params }} />;
    };

    on(['note', '[id]'], { id: '42', mode: 'edit' }, <Probe />);
    expect(out()).toEqual({ pathname: '/note/[id]', url: '/note/42', title: 'Note', params: { id: '42' } });
  });

  test('the root route is `/`', () => {
    const Probe = () => <Show value={notes.useTypedPathname()} />;

    on([], {}, <Probe />);
    expect(out()).toBe('/');
  });

  test('a screen that is none of the tree’s routes reads as null, and useTypedParams refuses it', () => {
    const Path = () => <Show value={notes.useTypedPathname()} />;
    const Params = () => <Show value={notes.useTypedParams('/note/[id]')} />;

    on(['+not-found'], { 'not-found': ['nope'] }, <Path />);
    expect(out()).toBeNull();

    cleanup();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => on(['+not-found'], { 'not-found': ['nope'] }, <Params />)).toThrow(RouteMismatchError);
  });

  test('useTypedParams throws when the screen is another route', () => {
    const Probe = () => <Show value={notes.useTypedParams('/note/[id]')} />;

    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => on(['docs', '[...slug]'], { slug: ['a'] }, <Probe />)).toThrow(RouteMismatchError);
  });

  test('useCurrentRouteNode checks the pathname it is given', () => {
    const Good = () => <Show value={(notes.useCurrentRouteNode('/note/[id]') as { _metadata: { title: string } })._metadata.title} />;
    const Bad = () => <Show value={notes.useCurrentRouteNode('/docs/[...slug]')} />;

    on(['note', '[id]'], { id: '1' }, <Good />);
    expect(out()).toBe('Note');

    cleanup();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => on(['note', '[id]'], { id: '1' }, <Bad />)).toThrow(RouteMismatchError);
  });

  test('outside any screen there is no current route', () => {
    const Probe = () => {
      const { pathname, url } = notes.useCurrentRoute();
      return <Show value={{ pathname, url }} />;
    };

    render(<Probe />);
    expect(out()).toEqual({ pathname: null, url: '' });
  });

  /**
   * The case the per-screen route info exists for: in a stack, the screen underneath stays
   * mounted while another is pushed over it. Reading the *focused* URL there would hand it
   * the top screen's id — or throw, once the top screen is a different route.
   */
  test('a screen left underneath in a stack keeps reading its own route', () => {
    const Probe = ({ id }: { id: string }) => <Show id={id} value={notes.useTypedParams('/note/[id]')} />;

    render(
      <>
        <Screen info={screenInfo(['note', '[id]'], { id: '1' })}>
          <Probe id="below" />
        </Screen>
        <Screen info={screenInfo(['docs', '[...slug]'], { slug: ['a'] })}>
          <span />
        </Screen>
        <Screen info={screenInfo(['note', '[id]'], { id: '2' })}>
          <Probe id="top" />
        </Screen>
      </>,
    );

    expect(out('below')).toEqual({ id: 1 });
    expect(out('top')).toEqual({ id: 2 });
  });
});

describe('navigating', () => {
  test('push, replace, navigate, prefetch and dismissTo build the href from the tree', () => {
    const Probe = () => {
      const typed = notes.useTypedRouter();
      typed.push('/note/[id]', { params: { id: 1 }, searchParams: { mode: 'edit' } });
      typed.replace('/', { searchParams: { tag: 'work' } });
      typed.navigate('/note/[id]', { params: { id: 2 } });
      typed.prefetch('/docs/[...slug]', { params: { slug: ['a', 'b'] } });
      typed.dismissTo('/');
      return null;
    };

    on([], {}, <Probe />);

    expect(router.push).toHaveBeenCalledWith('/note/1?mode=edit', undefined);
    expect(router.replace).toHaveBeenCalledWith('/?tag=work', undefined);
    expect(router.navigate).toHaveBeenCalledWith('/note/2', undefined);
    expect(router.prefetch).toHaveBeenCalledWith('/docs/a/b', undefined);
    expect(router.dismissTo).toHaveBeenCalledWith('/', undefined);
  });

  test('Expo Router options reach the router, and only the ones that were set', () => {
    const Probe = () => {
      notes.useTypedRouter().push('/note/[id]', { params: { id: 1 }, withAnchor: true });
      return null;
    };

    on([], {}, <Probe />);
    expect(router.push).toHaveBeenCalledWith('/note/1', { withAnchor: true });
  });

  test('back and canGoBack are passed through', () => {
    const Probe = () => {
      const typed = notes.useTypedRouter();
      typed.back();
      return <Show value={typed.canGoBack()} />;
    };

    on([], {}, <Probe />);
    expect(router.back).toHaveBeenCalledOnce();
    expect(out()).toBe(true);
  });

  test('TypedLink renders the built href and forwards Link props', () => {
    on(
      [],
      {},
      <notes.TypedLink href="/note/[id]" params={{ id: 3 }} searchParams={{ mode: 'edit' }} hash="top" replace testID="link">
        Note 3
      </notes.TypedLink>,
    );

    const link = screen.getByTestId('link');
    expect(link.getAttribute('href')).toBe('/note/3?mode=edit#top');
    expect(link.hasAttribute('data-replace')).toBe(true);
  });
});

describe('mounting under a path prefix', () => {
  const mounted = (prefix: string, segments: string[], params: Record<string, unknown>, children: ReactNode) =>
    render(
      <notes.Mount prefix={prefix}>
        <Screen info={screenInfo(segments, params)}>{children}</Screen>
      </notes.Mount>,
    );

  test('the screen loses the prefix before it is read against the tree', () => {
    const Probe = () => {
      const { pathname, url } = notes.useCurrentRoute();
      return <Show value={{ pathname, url, params: notes.useTypedParams('/note/[id]') }} />;
    };

    mounted('/notes', ['notes', 'note', '[id]'], { id: '7' }, <Probe />);
    expect(out()).toEqual({ pathname: '/note/[id]', url: '/notes/note/7', params: { id: 7 } });
  });

  test('the prefix itself is the tree’s root', () => {
    const Probe = () => <Show value={notes.useTypedPathname()} />;

    mounted('/notes', ['notes'], {}, <Probe />);
    expect(out()).toBe('/');
  });

  test('a prefix with a host segment filled in matches the screen, and the host param stays out of the query', () => {
    const Probe = () => (
      <Show value={{ params: notes.useTypedParams('/note/[id]'), query: notes.useTypedSearchParams('/note/[id]', { onError: 'raw' }) }} />
    );

    mounted('/workspace/42/notes', ['workspace', '[ws]', 'notes', 'note', '[id]'], { ws: '42', id: '7', mode: 'edit' }, <Probe />);
    expect(out()).toEqual({ params: { id: 7 }, query: { mode: 'edit' } });
  });

  test('a screen outside the prefix is none of the tree’s routes', () => {
    const Probe = () => <Show value={notes.useTypedPathname()} />;

    mounted('/notes', ['settings'], {}, <Probe />);
    expect(out()).toBeNull();

    cleanup();
    mounted('/workspace/42/notes', ['workspace', '[ws]', 'notes'], { ws: '43' }, <Probe />);
    expect(out()).toBeNull();
  });

  /**
   * Expo Router keeps one value per param name, the deepest segment's: a host `[id]` above
   * a feature `[id]` reaches the screen as the feature's value alone. Comparing the prefix
   * against it would quietly read the screen as outside the mount.
   */
  test('a host segment in the prefix that shares a name with the tree’s is refused, saying why', () => {
    const Probe = () => <Show value={notes.useTypedPathname()} />;

    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => mounted('/workspace/42/notes', ['workspace', '[id]', 'notes', 'note', '[id]'], { id: '7' }, <Probe />)).toThrow(
      /dynamic segment "\[id\]".*rename one of them/s,
    );
  });

  test('a host screen elsewhere is never refused for a shared name — it is simply outside the mount', () => {
    const Probe = () => <Show value={notes.useTypedPathname()} />;

    mounted('/workspace/42/notes', ['workspace', '[id]', 'members', '[id]'], { id: '7' }, <Probe />);
    expect(out()).toBeNull();
  });

  test('without a Mount the tree lives at `/`, so a screen under /notes is not one of its routes', () => {
    const Probe = () => <Show value={notes.useTypedPathname()} />;

    on(['notes', 'note', '[id]'], { id: '7' }, <Probe />);
    expect(out()).toBeNull();
  });

  test('outgoing hrefs gain the prefix: router calls, TypedLink and the router’s buildHref', () => {
    const Probe = () => {
      const typed = notes.useTypedRouter();
      typed.push('/note/[id]', { params: { id: 7 }, searchParams: { mode: 'edit' } });
      typed.replace('/');
      return <Show value={{ built: typed.buildHref('/note/[id]', { params: { id: 8 } }), plain: notes.buildHref('/note/[id]', { params: { id: 8 } }) }} />;
    };

    mounted(
      '/notes',
      ['notes'],
      {},
      <>
        <Probe />
        <notes.TypedLink href="/note/[id]" params={{ id: 9 }} testID="deep">
          Note 9
        </notes.TypedLink>
        <notes.TypedLink href="/" searchParams={{ tag: 'home' }} testID="root">
          Notes
        </notes.TypedLink>
      </>,
    );

    expect(router.push).toHaveBeenCalledWith('/notes/note/7?mode=edit', undefined);
    expect(router.replace).toHaveBeenCalledWith('/notes', undefined);
    // `routes.buildHref` is a plain function and cannot know where the tree is mounted.
    expect(out()).toEqual({ built: '/notes/note/8', plain: '/note/8' });
    expect(screen.getByTestId('deep').getAttribute('href')).toBe('/notes/note/9');
    expect(screen.getByTestId('root').getAttribute('href')).toBe('/notes?tag=home');
  });

  test('a Mount moves only its own tree: host links rendered inside it are untouched', () => {
    const HostProbe = () => <Show value={host.useTypedPathname()} />;

    mounted(
      '/notes',
      ['settings'],
      {},
      <>
        <host.TypedLink href="/settings" testID="host-link">
          Settings
        </host.TypedLink>
        <notes.TypedLink href="/" testID="notes-link">
          Notes
        </notes.TypedLink>
        <HostProbe />
      </>,
    );

    expect(screen.getByTestId('host-link').getAttribute('href')).toBe('/settings');
    expect(screen.getByTestId('notes-link').getAttribute('href')).toBe('/notes');
    expect(out()).toBe('/settings');
  });

  test('binding the same tree twice shares one Mount', () => {
    const again = bindRoutes(notesTree);

    render(
      <notes.Mount prefix="/notes">
        <again.TypedLink href="/" testID="again">
          Notes
        </again.TypedLink>
      </notes.Mount>,
    );

    expect(screen.getByTestId('again').getAttribute('href')).toBe('/notes');
  });

  test('the nearest Mount wins', () => {
    render(
      <notes.Mount prefix="/notes">
        <notes.Mount prefix="/archive">
          <notes.TypedLink href="/" testID="inner">
            Notes
          </notes.TypedLink>
        </notes.Mount>
      </notes.Mount>,
    );

    expect(screen.getByTestId('inner').getAttribute('href')).toBe('/archive');
  });

  test('a root Mount changes nothing', () => {
    const Probe = () => <Show value={notes.useTypedParams('/note/[id]')} />;

    mounted('/', ['note', '[id]'], { id: '5' }, <Probe />);
    expect(out()).toEqual({ id: 5 });
  });

  test('a prefix still written as a pattern is refused', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<notes.Mount prefix="/workspace/[ws]/notes">{null}</notes.Mount>)).toThrow(/contains the pattern "\[ws\]"/);
  });
});
