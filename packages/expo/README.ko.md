# @hyeonqyu/typed-router-expo

[English](./README.md) | **한국어**

Expo Router를 위한 타입 안전 라우팅입니다. typed-router가 처음이라면 [프로젝트 개요](../../README.ko.md)에서 왜 만들어졌는지와 라우트 트리가 일반적으로 어떻게 동작하는지를 먼저 확인하세요. 이 문서는 Expo Router 전용 완결 가이드입니다: 설치, 선언, 사용.

```bash
npx expo install @hyeonqyu/typed-router-expo zod
```

peer 의존성: `expo-router` 57 이상, `react` 19, `react-native`. `zod`는 선택입니다 — 어떤 [Standard Schema](https://standardschema.dev) 검증기든 동작하고, 쿼리 키 이름만 지정하는 라우트는 검증기가 필요 없습니다.

## 1. 트리 선언하기

키는 `app/` 아래 파일을 그대로 따릅니다. Next.js와 같습니다: `note/[id].tsx`는 `note: { '[id]': … }`, `index.tsx`는 빈 키 `''`, `(tabs)`는 URL 세그먼트를 만들지 않는 라우트 그룹입니다. Expo Router에는 선택적 catch-all이 없으므로 — `[[...rest]]`를 글자 그대로의 이름으로 읽습니다 — catch-all은 `[...rest]`로 선언하세요.

```ts
// src/routes.ts
import { defineRoutes } from '@hyeonqyu/typed-router-expo';
import { z } from 'zod';

export const routes = defineRoutes({
  '': {
    _metadata: { title: 'Notes', searchParamsSchema: z.object({ tag: z.enum(['work', 'home']).optional() }) },
  },
  note: {
    '[id]': {
      _metadata: {
        title: 'Note',
        paramSchema: z.number().int().positive(),
        searchParamsSchema: z.object({ mode: z.enum(['view', 'edit']).default('view') }),
      },
    },
  },
});

export const { TypedLink, useCurrentRoute, useTypedParams, useTypedRouter, useTypedSearchParams } = routes;
```

프로바이더도, 앱을 감쌀 것도 없습니다. 어떤 화면이 존재하는지는 여전히 `app/` 디렉터리가 정합니다. 둘이 일치하는지는 [6절](#6-트리와-app을-맞춰-두기)에서 확인합니다.

## 2. 이동하기

```tsx
import { useTypedRouter } from '../routes';

function Actions() {
  const router = useTypedRouter();

  router.push('/note/[id]', { params: { id: 42 }, searchParams: { mode: 'edit' } });
  router.replace('/', { searchParams: { tag: 'work' } });
  router.navigate('/note/[id]', { params: { id: 7 } }); // 스택에 있으면 그 화면으로 돌아가고, 없으면 push
  router.dismissTo('/');                                // `/`에 닿을 때까지 쌓인 화면을 닫음
  router.prefetch('/note/[id]', { params: { id: 8 } });
  router.back();
  router.canGoBack();
}
```

각 호출은 다른 어댑터와 똑같이 그 경로에 트리가 선언한 `params`와 `searchParams`를 정확히 받습니다. Expo Router 고유 옵션 `withAnchor`, `dangerouslySingular`도 같은 객체에 넣습니다. `forward()`와 `refresh()`는 없습니다: 네이티브 스택에는 둘 다 없기 때문입니다.

## 3. 링크

```tsx
import { TypedLink } from '../routes';

<TypedLink href="/note/[id]" params={{ id: 42 }}>Note 42</TypedLink>
<TypedLink href="/" searchParams={{ tag: 'home' }} replace>Home notes</TypedLink>
```

`TypedLink`는 Expo Router의 `Link`를 렌더링하므로 나머지 prop — `replace`, `push`, `asChild`, `style`, `ref` — 은 그대로 전달됩니다.

## 4. 현재 화면 읽기

```tsx
import { useTypedParams, useTypedSearchParams, useCurrentRoute } from '../routes';

export default function NoteScreen() {
  const { id } = useTypedParams('/note/[id]');           // number — `/note/abc`는 PathParamsParseError
  const { mode } = useTypedSearchParams('/note/[id]');   // 'view' | 'edit' — `?mode=delete`는 SearchParamsParseError
  const { pathname, url } = useCurrentRoute();           // '/note/[id]', '/note/42'
}
```

Expo Router는 화면에 경로 파라미터와 쿼리 파라미터를 한 객체로 넘깁니다. 어댑터가 화면의 파일 세그먼트를 기준으로 나누므로, `useTypedParams`는 `id`만, `useTypedSearchParams`는 쿼리만 봅니다.

이 훅들은 맨 위 화면이 아니라 **자기가 렌더링된 화면**을 읽습니다. 스택에서는 다른 화면이 위에 push된 뒤에도 아래 화면이 마운트된 채로 남습니다. 그 화면은 계속 자기 라우트를 읽습니다: 예외를 던지지도, 새 화면의 `id`를 받지도 않습니다.

넘긴 경로는 검사됩니다: 다른 라우트에서 렌더링된 컴포넌트는 `RouteMismatchError`를 던집니다. 두 훅 모두 다른 어댑터와 같은 `onError` 모드 — `'throw'`(기본), `'default'`, `'raw'` — 를 받습니다. 딥 링크는 사용자가 손으로 고친 URL과 다를 바 없으니, 잘못된 값이 들어왔을 때의 동작을 의도해서 정하세요: 라우트의 `ErrorBoundary`에서 파싱 에러를 잡거나, `{ onError: 'default' }`로 너그럽게 읽습니다.

## 5. 트리를 prefix 아래에 마운트하기

피처를 별도 패키지로 두고, 한 앱에서는 `/`에, 다른 앱에서는 `/notes`에 피처 코드 수정 없이 붙일 수 있습니다. 피처는 자기 루트를 기준으로 트리를 선언하고 prefix를 절대 적지 않습니다. 각 앱이 피처 화면을 붙이는 곳에서 prefix를 줍니다:

```ts
// packages/notes-feature/src/routes.ts — 피처
import { defineRoutes } from '@hyeonqyu/typed-router-core';
import { bindRoutes } from '@hyeonqyu/typed-router-expo';

export const notesTree = defineRoutes({ '': { _metadata: {} }, note: { '[id]': { _metadata: {} } } });
export const notesRoutes = bindRoutes(notesTree);
```

```tsx
// 호스트 앱의 src/app/_layout.tsx — 화면은 src/app/notes/ 아래에 있음
import { Stack } from 'expo-router';
import { notesRoutes } from '@acme/notes-feature';

export default function RootLayout() {
  return (
    <notesRoutes.Mount prefix="/notes">
      <Stack />
    </notesRoutes.Mount>
  );
}
```

`Mount` 안에서는:

- **나가는 href에 prefix가 붙습니다.** `push('/note/[id]', { params: { id: 7 } })`는 `/notes/note/7`로 가고, `<TypedLink href="/">`는 `/notes`를 가리킵니다.
- **현재 화면의 URL에서는 prefix가 떨어진 뒤** 트리와 대조됩니다. 그래서 `/notes/note/7`에서 `useTypedParams('/note/[id]')`는 `{ id: 7 }`을, `useCurrentRoute().pathname`은 `/note/[id]`를 돌려줍니다. `url`은 실제 경로 `/notes/note/7` 그대로입니다.
- **이 트리만 옮겨집니다.** 같은 자리에 렌더링된 호스트 자신의 `TypedLink`와 훅은 영향을 받지 않습니다.

위에 `Mount`가 없으면 트리는 `/`에 있고, `Mount`가 없던 때와 완전히 똑같이 동작합니다 — 단독 앱은 아무것도 할 필요가 없습니다.

Expo Router는 param 이름 하나에 값을 하나만 남기므로, prefix 안의 호스트 동적 세그먼트는 트리의 세그먼트와 이름이 겹치면 안 됩니다: `note/[id]` 위에는 `workspace/[ws]`처럼 다른 이름을 쓰고, `workspace/[id]`는 쓰지 마세요. 겹치면 그 이유를 알려주는 에러가 납니다.

prefix는 패턴이 아니라 실제 경로입니다. 동적 세그먼트 아래에 붙이려면 호스트 트리로 만듭니다: `<notesRoutes.Mount prefix={`${hostRoutes.buildHref('/workspace/[ws]', { params: { ws } })}/notes`}>`. 가장 가까운 `Mount`가 이기고, 같은 트리를 두 번 바인딩해도(피처와 앱이 각자 `bindRoutes`를 호출해도) `Mount`는 하나를 공유합니다.

`routes.buildHref`는 순수 함수라 트리가 어디에 마운트됐는지 알 수 없습니다. 마운트된 피처가 href 문자열이 필요할 때 — 공유하거나 일반 `Link`에 넘길 때 — 는 라우터의 것을 쓰세요: `useTypedRouter().buildHref('/note/[id]', { params: { id } })`.

## 6. 트리와 `app/`을 맞춰 두기

어떤 화면이 있는지는 `app/` 디렉터리가 정하고, 트리는 그것을 손으로 따라 적습니다. `@hyeonqyu/typed-router-expo/check`가 테스트에서 둘을 비교합니다:

```ts
import { assertRoutesMatchAppDir } from '@hyeonqyu/typed-router-expo/check';
import { routes } from './routes';

test('the route tree matches src/app', () => {
  assertRoutesMatchAppDir(routes, 'src/app');
});
```

양방향을 모두 보고합니다 — 화면 파일이 지워진 선언 라우트와, 트리가 선언하지 않은 화면. Expo Router 규칙대로 읽습니다: `index`는 자기 폴더를 뜻하고, `(group)`과 `(a,b)` 폴더는 세그먼트를 만들지 않으며, `.ios`/`.android`/`.web`/`.native` 변형은 한 라우트이고, `_layout`, `+not-found`, `+html`, `+native-intent`, `+middleware`, `*+api` 파일은 화면이 아닙니다. `[[...rest]]` 라우트는 Expo Router가 catch-all로 다루지 않으므로 양쪽 모두에 보고됩니다. `ignore`는 경로를 받고(`'/notes/*'`), `extensions`는 화면 파일 확장자를 좁힙니다(기본 `tsx`, `ts`, `jsx`, `js`).

마운트된 트리는 붙인 폴더를 가리키세요: `assertRoutesMatchAppDir(notesTree, 'src/app/notes')`. 호스트 트리는 `ignore: ['/notes/*']`로 검사합니다.

검사기는 파일시스템을 읽으므로 별도 진입점에 있고 앱 번들에는 절대 들어가지 않습니다.

## 트리 공유와 메타데이터 붙이기

`bindRoutes(tree)`는 core로 선언한 트리에 훅, `TypedLink`, `Mount`를 붙입니다. Next.js 어댑터와 달리 `useResolveHref` 옵션은 받지 않습니다. `attachMetadata(tree)(patch)`는 이 앱의 메타데이터를 경로별로 붙이고 어댑터 전체를 한 번에 돌려줍니다. [프로젝트 개요](../../README.ko.md)를 참고하세요.

## 예제

[`examples/expo-notes-feature`](../../examples/expo-notes-feature)는 피처 패키지입니다. [`examples/expo-host-example`](../../examples/expo-host-example)은 이것을 `/notes` 아래에, [`examples/expo-standalone-example`](../../examples/expo-standalone-example)은 `/`에 붙입니다. 두 앱 모두 피처 코드를 한 줄도 바꾸지 않습니다.

## License

MIT
