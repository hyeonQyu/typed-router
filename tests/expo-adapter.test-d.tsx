import { defineRoutes as defineCoreRoutes } from '@hyeonqyu/typed-router-core';
import { attachMetadata, bindRoutes, defineRoutes, type MountProps, type TypedLinkProps } from '@hyeonqyu/typed-router-expo';
import { assertRoutesMatchAppDir } from '@hyeonqyu/typed-router-expo/check';
import { useRef } from 'react';
import type { Text } from 'react-native';
import { z } from 'zod';

/**
 * What the Expo adapter adds on top of the shared surface — `Mount`, Expo Router's own
 * navigation calls and options, the prefix-aware `buildHref` — checked in both
 * directions. The shared surface itself is covered by `adapter-parity.test-d.tsx`.
 */

const notesTree = defineCoreRoutes({
  '': { _metadata: { title: 'Notes', searchParamsSchema: z.object({ tag: z.enum(['work', 'home']).optional() }) } },
  note: {
    '[id]': {
      _metadata: { title: 'Note', paramSchema: z.number(), searchParamsSchema: z.object({ mode: z.enum(['view', 'edit']).default('view') }) },
    },
  },
});

const notes = bindRoutes(notesTree);

/* `Mount` takes a prefix and nothing that names a route. */

const MountUsage = () => (
  <notes.Mount prefix="/notes">
    <notes.TypedLink href="/">Notes</notes.TypedLink>
  </notes.Mount>
);

// @ts-expect-error — the prefix is required: a tree mounted nowhere needs no `Mount`
const MountWithoutPrefix = () => <notes.Mount>{null}</notes.Mount>;

const mountProps: MountProps = { prefix: '/workspace/42/notes' };

/* Expo Router's navigation calls, typed against the tree. */

const useRouterBody = () => {
  const router = notes.useTypedRouter();

  router.navigate('/note/[id]', { params: { id: 1 } });
  router.dismissTo('/');
  router.prefetch('/', { searchParams: { tag: 'work' } });
  router.push('/note/[id]', { params: { id: 1 }, withAnchor: true });

  const canGoBack: boolean = router.canGoBack();
  const href: string = router.buildHref('/note/[id]', { params: { id: 1 }, searchParams: { mode: 'edit' } });
  const root: string = router.buildHref('/');

  // @ts-expect-error — `buildHref` is checked like `push`: the segment needs its param
  router.buildHref('/note/[id]');
  // @ts-expect-error — a string is not a valid `[id]` when it declares `z.number()`
  router.navigate('/note/[id]', { params: { id: 'abc' } });
  // @ts-expect-error — `scroll` is the Next.js App Router's option, not Expo Router's
  router.push('/', { scroll: false });
  // @ts-expect-error — hrefs are absolute, so there is no directory to be relative to
  router.push('/', { relativeToDirectory: true });
  // @ts-expect-error — not a declared pathname
  router.dismissTo('/settings');

  return { canGoBack, href, root };
};

/* `TypedLink` forwards Expo Router's `Link` props, ref included. */

const LinkBody = () => {
  const ref = useRef<Text>(null);

  return (
    <>
      <notes.TypedLink href="/note/[id]" params={{ id: 1 }} replace ref={ref}>
        Note
      </notes.TypedLink>
      <notes.TypedLink href="/" searchParams={{ tag: 'home' }} push asChild>
        <></>
      </notes.TypedLink>
      {/* @ts-expect-error — `[id]` needs its param */}
      <notes.TypedLink href="/note/[id]">Note</notes.TypedLink>
      {/* @ts-expect-error — `tag` is one of the declared values */}
      <notes.TypedLink href="/" searchParams={{ tag: 'school' }}>
        Notes
      </notes.TypedLink>
    </>
  );
};

const linkProps: TypedLinkProps<typeof notesTree.routes, '/note/[id]'> = { href: '/note/[id]', params: { id: 1 } };

/* Reading the screen. */

const useReadBody = () => {
  const id: number = notes.useTypedParams('/note/[id]').id;
  const mode: 'view' | 'edit' = notes.useTypedSearchParams('/note/[id]').mode;
  const pathname: '/' | '/note/[id]' | null = notes.useCurrentRoute().pathname;
  const url: string = notes.useCurrentRoute().url;

  // @ts-expect-error — `/` declares no path params
  const nothing: string = notes.useTypedParams('/').id;

  return { id, mode, pathname, url, nothing };
};

/* Declaring with the adapter, with a metadata contract, and attaching metadata, all type the same way. */

const declared = defineRoutes({ settings: { _metadata: { title: 'Settings' } } });
const withMeta = defineRoutes.withMeta<{ icon: string }>()({ settings: { _metadata: { title: 'Settings', icon: 'cog' } } });
const attached = attachMetadata(notesTree).withMeta<{ icon: 'list' | 'note' }>()({ '/': { icon: 'list' } });

const icon: 'list' | 'note' = attached.getMetadata('/').icon;
declared.useTypedRouter().push('/settings');
withMeta.useTypedRouter().push('/settings');

// @ts-expect-error — every node under `withMeta` carries the contract
defineRoutes.withMeta<{ icon: string }>()({ settings: { _metadata: { title: 'Settings' } } });

/* The drift check accepts any routes object, without its React Native types. */

const checkTree = () => {
  assertRoutesMatchAppDir(notes, 'src/app');
  assertRoutesMatchAppDir(notesTree, 'src/app/notes', { ignore: ['/debug'], extensions: ['tsx'] });
};

export { checkTree, icon, LinkBody, linkProps, MountUsage, MountWithoutPrefix, mountProps, useReadBody, useRouterBody };
