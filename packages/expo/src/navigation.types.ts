import type { HasRequiredKeys, RouteArgs } from '@hyeonqyu/typed-router-core';
import type { ImperativeRouter } from 'expo-router';

/** What expo-router's `router.push` accepts as its second argument. */
type ExpoNavigationOptions = NonNullable<Parameters<ImperativeRouter['push']>[1]>;

/**
 * Expo Router navigation options layered on top of the shared route args. The adapter
 * builds absolute hrefs, so `relativeToDirectory` has nothing to act on and is left out.
 */
export type NavigateOptions = Pick<ExpoNavigationOptions, 'withAnchor' | 'dangerouslySingular'>;

export type NavigateArgs<TTree, TPath extends string> = RouteArgs<TTree, TPath> & NavigateOptions;

/**
 * Makes the argument object optional when the route requires nothing, so
 * `push('/settings')` is legal while `push('/note/[id]')` is a compile error.
 */
export type NavigateArgsTuple<TTree, TPath extends string> =
  HasRequiredKeys<RouteArgs<TTree, TPath>> extends true ? [args: NavigateArgs<TTree, TPath>] : [args?: NavigateArgs<TTree, TPath>];
