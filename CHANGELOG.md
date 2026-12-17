# 변경 이력

이 프로젝트는 [Semantic Versioning](https://semver.org/lang/ko/)을 따릅니다.
`1.0.0` 이전에는 마이너 버전에서 동작이 바뀔 수 있습니다.

## [0.4.1] — 2026-12-17

### 고침 — 접근성

- **`Modal`을 닫으면 실제 브라우저에서 포커스가 `body`로 빠지던 문제.** 닫힐 때 포커스를 연 요소로
  되돌리는 일이 배경의 `inert`를 풀기 **전에** 일어났습니다. 브라우저는 `inert` 안의 요소에 포커스를 주지 않으므로
  되돌리기가 무시되고, 키보드 사용자는 페이지 처음부터 다시 Tab 해야 했습니다.
  jsdom은 `inert`를 구현하지 않아 기존 테스트로는 드러나지 않았습니다.
  이제 스크롤 잠금과 배경 `inert`를 먼저 풀고 포커스를 되돌립니다(ESC, 닫기 버튼, 푸터 버튼, 열린 채 언마운트 모두).
  형제 모달이 아직 `inert`를 잡고 있으면 그 모달이 배경을 푸는 순간(같은 정리 흐름 안)까지 기다립니다.
  닫히면서 앱이 포커스를 이미 다른 곳으로 옮겼으면 덮어쓰지 않고, 연 요소가 화면 밖으로 밀렸으면 보이도록 스크롤합니다.
  브라우저의 `inert` 동작을 흉내 낸 테스트를 더했습니다.

- **형제로 놓인 모달 둘을 한 번에 닫으면 페이지 전체가 `inert`로 남던 문제.** 확인창처럼 A 안의 버튼으로
  옆의 B를 열고 둘을 같은 업데이트에서 닫으면, 나중에 정리된 B가 A가 걸어 둔 `inert`를 원래 값으로 알고
  다시 썼습니다. 공개 훅 `useInertBackground`가 이제 요소마다 몇 개의 오버레이가 걸었는지 세어(여러 인스턴스 공통),
  마지막 하나가 풀릴 때만 처음 값으로 되돌립니다. 이 훅을 직접 쓰는 오버레이를 `Modal`과 겹쳐 쓰는 경우,
  먼저 닫힌 쪽은 더 이상 배경 속성을 되돌리지 않습니다.

### 추가

- `useFocusTrap`의 `restoreFocus` 옵션(기본 `true`, 기존 동작 그대로). 배경에 `inert`를 함께 거는 경우
  이 복원은 배경 처리를 풀기 전에 일어나 실제 브라우저에서 무시될 수 있습니다. 그럴 때는 `false`로 두고
  배경 처리를 푼 뒤에 직접 포커스를 되돌립니다(`Modal`은 내부 훅으로 이렇게 합니다).

## [0.4.0] — 2026-11-26

### 고침 — 동작

- **`Tooltip`·`DropdownMenu`가 트리거의 기존 props를 덮어쓰던 문제.** 트리거에 준
  `onClick`·`onFocus`·`onBlur`·`ref`·`id`가 경고 없이 사라졌습니다
  (`<Tooltip><input onBlur={validate} /></Tooltip>`에서 검증이 돌지 않음). 이제 합칩니다.
- **레이아웃 컴포넌트의 `ref`가 버려지던 문제.** `Box`·`Flex`·`Grid`·`Stack`·`Container`·`Text`는
  타입으로는 `ref`를 받았지만 React 18 런타임에서 경고와 함께 무시됐습니다.
- **`Tabs`의 `value`에 공백이 있으면** 탭과 패널의 연결(`aria-controls`·`aria-labelledby`)이 끊기던 문제.
- **`Tabs`가 `defaultValue` 없이 첫 탭이 비활성일 때** 그 비활성 탭을 선택하던 문제.
- 비활성 탭이 마운트되지 않은 패널을 `aria-controls`로 가리키던 문제.

### 고침 — 트리셰이킹

`forwardRef(...)` 호출과 `X.displayName = ...` 대입이 부수효과로 취급되어
`import { Button }`만 해도 폼 컴포넌트 6종과 `Label`이 항상 딸려 왔습니다.

| import | 이전 | 이후 |
|--------|------|------|
| `{ Button }` | 2.45 kB | **1.57 kB** |
| `{ Modal }` | 3.88 kB | **2.62 kB** |

size-limit 예산이 넉넉해 가려져 있던 문제라 예산을 실제 값에 맞춰 조이고,
배포 산출물 검증에 "Button만 가져오면 다른 컴포넌트가 없어야 한다"를 추가했습니다.

### 고침 — 접근성

- **입력창·체크박스·라디오·스위치의 경계 대비 미달.** 입력 테두리 1.24:1 → 3.43:1.
  `--ds-color-control-border` 토큰을 새로 두었습니다.
- **포커스 링 대비 미달.** 반투명 링이 흰 배경에서 1.83:1이었습니다 → 3.68:1 (불투명).
- **다크 모드에서 스위치 손잡이가 트랙에 묻히던 문제** (2.35:1 → 4.83:1).
- **`Tooltip` 위로 포인터를 옮기면 사라지던 문제** (WCAG 1.4.13).
- **포인터가 올라가 있는 동안 입력창의 포커스·에러 테두리가 회색으로 덮이던 문제.**
  hover 규칙의 특이도가 `:focus`·에러 규칙보다 높았습니다.

### 추가

- **`Modal`의 `aria-label`** — 제목 없는 다이얼로그에 이름을 줄 수 있습니다.
- **Props 타입 공개**: `BoxProps` `FlexProps` `GridProps` `StackProps` `ContainerProps` `TextProps`
  `ToastProviderProps` `ToastApi` `ShowToastOptions` `PolymorphicComponent`.

### 변경

- 입력창 테두리와 포커스 링이 대비 기준을 맞추느라 진해졌습니다.
- `npm run type-check`가 테스트·스토리 파일까지 검사합니다.
- 개발·CI의 Node 버전을 20에서 26으로 올렸습니다 (Node 20은 2026-04-30 지원 종료).
  `.nvmrc`를 추가해 로컬과 CI가 같은 버전을 씁니다. 배포되는 패키지에는 영향이 없습니다.

## [0.3.1] — 2026-08-30

### 문서

- README를 언어별로 분리했다. 지금까지 한국어 하나뿐이라 영어권·중국어권
  사용자는 npm이나 GitHub에서 아무것도 읽을 수 없었다.
  - `README.md` — 영문 랜딩 (언어 선택 · 문서 사이트 · 설치 · 빠른 시작)
  - `README.ko.md` · `README.en.md` · `README.zh-CN.md` — 언어별 전체 문서
- 모든 README 상단에 문서 사이트 링크를 배치했다.

> 0.3.0과 0.3.1은 같은 날(2026-08-29) 약 30분 간격으로 npm에 배포됐다. 0.3.1은 문서만 바꾼 버전이다.
> 0.2.2에서 올라오는 경우 아래 0.3.0 항목의 변경 사항이 모두 함께 적용된다.

## [0.3.0] — 2026-08-29

### 고침 — 트리셰이킹이 동작한 적이 없었다

`tsup`의 `keepNames: true`가 모든 선언 뒤에 `__name(fn, "fn")` 최상위 호출을 붙였고,
번들러가 이를 부수효과로 판단해 아무것도 제거하지 못했습니다.

| import | 이전 | 이후 |
|--------|------|------|
| `{ Button }` | 29.6 kB | **2.4 kB** |
| `{ Modal }` | 29.6 kB | **3.8 kB** |

JS 압축은 소비자 번들러에 맡깁니다(`minify: false`). 소비자 번들 크기는 동일하고,
압축하지 않으므로 React DevTools에 컴포넌트 이름이 그대로 보입니다.

### 고침 — 접근성

- **폼 필드의 에러 설명이 사라지던 문제.** `aria-describedby`를 직접 넘기면
  컴포넌트가 만든 에러/힌트 참조를 덮어써서 에러 메시지가 낭독되지 않았습니다. 이제 합칩니다.
- **`Select`의 `placeholder`가 실제로 표시되지 않던 문제.** 브라우저는 초기 선택에서
  비활성 옵션을 건너뛰므로 첫 실제 옵션이 선택된 채 그려졌습니다.
- **탭 패널의 포커스 표시가 없던 문제.** `outline: none`만 있고 대체 스타일이 없었습니다.
- **라이트 테마 색 대비 미달 4건.** primary 버튼(3.42:1) · danger 버튼(3.76:1) ·
  placeholder(2.54:1) · 에러 메시지(3.76:1) → 모두 4.5:1 이상으로 조정.
- `Switch`의 레이블, `DropdownMenu`의 비활성 항목에 스타일 규칙이 아예 없던 문제.

### 고침 — 동작

- **`Carousel`의 범위 밖 인덱스.** controlled `index`가 슬라이드 수를 넘거나 음수이거나
  `items`가 줄어들면 빈 화면(`translateX(-900%)`)이 되거나 무효한 CSS(`translateX(--500%)`)가
  나가고 모든 슬라이드가 `aria-hidden`이 됐습니다. 이제 항상 실제 슬라이드로 맞춥니다.
- **`ToastProvider`의 `maxToasts={0}`.** `slice(-0)`이 전체를 반환해 무한히 쌓였습니다.
- **`Avatar` 이니셜이 이모지를 반으로 자르던 문제.** `'👩‍💻 개발자'` → `'\uD83D개'` (깨진 문자).
  이제 자소 단위로 자릅니다.
- **모바일 배경 스크롤.** iOS Safari는 `overflow: hidden`을 무시합니다.
  `position: fixed` + 스크롤 위치 복원으로 바꿨습니다.
- **`DropdownMenu`의 항목이 줄었을 때** 방향키가 사라진 항목을 짚던 문제.

### 고침 — DX

- **`<Tooltip>저장</Tooltip>`처럼 엘리먼트가 아닌 자식을 넘기면** 해독 불가능한 React 오류
  (`Element type is invalid...`)가 났습니다. 이제 무엇을 어떻게 고칠지 알려줍니다.
- **controlled ↔ uncontrolled 전환**을 개발 모드에서 경고합니다.
- `npm run lint`가 실행조차 되지 않던 문제(eslint 미설치).

### 추가

- **다크 모드.** `prefers-color-scheme` 자동 추종 / `.dark`·`[data-theme="dark"]` 강제 /
  `.light` 고정. 토큰의 역할이 라이트와 같아 소비자 컴포넌트도 토큰만 쓰면 자동 대응됩니다.
- **다국어.** `DesignSystemProvider` + `ko`(기본)·`en`·`ja`·`zh`.
  Provider 없이도 한국어로 동작하므로 기존 코드 변경이 필요 없습니다.
- **`Modal`의 `initialFocusRef`** — 열릴 때 포커스를 받을 요소를 지정합니다.
- **값 목록 상수** 16종 (`BUTTON_VARIANTS` 등) — variant 선택 UI·런타임 검증용.
- **훅 공개**: `useBodyScrollLock` · `useInertBackground` · `usePrefersReducedMotion`.
- **품질 게이트**: ESLint(react-hooks/jsx-a11y) · axe 접근성 검사 · 토큰 대비 검사 ·
  스타일시트 구조 검사 · SSR 검사 · 배포 산출물 검증 · size-limit. CI가 전부 실행합니다.

### 변경

- `Badge`의 `dot`이 `children`을 버리지 않고 스크린리더용으로 남깁니다.
- primary/danger 버튼 색이 대비 기준을 맞추느라 한 단계 진해졌습니다.
- 소스맵을 만들지 않습니다(배포하지 않는 파일을 가리켜 404를 유발했습니다).

## [0.2.3] — 2026-08-29

### 고침

- **`Modal`의 포커스 트랩이 한 번도 동작하지 않던 문제.** `Portal`이 마운트 이후에야
  자식을 렌더해 effect 시점에 ref가 비어 있었습니다.
- **폼 필드에 `id`를 주지 않으면** 레이블 연결이 끊기고 `aria-describedby`가 충돌하던 문제.
- **`Tooltip`의 `aria-describedby`가 없는 id를 가리켜** 스크린리더가 툴팁을 읽지 못하던 문제.
- **`Tooltip`/`DropdownMenu`가 `overflow` 조상 안에서 잘리던 문제** (포탈 미사용).
- **`Carousel`의 화면 밖 슬라이드가 포커스 가능하던 문제** (`inert` 적용).
- **`Tabs.Root`를 `defaultValue` 없이 쓰면** 탭 바 전체가 키보드로 도달 불가능하던 문제.
- 모달 배경 스크롤 잠금, 배경 `inert`, 드래그-릴리스 오작동, 겹친 오버레이의 ESC 우선순위,
  `prefers-reduced-motion`, 고대비 모드 포커스 링, 캐루셀 자동재생 정지 수단,
  토스트 hover 일시정지, `Avatar`의 `src` 변경, 버튼 로딩 후 포커스 복원.

## [0.2.2] — 2026-05-01

### 변경

- CSS 자동 주입을 중단하고 `null_ong2-design-system/styles.css`로 분리했습니다
  (SSR에서 FOUC 발생). 앱 진입점에서 한 번 import해야 합니다.

## [0.2.0] — 2026-04-17

### 추가

- `Switch` `Avatar` `Badge` `Carousel` `Tabs` `Modal` `Toast` `Tooltip` `DropdownMenu`

## [0.1.0] — 2026-04-15

최초 릴리스 — 레이아웃 · 타이포그래피 · 폼 · 피드백 16개 컴포넌트.
