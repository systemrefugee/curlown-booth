# Curlown (컬로운) prototype v1: splash, onboarding, home, and the tab shell

## Goal
An iPhone 15 (393×852) clickable prototype in the existing Vite + React 19 + Tailwind v4 app with these screens: splash, onboarding (3 steps), home before diagnosis, home after diagnosis, a 5-item bottom tab bar, and placeholder pages for 레시피 / 읽을거리 / 제품 / 내 컬. It also adds a minimal diagnosis entry point so the quiz (spec coming later) can plug in without rework.

### Success criteria
- Full walk works with touch, mouse, and keyboard only: splash → onboarding 1–3 (next, back, skip, swipe) → home (before) → 진단 시작하기 → home (after) → every tab in both states.
- All copy is Korean 해요체, warm and lightly witty. No emoji, no exclamation marks, and no wording like 완벽, 보장, or 100%.
- Only the 16 brand color tokens can be used, because Tailwind's default palette is removed. No gradients, shadows, backdrop blur, or 3D.
- Attached art is used as-is (no recoloring, cropping, filters, or outlines). Every new character illustration is a clearly labeled placeholder.
- `tsc` and `vite build` pass. Reduced motion is respected. Every interactive target is at least 44×44.
- Text renders in Pyeojin Gothic, or in SD Choyang wherever it's installed locally.

## Inputs and gates
| Input | Status | Effect on the build |
| --- | --- | --- |
| Wordmark + illustrations (splash, onboarding ×3, diagnosis intro, home hero) | **Still missing.** The latest message carried only the 7 font files. | **Blocking.** Build starts after they arrive. If any file is missing or its slot is unclear, ask before building. |
| Pyeojin Gothic | **Received:** 7 `.woff` files, Light 300 to Black 900, about 1.2 MB each | Wired as described under Fonts. |
| Quiz prompt | Coming later | Not blocking. The diagnosis seam (`completeDiagnosis(result)`) and type card are built now. |
| SD 초양 | Not in the file's font catalog (`figma fonts list` returned 0 fonts) | The token stays named for it and lists "SD Choyang" first. If it's installed locally it renders automatically, and adding `@font-face` later swaps it in. |

## Repo facts
- Scaffold only: `src/App.tsx` is empty, `src/index.css` has only `@import 'tailwindcss';`, and there is no router, motion library, or fonts.
- `.figma/make/site.json` supports `title` and `language`, which fill `<html lang>` and `<title>`. Language currently defaults to `en`.
- The dev server is already running; don't start one. Format with `.figma/make/format src` (oxfmt).

## Architecture
- **No new dependencies.** Navigation is a `useReducer` state machine inside the device frame. Motion uses CSS transitions and keyframes.
- State (`src/app/store.ts`):
  ```ts
  type Phase = 'splash' | 'onboarding' | 'main'
  type Tab = 'home' | 'recipes' | 'reading' | 'products' | 'my'
  type Overlay = null | { kind: 'diagnosis'; step: 'intro' | 'loading'; returnTab: Tab; triggerId: string }
  interface CurlTypeResult { code: string; name: string; summary: string; traits: string[]; transitionMonths: number | null }
  interface AppState { phase: Phase; onboardingStep: 0 | 1 | 2; tab: Tab; overlay: Overlay; diagnosis: CurlTypeResult | null; justDiagnosed: boolean; saved: string[] }
  ```
  Actions: `SPLASH_DONE`, `ONBOARDING_NEXT`, `ONBOARDING_BACK`, `ONBOARDING_FINISH` (used by both skip and the final CTA), `SELECT_TAB`, `OPEN_DIAGNOSIS`, `START_DIAGNOSIS`, `CANCEL_DIAGNOSIS`, `COMPLETE_DIAGNOSIS(result)`, `DISMISS_BANNER`, `TOGGLE_SAVED(id)`, `RESET_DIAGNOSIS`, `PRESET(name)`.
- Nothing is persisted, so every reload starts at the splash. The prototype shortcut panel covers jumping to a state.
- Quiz seam: for now `START_DIAGNOSIS` → loading (1600ms) → `COMPLETE_DIAGNOSIS(sampleResult)`. When the quiz arrives it will sit between intro and loading.

## Files
```
.figma/make/site.json            + "title": "컬로운 Curlown", "language": "ko"
src/index.css                    @font-face (7 Pyeojin weights), tokens (@theme), base layer, keyframes
src/App.tsx                      PrototypeStage: shortcut panel + PhoneFrame + CurlownApp
src/app/store.ts                 types, reducer, initial state, presets
src/app/CurlownApp.tsx           phase/overlay/tab switch, status-bar tone, focus management
src/device/PhoneFrame.tsx        bezel, fit-to-viewport scale, framed vs full-bleed; StatusBar, HomeIndicator
src/ui/curl.tsx                  CurlStroke base + CurlDivider, CurlUnderline, CurlProgress, CurlLoader, CurlSpiral
src/ui/stickers.tsx              9 sticker SVGs + StickerLayer (explicit placements)
src/ui/icons.tsx                 5 tab icons (outline/active), Back, Close, Bookmark (outline/filled)
src/ui/primitives.tsx            Button, IconButton, TextButton, Card, Chip, SectionHeader, Banner
src/ui/TabBar.tsx, src/ui/CurlTypeCard.tsx, src/ui/IllustrationSlot.tsx, src/ui/PlaceholderPage.tsx
src/screens/                     Splash, Onboarding, Home, DiagnosisIntro, Recipes, Reading, Products, MyCurl
src/content/copy.ts              every Korean string, plus template functions for variable text
src/content/sample.ts            sample result, recipe, articles, products
src/content/illustrations.ts     slot registry (src | null, alt, label, kind, fallback ratio)
src/assets/illustrations/        attached art, saved unchanged
public/fonts/                    PyeojinGothic-{Light…Black}.woff, saved unchanged
```

## Tokens (`src/index.css`)
- `@theme`: start with `--color-*: initial;` to remove the default palette, then add the 16 brand colors as `--color-cream` … `--color-charcoal` (exact hex values from the brief).
- Font: `--font-choyang: "SD Choyang", "Pyeojin Gothic", "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif;` and `--font-sans: var(--font-choyang);`.
- Type scale (unitless line heights):

  | Size | Line height | Letter spacing | Weight |
  | --- | --- | --- | --- |
  | `text-display` 40 | 1.25 | −0.01em | heading |
  | `text-h1` 28 | 1.3 | −0.01em | heading |
  | `text-h2` 22 | 1.35 | – | heading |
  | `text-body` 16 | 1.5 | – | 400 |
  | `text-caption` 13 | 1.45 | – | 400 |

  Weights: `--font-weight-body: 400` (body, captions, inactive tab labels), `--font-weight-label: 600` (buttons, chips, eyebrows, active tab label), `--font-weight-heading: 700` (Display, H1–H3).
- Radii: card 24, hero 32 (bottom corners of full-bleed panels), pill 9999, phone screen 55, bezel 67 (55 + 12, so the corners stay concentric).
- Spacing steps: 4/8/12/16/20/24/32/40. Page inline padding is 20. Gap between sections is 32; gap inside a section is 12–16.
- Base layer: `body` uses font-sans, ink on cream. `word-break: keep-all; overflow-wrap: break-word` for Korean. `font-synthesis: none` so headings never get fake bold. Headings get `text-wrap: balance`, descriptions get `pretty`.

### Contrast rules (measured, WCAG AA 4.5:1 for text)
- **On cream:** text can be chocolate (10.3), ink (15.5), or cocoa (5.2, secondary text and inactive tab labels). Tomato (4.7) is only for small alerts. Never use sand, stone, or slate for text.
- **On oat and every pastel:** text must be chocolate or ink (5.6 or higher). Cocoa fails here (4.2 and below).
- **On chocolate:** text can be cream, oat, or any pastel (5.6 or higher). Never use cocoa (2.0) or tomato (2.2) for text; tomato stays decorative there.
- Focus ring: 2px solid, offset 2px. Chocolate on light surfaces, cream on chocolate.

## Fonts (received)
- Save each file with `figma attachments get <id> --dest public/fonts/PyeojinGothic-<Weight>.woff`:

  | Weight | File | Attachment ID |
  | --- | --- | --- |
  | 300 | `PyeojinGothic-Light.woff` | `b24001db-937e-4a15-b24a-b84e884c2263` |
  | 400 | `PyeojinGothic-Regular.woff` | `0b1803f4-a148-4ba2-b48e-0a597360f1a8` |
  | 500 | `PyeojinGothic-Medium.woff` | `c7ef7ac9-73e6-4946-97e0-f705b9106f74` |
  | 600 | `PyeojinGothic-Semibold.woff` | `f09c80a6-ab0a-4081-89a5-c238d1bdca31` |
  | 700 | `PyeojinGothic-Bold.woff` | `144e53ac-c003-4dc9-aa25-3518d4875c13` |
  | 800 | `PyeojinGothic-Extrabold.woff` | `4bb91108-5d34-4225-85d3-780d27740177` |
  | 900 | `PyeojinGothic-Black.woff` | `a0ff19f7-55f9-4230-b048-6f6e00d8d5cc` |

- In `src/index.css`, add seven `@font-face` rules directly after `@import 'tailwindcss';`. Each uses `font-family: "Pyeojin Gothic"`, `font-style: normal`, its matching `font-weight`, `font-display: swap`, and `src: url('/fonts/PyeojinGothic-<Weight>.woff') format('woff')`.
- The UI uses only 400, 600, and 700. Browsers download a weight only when text uses it, so first load is about 3.6 MB. The other four weights stay declared for later tuning.
- "SD Choyang" stays first in `--font-choyang`. Swapping it in later means adding its `@font-face` rules; nothing else changes.

## Brand primitives
- **Ingesting art (Gate A):** list attachments and `get` each one into `src/assets/illustrations/{wordmark,splash,onboarding-1,onboarding-2,onboarding-3,diagnosis-intro,home-hero}.<ext>`. Record each file's intrinsic size in the registry so slots never shift.
- **CurlStroke:** a path with round caps and joins, plus circle terminals at both ends. Endpoints come from `getPointAtLength`. Props: `d`, `width`, `terminalRatio`, `progress` (0–1, uses dasharray and moves the end ball).
  - Defaults until the wordmark is measured: width 6, `terminalRatio` 1.7.
  - From the wordmark: ratio = ball diameter ÷ stroke width. Its loop shape sets the divider and spiral paths.
- **Stroke uses:**
  - CurlUnderline: a 48px wave under section H2s.
  - CurlProgress: a 112px wavy track (oat track, chocolate fill).
  - CurlLoader: a spiral that draws itself in 1.4s. Under reduced motion it is fully drawn and still.
  - CurlSpiral: empty-state art.
  - CurlDivider: home feed ending only.
- **Tab icons** (24 grid, 2px stroke, ball ends, always chocolate):

  | Tab | Icon | Active fill |
  | --- | --- | --- |
  | 홈 | house with a curl chimney | pink |
  | 레시피 | recipe book with loop binding | mustard |
  | 읽을거리 | folded magazine | lilac |
  | 제품 | pump bottle | sage |
  | 내 컬 | spiral in a circle | sky |

  The active tab is marked by the pastel fill plus a bold label, so state never relies on color alone.
- **Stickers:** comb (mustard), paddle brush (lilac + oat), snap clip (sky), bow (tomato), scrunchie (pink), soap bar (oat + sky bubbles), star (mustard or tomato), heart (pink or tomato), flower (sage + mustard).
  - Flat fills only. On light surfaces they get a 2px chocolate outline; on chocolate they get none.
  - `StickerLayer` takes explicit per-screen placements (position, 28–56px size, −20° to 20° rotation) in header margins and hero corners only. Placement is never random, which guarantees stickers never cover text.
  - Stickers are `aria-hidden`, `focusable="false"`, and `pointer-events-none`.
- **IllustrationSlot:** provided art renders as `<img>` with `object-fit: contain` and Korean `alt` text. If art is missing or fails to load (`onError`), the slot shows a dashed rounded box at the final ratio, labeled `[첨부 일러스트] 스플래시` or `[새 캐릭터 일러스트] 2C 타입 카드`.
  - New character slots: 2C type character, plus one per tab page (레시피, 읽을거리, 제품, 내 컬).
- **Wordmark:** used as-is on the splash. The home header sits on chocolate. If the supplied wordmark doesn't read on chocolate, the header becomes a cream strip above the hero instead of recoloring the art.

## Components
- **Button** (pill, min height 52, inline padding 24, heading weight, full-width option). Every variant scales to 0.96 on press.

  | Variant | Fill and text | Hover |
  | --- | --- | --- |
  | `primary` | chocolate fill, cream text | cocoa (5.2) |
  | `secondary` | cream fill, 2px chocolate outline, chocolate text | oat |
  | `onDark` | cream fill, chocolate text | oat |

- **IconButton:** 44×44 with a required `aria-label`.
- **TextButton:** 44px tall hit area with a pill hover background.
- **Card:** 24 radius, `tone` (pink, lilac, sage, mustard, sky, oat, stone), padding 20, one corner sticker offset −8px. The sticker side keeps 40px of padding so it never covers text.
- **Chip:** pill, 1.5px chocolate outline, min height 32. Static chips are `<span>`; interactive chips (later) use `aria-pressed` and a pastel fill when selected. Chips on chocolate use a pastel fill, since the outline would disappear there.
- **TabBar:**
  - Cream background, 2px oat top border, 56px row plus a 34px home-indicator inset, 5 equal buttons.
  - Semantics: `<nav aria-label="주요 메뉴">` with buttons and `aria-current="page"`.
  - Inactive labels are cocoa; the active label is bold chocolate.
  - Tapping the active tab again scrolls to top (smooth only when motion is allowed).
- **CurlTypeCard:** `hero` variant (on chocolate) and `card` variant (pink card). It hides the transition caption when `transitionMonths` is null.
- **Banner:** `role="status"`, mustard card with a close IconButton. It stays until dismissed.

## Device frame and stage
- **Stage:** oat background, phone centered.
- **Shortcut panel** (≥960px wide, left side): `<aside aria-label="프로토타입 바로가기">` with buttons 스플래시부터 보기 / 온보딩 보기 / 홈 · 진단 전 / 홈 · 진단 후, and the note "실제 앱 화면에는 나오지 않아요."
- **Frame:** 393×852 screen, 12px charcoal bezel, Dynamic Island 126×37 at top 11, status bar (9:41, signal, wifi, battery; `aria-hidden`), home indicator 134×5.
  - The status bar tone is light on chocolate tops (splash, onboarding, diagnosis, home) and dark on cream tops (the other tabs). It has a solid background.
  - Safe area is 59 at the top and 34 at the bottom. The content area scrolls with `overscroll-behavior: contain` and a hidden scrollbar.
- **Fit to viewport:** scale = min(1, (innerHeight − 48) / 876, (availableWidth − 48) / 417) via a resize listener. The wrapper is sized to the scaled dimensions.
- **Full-bleed mode** (≤500px wide): no bezel or fake status bar, height `100dvh`, bottom padding `env(safe-area-inset-bottom)`, shortcut panel hidden.

## Screens and copy (all strings live in `copy.ts`)
**Splash** (full chocolate)
- Wordmark art, then "컬로운", then "Your own curl recipe", then CurlLoader (cream).
- Stickers ring the lockup.
- A screen-reader-only status says "컬로운을 준비하고 있어요".
- Advances when `document.fonts.ready` resolves, no sooner than 2000ms and no later than 4000ms (same under reduced motion). This keeps unstyled text from flashing on the next screen. The splash has no interactive controls.

**Onboarding** (chocolate top panel at 58% height with illustration and stickers, 32px bottom radius; cream area below)
- Top bar on chocolate: Back IconButton (`이전 화면`, steps 2–3) at the start, TextButton `건너뛰기` (steps 1–2) at the end.
- Below: CurlProgress with screen-reader text `3단계 중 {n}단계`, then H1, body, and a full-width primary button.
  1. "숨어 있던 내 컬, 다시 만나 볼까요?" / "몇 년 동안 펴 온 머리여도 괜찮아요. 새로 자라는 뿌리부터 천천히 알아 가요." / `다음`
  2. "내 컬 타입부터 알아봐요" / "질문에 하나씩 답하면 컬 타입 카드가 나와요. 정답은 없어요. 내 머리가 있을 뿐이에요." / `다음`
  3. "요리책처럼 따라 하는 컬 케어" / "재료와 순서가 적힌 레시피로 시작해요. 매일 같은 컬이 나오진 않아도, 매일 조금씩 친해질 거예요." / `컬로운 시작하기`
- Steps slide on translateX (300ms, cubic-bezier(0.2,0,0,1), interruptible). Under reduced motion they crossfade in 150ms.
- Swipe works on pointer events: |dx| > 48 and |dx| > |dy|.

**Home: before diagnosis**
- Full-bleed chocolate hero:
  - Header wordmark.
  - Home hero art.
  - Chip "진단 전".
  - H1 "내 컬 레시피는 아직 백지예요".
  - Body "몇 가지 질문으로 내 컬 타입부터 알아봐요. 결과는 언제든 다시 진단해서 바꿀 수 있어요."
  - onDark button `진단 시작하기`.
- H2 "진단 전에 읽어 보면 좋아요" with two article card buttons that open the 읽을거리 tab:
  - lilac: "전환기" / "매직 졸업 중, 경계선은 언제 자를까요?" / "4분 읽기"
  - sky: "기초" / "곱슬일까, 손상일까? 내 머리 구분법" / "3분 읽기"
- H2 "컬 레시피" with an oat empty-state card:
  - CurlSpiral art.
  - H3 "아직 비어 있는 레시피 노트".
  - Body "진단을 마치면 내 컬에 맞춘 레시피가 여기에 차곡차곡 쌓여요."
  - secondary `레시피 둘러보기`.
- H2 "제품 고르기" with a sage card:
  - H3 "순위 대신 이유를 적어요".
  - Body "컬로운은 제품을 팔지 않아요. 내 머리에 맞는 이유가 있는 제품만 골라 둘게요."
  - secondary `제품 리스트 보기`.
- Footer: CurlDivider and "오늘은 여기까지예요. 컬도 쉬어야 하니까요."

**Home: after diagnosis**
- Banner (only when `justDiagnosed`): "내 컬 카드가 나왔어요. 오늘부터 2C에 맞춰 채워 둘게요." with close button `알림 닫기`.
- Chocolate hero (CurlTypeCard `hero`):
  - Eyebrow "내 컬 타입".
  - H1 containing Display "2C" and "통통 S웨이브".
  - Summary "뿌리부터 S자 물결이 살아나는 중이에요. 습한 날엔 살짝 부풀 수 있어요."
  - Chips 굵기 보통 / 숱 많음 / 습기에 예민해요.
  - Caption "매직 졸업 7개월 차" (0 months shows "매직 졸업 첫 달이에요").
  - `[새 캐릭터 일러스트] 2C 타입 카드`.
  - onDark button `내 컬 카드 보기`, which opens 내 컬.
- H2 "오늘의 레시피": oat card with a soap sticker.
  - Eyebrow "2C 웨이브용", H3 "젖은 머리 스크런치 컬", meta "15분 · 쉬움 · 재료 3가지".
  - 재료 list: 가벼운 컬 크림 한 줌 / 마이크로파이버 타월 / 기다리는 마음 약간.
  - primary `레시피 보기`.
- H2 "2C를 위한 읽을거리":
  - lilac: "스타일링" / "오후만 되면 웨이브가 풀리는 이유" / "3분 읽기"
  - sky: "전환기" / "반은 펴지고 반은 컬, 반반 머리 다루는 법" / "5분 읽기"
- H2 "이유가 있는 제품" with caption "예시 제품이에요. 나열 순서는 순위가 아니에요."
  - Two cards:
    - sage: 컬 크림 / "가벼운 컬 크림" / 내 머리에 맞는 이유 "뿌리 쪽이 무거워지지 않아서 웨이브가 덜 처질 수 있어요."
    - pink: 젤 / "수분 컬 젤" / "습한 날 부스스함을 잡는 데 도움이 될 수 있어요."
  - Each card has a Bookmark IconButton (`{name} 저장`, `aria-pressed`). The outline and filled icons cross-fade: scale 0.25→1, opacity, blur 4px→0, 300ms cubic-bezier(0.2,0,0,1), motion-safe only.
  - secondary `제품 리스트 보기`.
  - No prices, buy buttons, or rank numbers.
- Footer: same as before diagnosis.

**Diagnosis entry** (full screen, no tab bar, same split layout as onboarding)
- Close IconButton `진단 닫기`; Escape also closes. Either returns to `returnTab` and puts focus back on the trigger.
- Diagnosis intro art.
- H1 "내 컬 타입을 알아볼까요?"
- Body "질문은 한 화면에 하나씩 나와요. 고민될 땐 가장 가까운 답을 고르면 돼요."
- Re-diagnosis adds the line "새 결과가 나오면 지금 카드 대신 보여 드려요."
- primary `진단 시작하기`, with caption "지금은 문항 대신 샘플 결과를 보여 드려요."
- Loading state:
  - CurlLoader plus a `role="status"` line, "컬 타입 카드를 만들고 있어요".
  - `aria-busy`; the CTA is replaced, so it can't be submitted twice.
  - After 1600ms it goes to home (after) with the banner. Escape cancels back to the intro and clears the timer.

**Tab pages** (`PlaceholderPage`: cream background, H1 with CurlUnderline, one-line description, header stickers, `[새 캐릭터 일러스트] {tab}` slot, a note card, one forward action)

| Tab | Description | Before diagnosis | After diagnosis |
| --- | --- | --- | --- |
| 레시피 | "내 컬 타입에 맞춘 루틴을 요리책처럼 정리해 둘 곳이에요." | "진단을 마치면 첫 레시피가 여기에 놓여요." + primary `진단 시작하기` | "2C 통통 S웨이브를 위한 레시피 목록을 쓰고 있어요. 오늘의 레시피는 홈에서 먼저 볼 수 있어요." + secondary `홈으로 가기` |
| 읽을거리 | "컬로 돌아가는 길에 읽기 좋은 글을 잡지처럼 모아 둘 곳이에요." | "첫 호를 편집하고 있어요." + `홈으로 가기` | same |
| 제품 | "순위 없이, 내 머리에 맞는 이유를 붙인 제품 리스트를 모아 둘 곳이에요. 컬로운은 제품을 팔지 않아요." | "진단을 마치면 내 머리에 맞는 이유까지 적어 드릴 수 있어요." + `진단 시작하기` | "2C를 위한 첫 리스트를 고르고 있어요." + `홈으로 가기` |

**내 컬**
- Before diagnosis: empty card "아직 내 컬 카드가 없어요" / "진단을 마치면 여기에서 언제든 꺼내 볼 수 있어요." + `진단 시작하기`.
- After diagnosis: CurlTypeCard `card` + secondary `다시 진단하기`.
- "저장한 항목" section:
  - 0 items: "마음에 드는 레시피나 제품을 저장하면 여기에 모여요."
  - 1 or more: `저장한 항목 {n}개` plus a list of names.

## State inventory and transitions
| Surface | States | Trigger → result |
| --- | --- | --- |
| Splash | drawing, reduced-motion still, waiting on fonts | load or "스플래시부터 보기" → fonts ready (2000–4000ms) → onboarding 1 |
| Onboarding | step 1 (skip, no back), step 2 (back + skip), step 3 (back, final CTA), transitioning | 다음 or swipe → next; 이전 → back; 건너뛰기 or 컬로운 시작하기 → home (before) |
| Home | before, just diagnosed (banner), after | `COMPLETE_DIAGNOSIS` → banner; close → after |
| Diagnosis | intro (first time), intro (re-diagnosis), loading | any 진단 시작하기 / 다시 진단하기 → intro → loading → home (after) |
| Product save | off, on (pressed) | tap → toggles `saved` → updates the count on 내 컬 |
| Tabs | before and after copy per table | `diagnosis` null or set |
| Illustration | provided, missing, failed | registry `src` or `onError` → labeled slot |
| Frame | framed, scaled, full-bleed | viewport size |
| Buttons and tabs | default, hover (hover devices), focus-visible, pressed 0.96, active tab | No disabled controls in this scope |

Not included, because this build has no remote data, inputs, or accounts: network errors, offline, form validation, and auth states.

## Accessibility and motion
- One `h1` per screen (`tabIndex=-1`). On a phase, tab, or overlay change, focus moves to the new `h1`; programmatic heading focus shows no ring.
- DOM order is status bar (hidden from screen readers), then content, then tab bar. Use native `<button>` only and never positive tabindex.
- Decorative SVGs are `aria-hidden`. Placeholders carry their visible label.
- `motion-safe:` wraps every animation, and no rule uses `transition: all`. Phase changes crossfade in 200ms. Tab changes are instant.
- Timers live in effects with cleanup, so they're safe under StrictMode.

## Edge cases
- Long Korean strings wrap (keep-all, no fixed text heights); tab labels don't wrap (`nowrap`).
- Empty `traits` hides the chip row; `transitionMonths` null hides the caption.
- Saved count handles 0, 1, and many. Fast taps during onboarding are clamped to steps 0–2, and transitions retarget mid-slide.
- Short viewports scale the frame down and content scrolls inside it.

## Implementation order
1. Gate A: ingest the art and measure the curl stroke from the wordmark.
2. Save the fonts to `public/fonts/`, then update `site.json` and write the `@font-face` rules, tokens, and base CSS.
3. Curl primitives, stickers, icons, IllustrationSlot and registry.
4. Primitives, TabBar, CurlTypeCard, Banner.
5. Store, CurlownApp, PhoneFrame, stage and shortcut panel.
6. Screens.
7. Sticker placement pass per screen at 393 wide.
8. Verify.

## Verification
- `pnpm exec tsc --noEmit`, `pnpm build`, `.figma/make/format src`.
- Fonts:
  - In the built CSS, every font URL includes the deploy base path.
  - In preview, `document.fonts.check('700 16px "Pyeojin Gothic"')` returns true.
  - The Network panel shows only the 400, 600, and 700 files loading.
- Static checks:
  - `rg -n "shadow|gradient|backdrop" src` returns nothing.
  - `rg -n "완벽|보장|!" src/content` returns nothing.
  - No hex values outside `index.css`.
- Preview walkthrough at 1440×900 (framed), 1280×720 (scaled), and 390×844 (full-bleed):
  - The full flow with mouse, then with keyboard only: visible rings on cream, pastel, and chocolate surfaces, Escape on diagnosis, focus return.
  - Emulated reduced motion.
  - Stickers never overlap text.
  - The hero CTA is visible without scrolling.

## Out of scope (next prompts)
- Quiz questions and scoring.
- Real recipe, article, and product content and detail pages.
- Saved-items detail.
- Persistence, backend, and deployment.

## Considered but rejected
| Candidate | Rejected because |
| --- | --- |
| Shadows for depth, outlines on images (better-interface defaults) | The brand is strictly flat, and outlines would box in cut-out art |
| react-router or URL routes | The views live inside a device frame with no deep-link need; `<nav>` buttons with `aria-current` match iOS tab semantics |
| Random sticker scatter | Can't guarantee stickers stay off text; explicit placements can |
| Motion library | CSS transitions and keyframes cover every interaction here |
| Converting the fonts to woff2 or subsetting them | No font tools are available here, and subsetting Korean risks missing glyphs when copy changes. The files ship as provided. |
| Preloading font files in `index.html` | The splash already waits for fonts to load, so preloading would only add head edits |
| localStorage for onboarding and diagnosis | Reviewers should see the full flow on every load; the shortcut panel handles jumps |
