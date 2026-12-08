# Curlown (컬로운) prototype: app, diagnosis quiz, and collectible result card

## Goal

Build a clickable prototype of Curlown for iPhone 15 (393×852) in the existing Vite + React 19 + Tailwind v4 app. The tagline is *Your own curl recipe*. The prototype includes:

- a splash screen and 3-step onboarding
- home before and after diagnosis
- a 5-tab bar (홈 · 레시피 · 읽을거리 · 제품 · 내 컬)
- the full diagnosis: intro, 11 short question screens, loading, and a collectible result card that saves as a real PNG

On desktop, a review stage adds shortcuts plus a board that shows the four result-card variants side by side.

### Success criteria

1. A full walk works with touch, mouse, or keyboard alone. The route runs splash → onboarding → home (before) → 진단 시작하기 → intro → questions → loading → result → 내 레시피 보기 → 레시피 → home (after, with banner) → every tab in both states → 내 컬 → 다시 진단하기 → a new result.
2. The quiz is a real state machine. Answers drive the result; no canned sample takes their place.
3. The four variants (기본, 자라는 중, 펌 컬, 전문가 안내) produce exactly the outputs in the variants table, both on the board and through the jump buttons.
4. 이미지로 저장 writes a 1035px-wide PNG that matches the on-screen card.
5. Copy is Korean 해요체, warm and lightly witty. It has no emoji, no exclamation marks, no 완벽, 보장, or 100%, and no medical certainty. Every string you specified appears verbatim (see Exact strings).
6. Colors are limited to the 16 brand tokens plus the 8 card tints derived from them. There are no gradients, shadows, backdrop blur, 3D, or `transition: all`.
7. Art files are unmodified vector conversions of your PDFs.
8. `tsc` and `vite build` pass, reduced motion is honored, and every interactive target is at least 44×44.

## Inputs (all received, nothing is blocking)

| Input | Status | Used in |
|---|---|---|
| 7 Illustrator PDFs | Converted with `pdftocairo -svg`. Output is vector paths only, with no embedded raster and colors that match the brief. | Art |
| Pyeojin Gothic, 7 WOFF files (300–900) | Valid WOFF, about 1.2 MB each | Fonts |
| Quiz spec, result-card spec with 4 variants | Received | Diagnosis |
| SD 초양 | Not in the file's font catalog | Stays first in the stack and renders only where installed locally |

## Decisions in this revision

- **Art mapping:** splash uses clutter. Onboarding uses hair everywhere, then up-do, then brewing. The diagnosis intro uses up-do and the home hero uses hair everywhere. **Brewing also becomes the featured article thumbnail** in 읽을거리 and on home, and it stays on onboarding 3, so each onboarding screen keeps its own character. The mapping lives in one registry, so any swap is a one-line change.
- **Section 1 (시술 이력)** is three short screens: which treatments, when, and whether treated hair remains. 없음 skips the last two.
- **Result variants** appear on a desktop board of four labeled frames, plus jump buttons that load a variant into the live phone.
- **이미지로 저장** is a real canvas-drawn PNG. It needs no new dependency.
- **Assumption (easy to change):** re-diagnosis reuses the intro with the title `내 컬, 다시 만나볼까요?`. The new result replaces the old one only when the new quiz finishes.

## Repo facts and constraints

- The project is scaffold only. `src/App.tsx` is empty and `src/index.css` contains only `@import 'tailwindcss';`. There is no router, motion library, or test runner, and there are no user changes in git.
- Per AGENTS.md, `@import` goes first, then `@font-face`, and global element styles go in `@layer base`. Use Tailwind utilities directly.
- `vite.config.ts` sets `base` to `${FIGMA_PUBLIC_URL}/` when deployed. Every asset therefore goes through Vite, either as an import or a relative CSS `url()`. Root-absolute paths are never used.
- `.figma/make/site.json` fills the `<html lang>` and `<title>` tokens in `index.html`. Add `"title": "컬로운 Curlown"` and `"language": "ko"`, and don't hand-edit the tokens.
- Format with `.figma/make/format src`, which runs `pnpm run format -- src`, which in turn runs oxfmt. The dev server is supervised, so don't start one.
- No new dependencies.

## Files

```
.figma/make/site.json           + title, language
src/assets/art/*.svg            6 converted SVGs, never edited
src/assets/fonts/*.woff         7 Pyeojin Gothic files, copied unchanged
src/index.css                   imports, @font-face ×7, @theme tokens, base layer, keyframes
src/App.tsx                     store root (useReducer + StoreContext); review stage: panel, live phone, board
src/app/store.ts                types, reducer, presets (jump targets), StoreContext
src/app/CurlownApp.tsx          phase/tab/overlay switch, status-bar tone, focus, inert
src/app/PhoneFrame.tsx          bezel, status bar, home indicator, scaling, full-bleed mode
src/app/ResultBoard.tsx         4 labeled inert result frames
src/content/palette.ts          16 hex tokens, tint(), cardColor() (shared by DOM and canvas)
src/content/copy.ts             all UI strings and template functions (data only, no other logic)
src/content/art.ts              art registry: URL import, size, trim box, alt, panel color
src/content/quiz.ts             screen data only: copy, options, layouts, motif keys, section colors
src/content/sample.ts           recipes, articles, products, the 4 variant answer sets
src/diagnosis/score.ts          answers → card data
src/diagnosis/flow.ts           screensFor, sectionOf, isComplete, progressOf
src/diagnosis/DiagnosisFlow.tsx dialog shell, Escape, intro, loading (timer), step switch
src/diagnosis/QuestionScreen.tsx top bar, progress, fieldsets, answer cards, signal scales, footer
src/diagnosis/ResultScreen.tsx  result layout and actions (live and board modes); exports ExportControl
src/diagnosis/CurlCard.tsx      card DOM + CARD layout constants
src/diagnosis/exportCard.ts     canvas drawing, save/share
src/ui/curl.tsx                 trochoid geometry, CurlStroke, CurlProgress, CurlLoader, CurlUnderline, CurlDivider, CurlSpiral
src/ui/motifs.tsx               48×48 answer motifs, card figure paths
src/ui/stickers.tsx             star, heart, squiggle paths + StickerLayer
src/ui/art.tsx                  Art (trimmed SVG wrapper), ArtCrop, IllustrationSlot
src/ui/icons.tsx                5 tab icons, back, close, bookmark
src/ui/primitives.tsx           Button, IconButton, TextButton, Card, Chip, SectionHeader, Banner
src/ui/TabBar.tsx
src/screens/Splash.tsx, Onboarding.tsx, Home.tsx, Recipes.tsx, Reading.tsx, Products.tsx, MyCurl.tsx, PlaceholderPage.tsx
```

## Art

The art is saved to `src/assets/art/` and imported, so Vite hashes each file and applies the deploy base. For each ID below, run `figma attachments get <id>`, read `path` from the JSON, and run `pdftocairo -svg "<path>" src/assets/art/<file>`.

| File | Attachment ID | Size (pt) | Background | Used on |
|---|---|---|---|---|
| `clutter.svg` | `5cc5ddb0-73d8-43ea-9e08-41a464e72b0d` | 841.89×595.276 | chocolate to every edge | splash; loader (3 crops) |
| `hair-everywhere.svg` | `a3be37c1-dd3b-49d9-a128-0383bfdc9e05` | 348.534×230.105 | chocolate top and left, sky at right | onboarding 1; home hero (both states) |
| `up-do.svg` | `ed016884-e3bd-44d1-9c03-9774367a2017` | 228.712×332.198 | sky `#A9C8DB` | onboarding 2; diagnosis intro |
| `brewing.svg` | `aaa8e245-969d-4bc8-bd0d-d78a91fc037e` | 371.714×595.61 | transparent cut-out (edges under 1% ink), chocolate hair | onboarding 3; featured article thumbnail |
| `wordmark.svg` | `1a38d662-4c0d-45e3-87ea-954aa5175331` (b1) | 253.8×75.7596 | transparent, chocolate ink | cream tab-page headers; result-card footer |
| `symbol.svg` | `69f95d28-74d6-441d-a4dd-36ac229c1526` (c1) | 108.294×134.96 | transparent, chocolate ink | result-card stamp sticker |
| not copied | `9a7abd9c-7cbe-4a1a-9811-aef02a671b76` (a1, stacked wordmark) | | | unused |

Display rules. The files are never recolored, filtered, outlined, or edited.

- `Art` renders `<svg viewBox={trim} role="img" aria-label={alt}><image href={url} width={w} height={h}/></svg>`, which trims to each artboard's own clip rect. Measured at 4×, that clip rect leaves a transparent sliver under 1pt wide along the edges:
  - hair everywhere trims to `0.4414 0 347.1836 229.2148`
  - up-do trims to `0.1328 0 228.1602 331.3984`
  - the other files use their full box
- `ArtCrop` uses the same wrapper to make three loader stickers from clutter. The crops were checked and contain no neighboring shapes:
  - comb: `49 35 149 142`
  - mustard snap clip: `629 37 133 110`
  - sage snap clip: `111 467 143 93`
- Each panel's color matches its art background. Clutter and hair everywhere sit on chocolate, up-do on sky, brewing on oat in onboarding and on pink as a thumbnail. Hair everywhere and up-do are anchored flush to the bottom of their panel, so only their matching top edge meets it. Brewing has chocolate hair and never sits on chocolate.
- Alt text (in `art.ts`):
  - clutter: `컬로운 로고 둘레에 빗과 리본, 핀이 흩어진 그림`
  - hair everywhere: `머리카락 속에 컬로운 로고와 빗, 핀이 가득한 옆모습 소녀 그림`
  - up-do: `컬로운 로고가 담긴 커다란 올림머리 소녀 그림`
  - brewing: `곱슬머리 소녀가 비밀 레시피 책을 보며 냄비를 젓는 그림`
  - wordmark: `컬로운` when it serves as a header logo
  - symbol and loader crops: decorative

## Design foundation

### Tokens (`@theme` in `src/index.css`, mirrored in `palette.ts`)

| Token | Hex | | Token | Hex |
|---|---|---|---|---|
| cream | `#EDEBE8` | | lilac | `#C4B1C6` |
| oat | `#DCD3C4` | | sage | `#A8B49B` |
| stone | `#BBB6AB` | | mustard | `#D6AD56` |
| sand | `#AF9F85` | | tomato | `#B64038` |
| cocoa | `#765C44` | | sky | `#A9C8DB` |
| chocolate | `#502C1D` | | slate | `#6E879A` |
| ink | `#161313` | | denim | `#546678` |
| pink | `#D2B4BA` | | charcoal | `#363E46` |

Text rules:

- Chocolate text works on every light surface.
- Cream text sits on chocolate or cocoa. Oat is for captions on chocolate (8.3:1).
- Cocoa is secondary text on cream only. Cocoa on oat measures 4.2:1, which fails, so use chocolate there.
- Tomato is the inline hint color on cream (5.2:1).

Card tints are computed in `palette.ts` only, as `tint(hue, strength)`, which mixes the hue toward cream.

### Type and fonts

- Copy the 7 WOFF files unchanged with `figma attachments get <id> --dest src/assets/fonts/PyeojinGothic-<Weight>.woff`. The IDs and weights are:
  - Light (300): `b24001db-937e-4a15-b24a-b84e884c2263`
  - Regular (400): `0b1803f4-a148-4ba2-b48e-0a597360f1a8`
  - Medium (500): `c7ef7ac9-73e6-4946-97e0-f705b9106f74`
  - Semibold (600): `f09c80a6-ab0a-4081-89a5-c238d1bdca31`
  - Bold (700): `144e53ac-c003-4dc9-aa25-3518d4875c13`
  - Extrabold (800): `4bb91108-5d34-4225-85d3-780d27740177`
  - Black (900): `a0ff19f7-55f9-4230-b048-6f6e00d8d5cc`
- Write seven `@font-face` rules with relative `url('./assets/fonts/…woff') format('woff')` and `font-display: swap`. The UI uses 400, 600, and 700, so browsers fetch only about 3.6 MB.
- Font stack: `"SD Choyang", "Pyeojin Gothic", "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif`. Set `word-break: keep-all` on the body.
- Type scale:
  - display: 40/1.15, weight 700
  - H1: 28/1.35, weight 700
  - H2: 22/1.4, weight 600
  - body: 16/1.5, weight 400
  - caption: 13/1.5
  - buttons: 16, weight 600

### Curl motif (`ui/curl.tsx`)

A single trochoid generator draws every brand stroke. It is a thick rounded monoline: 4px strokes with `stroke-linecap: round`, ball terminals at 1.6× the stroke width, and chocolate on light surfaces or cream on dark.

- **Geometry:** `x(θ) = pad + aθ − b(θ)·sinθ` and `y(θ) = cy − b(θ)·cosθ`, with `a = (W − 2·pad)/(2πN)` for N loops. Sampling uses 24 points per loop.
- **CurlProgress (unspiral):** a 345×28 viewBox with `pad` 8, `cy` 14, and loop radius B = 9. The loop radius follows `b(θ) = B·smoothstep(θp − π, θp + π, θ)`, where `θp = 2πN·progress`. Strands left of the head are straight.
  - The completed part (θ ≤ θp) is chocolate. The remainder is sand. A 5px chocolate bead marks the head.
  - A change in `progress` tweens θp over 450ms with rAF and ease-out cubic. Under reduced motion it jumps.
  - Onboarding uses N = 3 with progress `step/2`. The quiz uses N = 9.
- **Other forms:**
  - CurlUnderline: 48px, 2 loops, under H2s and tab-page H1s, drawn on with a 300ms dash animation
  - CurlDivider: full width, gentle wave, in the home footer
  - CurlSpiral: 72px, for empty states
  - CurlLoader: a 3-loop stroke whose dash offset cycles, for the splash

### Motifs, figure, stickers

- **Answer motifs** (`ui/motifs.tsx`) are 48×48 with 3px chocolate strokes, round caps and joins, and ball terminals, plus flat token fills where noted:
  - wave, curl, coil, question (hook + dot)
  - straight3, rod (oat rounded rect + coil), sparkle (mustard 4-point star + straight strand)
  - growth15 / growth45 / growth75 (a straight strand that is curly for the top N%)
  - mixedStrand, curlStrand
  - strandThin / strandMid / strandThick (1.5 / 3.5 / 6px)
  - bundleS / bundleM / bundleL (chocolate circles of 14 / 22 / 30 with a tomato tie)
  - sprout, mend (strand + tomato plus), chop (curly top, dashed cut, straight bottom), define (coil + mustard star), volume (3 fanned waves)
  - dropEmpty / dropHalf / dropFull (sky fill)
  - snap (a strand with a 4px gap), frizz (3 jagged short strands)
  - drop1 / drop2 / drop3 (a drop plus 1–3 dots)
- **Card figure** (placeholder for new character art) uses a 128×128 viewBox:
  - a cream head circle with a 2.5px chocolate stroke, plus a U-shaped shoulder arc
  - 9 hair strands radiating from the upper arc of the head. Their style follows the result: wave (amplitude 5), curl (loop 6), coil (loop 4, a short halo), rootsOnly (coiled for the first 25% and straight below), or unknown (short, amplitude 3)
  - all paths are plain Path2D strings, so the DOM and canvas share them
- **Stickers** (`ui/stickers.tsx`) are flat fills with a 2px chocolate outline: star (mustard or tomato), heart (pink), and squiggle (a chocolate stroke).
  - `StickerLayer` places 2–3 stickers with fixed rotations in page headers.
  - The clutter crops (comb and clips) appear only on chocolate surfaces.
  - Art-heavy panels get no extra stickers.

### Components (`ui/primitives.tsx`)

- **Button** is a pill with sizes lg 52 / md 44:
  - primary: chocolate fill, cream text, cocoa on hover
  - secondary: cream fill, 2px chocolate outline, oat on hover
  - onDark: cream fill, chocolate text, oat on hover
  - outlineOnDark: 2px cream outline, cream text, cocoa fill on hover
  - focus: a 3px mustard ring offset 2px, with a chocolate inner gap on dark surfaces
  - transitions name only `background-color`, `color`, and `transform`
- **IconButton** is 44×44 with an `aria-label`. **TextButton** is underlined and at least 44 high.
- **Card** has a 24px radius and a flat fill (oat, pink, sky, sage, lilac, mustard, or cream with a 1.5px chocolate outline).
- **Chip** is informational: 28 high, 1.5px chocolate outline, cream or pastel fill.
- **SectionHeader** pairs an H2 with a CurlUnderline and an optional TextButton.
- **Banner** is dismissible, with a close IconButton labeled `알림 닫기`.
- **TabBar** is 64 high plus the safe area, on cream with a 2px oat top rule.
  - It holds 5 buttons with an icon and a 13px label. The active tab gets `aria-current="page"`, a chocolate filled icon, and a curl mark below.
  - Tabs are a list of buttons inside a `<nav aria-label="주 메뉴">`, not an ARIA tablist.

## Review stage, device frame, board

- **Viewports:**
  - ≥960px wide: an oat stage with a 320px left panel and the phone frame.
  - 600–959px: the frame centered, with no panel.
  - <600px: the app goes full-bleed at `100dvh`, with `env(safe-area-inset-*)` in place of the simulated status bar and home indicator.
- **PhoneFrame:** a 393×852 screen in a 12px chocolate bezel (radius 55 screen / 67 outer), plus a simulated status bar (59) and home indicator (34). The status bar tone follows the screen:
  - light on chocolate: splash, onboarding 1, home, loading, result
  - dark on cream, sky, or oat: everything else

  The frame scales by `min(1, (innerHeight − 48)/876)`.
- **Panel** (`aside`, only at ≥960px):
  - 흐름: `스플래시부터 보기`, `온보딩 보기`, `홈 · 진단 전`, `홈 · 진단 후`, `진단 시작 화면`
  - 결과 카드: `기본`, `자라는 중`, `펌 컬`, `전문가 안내`, each of which jumps the live phone to that variant's result screen
  - `결과 카드 4종 보기`: a toggle with `aria-pressed`
- **Board:** while that toggle is pressed, the phone area is replaced by a horizontal row of four plain 393×852 frames with no bezel.
  - Each frame renders `ResultScreen mode="board"`, which includes the status bar but has no entrance animation, no timers, and `inert` + `aria-hidden` content. A visually hidden summary describes the board.
  - Frame labels sit above each frame:
    - `기본 · C·2·3 · 균형`
    - `자라는 중 · ?·2·3 · 수분 부족`
    - `펌 컬 · C·2·3 임시 · 단백질 부족`
    - `전문가 안내 · C·2·3 · 둘 다 부족`
  - Scale is `max(0.75, min(1, fitHeight, fitWidth))`. When the row doesn't fit, it scrolls horizontally.
  - A jump button turns the board off and loads the live phone.

## State (`app/store.ts`)

`useReducer` lives in `App.tsx` and is shared through `StoreContext`, so the panel, the live phone, and the board read one store.

```ts
type Phase = 'splash' | 'onboarding' | 'main'
type Tab = 'home' | 'recipes' | 'reading' | 'products' | 'my'
type ScreenId = 'treatment' | 'treatmentWhen' | 'treatmentRemains' | 'pattern' | 'thickness'
  | 'density' | 'goals' | 'scalp' | 'wetTest' | 'signals' | 'porosity'
type Step = { kind: 'intro' } | { kind: 'question'; screen: ScreenId; attempted: boolean }
  | { kind: 'loading' } | { kind: 'result' }
interface Answers {
  treatments: ('straight' | 'perm' | 'bleach' | 'none')[]
  treatmentWhen: 'lt1' | '1to6' | 'gt6' | null
  treatmentRemains: 'yes' | 'no' | null
  pattern: 'W' | 'C' | 'S' | 'unknown' | null
  thickness: 1 | 2 | 3 | null
  density: 1 | 2 | 3 | null
  goals: ('start' | 'repair' | 'chop' | 'define' | 'volume')[]
  scalpType: 'dry' | 'normal' | 'oily' | null
  scalpFlags: ('redness' | 'sting' | 'odor')[]
  wetTest: 'stretchSnap' | 'frizz' | 'unknown' | null
  moisture: 0 | 1 | 2 | null   // 부드러워요 / 조금 거칠어요 / 푸석푸석해요
  protein: 0 | 1 | 2 | null    // 탄탄해요 / 조금 말랑해요 / 흐물흐물해요
  porosity: 'fast' | 'medium' | 'slow' | null
}
interface AppState {
  phase: Phase; onboardingStep: 0 | 1 | 2; tab: Tab
  diagnosis: { step: Step; answers: Answers; returnTab: Tab; triggerId: string | null; dir: 1 | -1 } | null
  draft: { answers: Answers; screen: ScreenId } | null
  result: CardData | null      // last completed result
  justDiagnosed: boolean       // shows the home banner
  saved: string[]              // bookmarked content ids
  stage: 'phone' | 'board'
}
```

Actions:

- **Navigation:** `SPLASH_DONE`, `ONBOARDING_NEXT`, `ONBOARDING_BACK`, and `ONBOARDING_FINISH` (which skip and the final button also dispatch) move to `main`/`home`. `SELECT_TAB` switches tabs. `DISMISS_BANNER` and `TOGGLE_SAVED(id)` do what their names say.
- **Opening diagnosis:** `OPEN_DIAGNOSIS({ triggerId })` opens the intro.
- **Starting or resuming:**
  - `START_QUIZ` starts with fresh answers on `treatment` and clears the draft.
  - `RESUME_QUIZ` loads the draft at its screen. If that screen is no longer in `screensFor(answers)`, it goes to the first incomplete screen instead.
- **Answering:** `SET_ANSWER(field, value)` sets a single answer. `TOGGLE_ANSWER(field, value)` toggles a multi-select value. In `treatments`, choosing `none` sets `['none']` and clears `treatmentWhen` and `treatmentRemains`. Choosing anything else removes `none`.
- **Moving through questions:**
  - `NEXT` checks the current screen. If it's incomplete, it sets `attempted: true`. If it's complete, it goes to the next screen in `screensFor(answers)`, or to `loading` after `porosity`.
  - `BACK` goes to the previous screen in the same list, or to the intro from `treatment`.
  - Both actions are ignored outside the `question` step, which prevents double presses.
- **Finishing:** `SHOW_RESULT`, dispatched by the loading timer, sets `result = scoreDiagnosis(answers)` and `justDiagnosed = true`, sets `draft = null`, and moves to the result step. `RETAKE` from the result returns to the intro, and the old result stays until the next `SHOW_RESULT`.
- **Closing:** `CLOSE_DIAGNOSIS` from a question or loading saves the draft; from loading the saved screen is `porosity`. From the intro or result it saves nothing. In all cases it restores `returnTab`. `VIEW_RECIPES` closes and sets the tab to `recipes`.
- **Review stage:** `PRESET(id)` jumps to `splash`, `onboarding`, `homeBefore`, `homeAfter` (result = 기본, no banner), `intro`, or `result:<variant>` (the variant's answers are scored live and `justDiagnosed` is true). `SET_STAGE` switches between phone and board.

Quiz helpers (`diagnosis/flow.ts`; `content/quiz.ts` holds only the screen data):

- `screensFor(a)` returns all 11 screen IDs, minus the two follow-ups when `treatments` includes `none`.
- `sectionOf` maps the three treatment screens to section 1, then pattern through porosity to sections 2–9.
- `isComplete` requires a non-empty multi-select for treatment and goals. Scalp needs a `scalpType`, and the flags are optional. Signals needs both values. Every other screen needs a non-null value.
- `progressOf(screen) = (section − 1 + sub/3) / 9`, where `sub` is 0, 1, or 2 across the treatment screens. The indicator shows `{section} / 9`, so skipping the follow-ups jumps from 1/9 to 2/9 consistently.

Focus and overlay:

- The diagnosis renders as `role="dialog" aria-modal="true" aria-label="컬 진단"` over the whole screen, so the tab bar is hidden. The underlying app gets `inert` while it's open.
- The review panel sits outside the phone and stays interactive while the dialog is open, so the jump buttons keep working.
- Escape anywhere in the dialog dispatches `CLOSE_DIAGNOSIS`.
- On every step or screen change, focus moves to the new H1 (`tabIndex={-1}`).
- On close, focus returns to `triggerId` if it still exists. Otherwise it goes to the visible page's H1.
- Triggers have stable IDs:
  - `cta-home-start`, `cta-recipes-start`, `cta-products-start`
  - `cta-my-start`, `cta-my-retake`
  - `cta-panel-intro` (dispatches `PRESET('intro')` and is passed as the trigger, so focus returns to the panel button)

## Screens

### Splash

- The chocolate screen shows clutter at 393 wide (393×278), centered above `컬로운` (display, cream) and `Your own curl recipe` (caption, oat), then a cream CurlLoader.
- `role="status"` announces `컬로운을 준비하고 있어요`.
- The splash advances when `document.fonts.ready` resolves, no sooner than 2000ms and no later than 4000ms. Timers are cleared on unmount, which keeps StrictMode safe.

### Onboarding (3 steps)

The top 58% is an art panel and the bottom is a cream sheet.

- **Top bar:** the back IconButton (`이전`) shows on steps 2–3. `건너뛰기` (a TextButton) sits on the right. The control color follows the panel: cream on chocolate, chocolate on sky or oat.
- **Panels:**
  1. Chocolate panel with hair everywhere, full-bleed 393 wide and flush to the bottom.
  2. Sky panel with up-do at 379 high, centered and flush to the bottom.
  3. Oat panel with brewing at 367 high, centered with a 12px bottom inset.
- **Sheet:** CurlProgress (N = 3), `1 / 3` text, the H1 and body, then a primary lg button:
  1. `숨어 있던 내 컬, 다시 만나 볼까요?` — `몇 년 동안 펴 온 머리여도 괜찮아요. 새로 자라는 뿌리부터 천천히 알아 가요.` — `다음`
  2. `내 컬 타입부터 알아봐요` — `질문에 하나씩 답하면 컬 타입 카드가 나와요. 정답은 없어요. 내 머리가 있을 뿐이에요.` — `다음`
  3. `요리책처럼 따라 하는 컬 케어` — `재료와 순서가 적힌 레시피로 시작해요. 매일 같은 컬이 나오진 않아도, 매일 조금씩 친해질 거예요.` — `컬로운 시작하기`
- **Motion and input:** steps slide on translateX over 300ms, or switch instantly under reduced motion. Swipe and the arrow keys also change the step.

### Home before diagnosis

1. **Chocolate hero:**
   - Chip `진단 전` (pink fill), H1 `내 컬 레시피는 아직 백지예요` (cream), body `몇 가지 질문으로 내 컬 타입부터 알아봐요. 결과는 언제든 다시 진단해서 바꿀 수 있어요.`
   - onDark lg button `진단 시작하기` (`cta-home-start`)
   - hair everywhere at full bleed (393×260), flush to the hero's bottom edge
   - The CTA sits above the fold.
2. **`진단 전에 읽어 보면 좋아요`:**
   - FeaturedArticle: a pink 345×200 band with brewing at 184 high, bottom-centered. Below it: tag chips `기초` and `3분 읽기`, then the H3 `비밀 레시피는 없어요, 순서가 있을 뿐이에요` and a bookmark.
   - A lilac text card: `전환기` · `매직 졸업 중, 경계선은 언제 자를까요?` · `4분 읽기`.
3. **`컬 레시피`:** an empty state with CurlSpiral, `진단을 마치면 첫 레시피가 여기에 놓여요.`, and a secondary `진단 시작하기`.
4. **`제품 고르기`:** a sage card, `컬로운은 순위를 매기지 않아요. 내 컬에 맞는 이유가 있는 제품만 골라 보여 드려요.`
5. **Footer:** CurlDivider and `Your own curl recipe`.

### Home after diagnosis

1. **Banner:** shown while `justDiagnosed` is true. Text: `내 컬 카드가 나왔어요. 오늘부터 {code}에 맞춰 채워 둘게요.`, with a close control.
2. **Chocolate hero:**
   - Eyebrow `내 컬 카드` (oat), then the MiniCurlCard: the card tint, radius 24, padding 20. It shows the code (32/700) with any tag pills, the subtitle, and 3 chips: the balance (`수분·단백질 균형` / `단백질 부족` / `수분 부족` / `둘 다 부족`), `다공성 {낮음·보통·높음}`, and `손상 {낮음·보통·높음}`.
   - When `scalpAlert` is set, a fourth chip `전문가 상담을 권해요` (cream fill) follows.
   - A treatment caption in cream when a treatment exists: `시술 후 {1개월 이내·1–6개월·6개월 이상} · {remains}`. The remains text is:
     - straightening only: `펴진 부분이 남아 있어요`
     - perm only: `펌한 부분이 남아 있어요`
     - bleach only: `탈색한 부분이 남아 있어요`
     - more than one treatment: `시술한 부분이 남아 있어요`
     - mostly cut off: `시술한 부분은 거의 잘라 냈어요`
   - onDark `내 컬 카드 보기` (to the 내 컬 tab), then hair everywhere flush to the bottom.
3. **`오늘의 레시피`:** a compact RecipeCard with the eyebrow `{code} · {for}용`, the title, meta, and ingredients, plus a primary `레시피 보기` that goes to the 레시피 tab.
4. **`내 컬을 위한 읽을거리`:** the FeaturedArticle (brewing), then one text card:
   - growing out: `전환기` · `반은 펴지고 반은 컬, 반반 머리 다루는 법` · `5분 읽기`
   - otherwise: `스타일링` · `오후만 되면 컬이 풀리는 이유` · `3분 읽기`
5. **`이유가 있는 제품`:**
   - Intro line: `순위가 아니라 이유로 고른 예시예요. 브랜드와 가격 없이, 어떤 성분과 질감이 맞는지만 알려 드려요.`
   - Three generic product cards: a type label, a name such as `가벼운 컬 크림`, and a `이유` line tied to the result, plus a bookmark.
   - No prices, brands, ranks, or buy buttons.
6. **Footer.**

### Tabs

- **PlaceholderPage pattern** (cream):
  - wordmark (20 high) on top, then the H1 with a CurlUnderline, a one-line description, and 2–3 header stickers
  - an `IllustrationSlot` labeled `[새 캐릭터 일러스트] {tab}`: a dashed stone frame, visibly a placeholder
  - a note card and one forward action
- **레시피:**
  - Before diagnosis: `진단을 마치면 첫 레시피가 여기에 놓여요.` and `진단 시작하기` (`cta-recipes-start`).
  - After diagnosis: the full RecipeCard at the top (eyebrow, H2 title, meta, `재료` list, numbered `순서`), then a note card `다음 레시피도 {code}에 맞춰 쓰고 있어요.`, a secondary `홈으로 가기`, and the caption `레시피는 참고용이에요. 머리 상태를 보며 양과 시간을 조절해 주세요.`
- **읽을거리:** the FeaturedArticle (brewing) first, then the two text cards and the note `첫 호를 편집하고 있어요. 곧 읽을 수 있어요.`
  - Articles are static `<article>` cards with no fake links. The bookmark is the only control.
  - In both states, the FeaturedArticle is the only brewing placement outside onboarding.
- **제품:**
  - Before diagnosis: the explanation card plus `진단 시작하기` (`cta-products-start`).
  - After diagnosis: the same three reason cards as on home, plus the note `내 컬에 맞는 첫 리스트를 고르고 있어요.`
- **내 컬:**
  - Before diagnosis: an empty state with CurlSpiral, `아직 만난 컬이 없어요. 진단을 마치면 내 컬 카드가 여기에 놓여요.`, and `진단 시작하기` (`cta-my-start`).
  - After diagnosis:
    - the H1 `내 컬` and the CurlCard
    - a row with secondary `이미지로 저장` and secondary `다시 진단하기` (`cta-my-retake`, which opens the re-diagnosis intro), plus the export status line
    - `저장한 항목 {n}개`: the saved cards, or `아직 저장한 항목이 없어요. 마음에 드는 글이나 제품에 책갈피를 눌러 보세요.` when there are none

## Diagnosis

### Intro

- The sky top panel holds up-do at 379 high, bottom-anchored, with the close IconButton (`진단 닫기`) at top right. The cream sheet below holds:
  - H1 `내 컬, 처음 만나볼까요?`, or `내 컬, 다시 만나볼까요?` when a result exists
  - the note `약 5분 · 거울과 물 한 컵이 필요해요`
  - with a result, the extra line `새 결과가 나오면 지금 카드 대신 보여 드려요.`
- **No draft:** primary lg `진단 시작`.
- **Draft exists:** the line `답하던 진단이 있어요. {section} / 9에서 멈췄어요.`, then primary `이어서 하기` and secondary `처음부터 다시`, which dispatches `START_QUIZ`.

### Question screens

Every question screen shares this layout:

- **Top bar (44):**
  - left: back IconButton, labeled `이전 질문`, or `진단 소개로 돌아가기` on the first screen
  - center: `{section} / 9` (13/600, cocoa)
  - right: close (`진단 닫기`)
- **Progress:** a 345×28 CurlProgress with `role="progressbar"`, `aria-valuemin="0"`, `aria-valuemax="9"`, `aria-valuenow={section − 1}`, and `aria-valuetext="9단계 중 {section}단계"`.
- **Body:**
  - eyebrow `{section} · {sectionTitle}` (13/600 cocoa), then the H1 and a helper line (16, cocoa)
  - the options as a `<fieldset>` whose `<legend>` is the H1. The H1 is focused, and `aria-describedby` points to the helper and the hint.
- **Sticky footer:**
  - hint line (13, tomato, `aria-live="polite"`)
  - primary lg full-width `다음`, or `결과 보기` on porosity
- **Answer cards:**
  - Each is a `<label>` wrapping a visually hidden native radio or checkbox. Unselected cards are cream with a 1.5px chocolate outline.
  - When selected, the fill turns to the section color, the outline thickens to 2.5px, and the indicator fills: a solid dot for radio, a check for checkbox. Selection is never shown by color alone.
  - Section colors: 1 pink, 2 lilac, 3 sage, 4 mustard, 5 sky, 6 pink, 7 lilac, 8 sage, 9 sky.
  - Sub-labels are cocoa when unselected and chocolate when selected.
  - Layouts:
    - grid2: min 128 high, 56 motif
    - grid3: min 120 high, 48 motif
    - list: min 72 high, 44 motif on the left, indicator on the right
  - Focus shows on the card through `:focus-within`.
- **Transitions:** screens slide 24px and fade over 220ms in the direction of travel. Under reduced motion they switch instantly.

| # | id | Eyebrow | H1 | Helper | Input | Options (label — sub — motif) |
|---|---|---|---|---|---|---|
| 1 | treatment | 1 · 시술 이력 | 어떤 시술을 해 봤어요? | 해 본 시술을 모두 골라 주세요. 기억나는 만큼이면 돼요. | checkbox, grid2, `없음` exclusive | 매직·스트레이트 — 곧게 편 시술 — straight3; 펌 — 컬을 넣은 시술 — rod; 탈색 — 색을 뺀 시술 — sparkle; 없음 — 해 본 적 없어요 — wave |
| 1 | treatmentWhen | 1 · 시술 이력 | 가장 최근 시술은 언제였어요? | 여러 번 했다면 가장 최근 시술을 기준으로 골라 주세요. | radio, grid3 | 1개월 이내 — growth15; 1–6개월 — growth45; 6개월 이상 — growth75 |
| 1 | treatmentRemains | 1 · 시술 이력 | 시술한 부분이 아직 남아 있어요? | 끝부분의 결이나 색이 뿌리 쪽과 다르다면 남아 있는 거예요. | radio, grid2 | 아직 남아 있어요 — mixedStrand; 거의 다 잘라 냈어요 — curlStrand |
| 2 | pattern | 2 · 컬 패턴 | 마른 머리의 컬은 어떤 모양이에요? | 아무것도 바르지 않은 채 거울로 봐 주세요. 가장 가까운 모양이면 돼요. | radio, grid2 | 물결(W) — 느슨한 S자 물결 — wave; 곱슬(C) — 동그란 고리 — curl; 강곱슬(S) — 촘촘한 스프링 — coil; 잘 모르겠어요 — 아직 잘 안 보여요 — question |
| 3 | thickness | 3 · 굵기 | 머리카락 굵기는 어때요? | 머리카락 한 가닥을 손가락 사이에 비벼보세요 | radio, grid3 | 가늘다 — 거의 안 느껴져요 — strandThin; 보통 — 살짝 느껴져요 — strandMid; 굵다 — 또렷하게 느껴져요 — strandThick |
| 4 | density | 4 · 숱 | 숱은 얼마나 돼요? | 한 손으로 머리를 묶듯 쥐어보세요 | radio, grid3 | 적다 — 손이 남아요 — bundleS; 보통 — 딱 쥐어져요 — bundleM; 많다 — 한 손이 버거워요 — bundleL |
| 5 | goals | 5 · 목표 | 컬로운에서 어떤 걸 해 보고 싶어요? | 여러 개 골라도 돼요. | checkbox, list | 시작해보고 싶어요 — sprout; 손상 회복 — mend; 펴진 부분 자르기(chop) — chop; 컬 정의 — define; 볼륨 — volume |
| 6 | scalp | 6 · 두피 | 두피는 어떤 편이에요? | 머리를 감고 하루 지났을 때를 떠올려 보세요. | radio grid3, then a second fieldset | 건성 — 당기고 각질이 보여요 — dropEmpty; 중성 — 별다른 느낌이 없어요 — dropHalf; 지성 — 금방 기름져요 — dropFull. Then the legend `요즘 이런 신호도 있어요?` and helper `있는 것만 골라 주세요. 없으면 그냥 넘어가도 돼요.`, with 56-high checkbox rows 붉음 / 따가움 / 냄새 |
| 7 | wetTest | 7 · 젖은 모발 테스트 | 젖은 머리카락을 살짝 당겨 볼까요? | An oat instruction card: `IllustrationSlot` 313×140 labeled `[새 일러스트] 젖은 모발 테스트`, then the steps 빠진 머리카락 한 가닥을 물에 적셔요 / 양 끝을 잡고 천천히 당겨요 / 어떻게 변하는지 지켜봐요 | radio, list | 쭉 늘어나다 끊김 — 고무줄처럼 늘어나다 툭 끊겨요 — snap; 부스스함 — 거칠게 부풀어요 — frizz; 잘 모르겠어요 — 지금은 해 보기 어려워요 — question |
| 8 | signals | 8 · 수분·단백질 신호 | 요즘 머리가 보내는 신호를 골라 주세요 | 딱 맞지 않아도 가장 가까운 쪽이면 돼요. | two SignalScales | `마른 머리를 만지면`: 부드러워요 / 조금 거칠어요 / 푸석푸석해요. `젖은 머리를 만지면`: 탄탄해요 / 조금 말랑해요 / 흐물흐물해요 |
| 9 | porosity | 9 · 다공성 | 적신 머리가 마르는 데 얼마나 걸려요? | 드라이어 없이 자연 건조할 때를 떠올려 보세요. | radio, grid3, CTA `결과 보기` | 금방 — 생각보다 빨리 말라요 — drop1; 보통 — 적당히 걸려요 — drop2; 오래 — 한참 축축해요 — drop3 |

**SignalScale:**

- Each scale is a fieldset with a legend and three native radios drawn as a slider track. The track is a 4px chocolate line with three 44×44 stop targets, the chosen stop shows a 20px chocolate knob, and the labels sit under the stops.
- Native radio-group arrow keys move the knob. Nothing is preselected.
- Selection is shown by the knob plus the label weight going from 400 to 700.

**Validation.** On a failed `다음`, the hint text depends on the screen:

- single-choice screens: `답을 하나 골라 주세요`
- multi-select screens: `하나 이상 골라 주세요`
- scalp: `두피 타입을 하나 골라 주세요`
- signals: `두 질문 모두 골라 주세요`

Focus then moves to the first input of the first incomplete group. The hint clears as soon as the screen is complete. Nothing auto-advances.

### Loading

- The screen is chocolate, with close (`진단 닫기`, cream) at top right.
- The three clutter crops sit in a row: the comb at 96 wide (rotated −8°) and the clips at 84 (rotated 10° and −4°). They bob with the CSS keyframe `bob` (translateY 0 → −10px → 0, 1.2s ease-in-out, infinite), with delays of 0, 160, and 320ms. Under reduced motion they hold still.
- Below the stickers: H1 `컬을 읽는 중이에요` (cream) and the caption `답을 하나씩 맞춰 보고 있어요` (oat).
- The wrapper has `role="status"`, `aria-live="polite"`, and `aria-busy="true"`.
- After 2200ms it dispatches `SHOW_RESULT`. The timer is cleared on unmount or close.

### Scoring (`diagnosis/score.ts`, pure)

```ts
growing = treatments.has('straight') && remains === 'yes'
perm    = treatments.has('perm') && remains === 'yes' && !growing   // 자라는 중 wins over 임시
curl    = growing || pattern === 'unknown' ? '?' : pattern
tags    = growing ? ['자라는 중'] : perm ? ['임시'] : []
moistureNeed = moisture + (wetTest === 'frizz' ? 1 : 0)
proteinNeed  = protein + (wetTest === 'stretchSnap' ? 1 : 0)
             + (treatments.has('bleach') && remains === 'yes' ? 1 : 0)
balance  = moistureNeed >= 2 && proteinNeed >= 2 ? 'both'
         : moistureNeed >= 2 ? 'moisture' : proteinNeed >= 2 ? 'protein' : 'balanced'
porosity = { fast: 'high', medium: 'medium', slow: 'low' }[answer]
damagePts = (remains === 'yes' ? 2·bleach + straight + perm + (when === 'lt1' ? 1 : 0) : 0)
          + (wetTest === 'stretchSnap' ? 1 : 0)
damage   = damagePts === 0 ? 1 : damagePts <= 2 ? 2 : 3     // 낮음 / 보통 / 높음
scalpAlert = scalpFlags.length > 0
figure   = growing ? 'rootsOnly' : { W: 'wave', C: 'curl', S: 'coil', '?': 'unknown' }[curl]
code     = `${curl}·${thickness}·${density}`
```

Goals only pick content. They never count as damage. Labels come from `copy.ts`:

- curl: `물결` / `곱슬` / `강곱슬` / `숨은 컬`
- thickness: `가늚` / `보통` / `굵음`
- density: `적음` / `보통` / `많음`
- levels: `낮음` / `보통` / `높음`
- guidance: `균형 유지` / `단백질 보충` / `수분 먼저` / `수분 먼저 · 단백질 조금`
- subtitle: `{가는 모발에·보통 굵기에·굵은 모발에} {숱이 적은·숱이 보통인·숱이 많은} {물결·곱슬·강곱슬·머리}`. `머리` replaces the curl word when the curl is `?`. The longest subtitle measures about 228px at 16px, inside 305.

Card tints (`cardColor(balance, porosity)`): the hue comes from the balance, and the tint strength from porosity. Every pair keeps chocolate text at 5.6–8.6:1.

| Balance → hue | Low porosity (100%) | Medium (70%) | High (45%) |
|---|---|---|---|
| 균형 → sage | `#A8B49B` | `#BDC4B2` | `#CED2C5` |
| 단백질 부족 → pink | `#D2B4BA` | `#DAC4C8` | `#E1D2D3` |
| 수분 부족 → sky | `#A9C8DB` | `#BDD2DF` | `#CEDBE2` |
| 둘 다 부족 → lilac | `#C4B1C6` | `#D0C2D0` | `#DBD1D9` |

### Result screen (`ResultScreen`, live and board modes)

The vertical stack is: status bar 59, top bar 44, card, 12, actions 52, 4, retake 44, disclaimer 39, 8, home indicator 34. The tallest card (554, with the banner) totals 850, so all four variants fit 852 without scrolling. Shorter cards are centered in the space that's left.

- **Background and top bar:** a chocolate background. The top bar has the centered title `내 컬 카드가 나왔어요` (17/600 cream, the screen's H1) and close (`결과 닫기`) on the right.
- **Card:** the CurlCard. On entry it moves from translateY(24px) rotate(−2°) to rest over 400ms with ease-out. Under reduced motion it fades in over 150ms. In board mode it doesn't animate.
- **Actions:** outlineOnDark `이미지로 저장` and onDark `내 레시피 보기` (the primary, which dispatches `VIEW_RECIPES`) share a row.
- **Below the actions:**
  - TextButton `다시 진단하기` (cream), which dispatches `RETAKE`
  - caption (oat): `결과는 참고용이에요. 머리는 계절과 컨디션에 따라 달라져요.`
  - export feedback: `ExportControl` keeps a persistent `role="status"` element. While the status isn't idle, it shows as a pill (cream, 1.5px chocolate outline, 13/600) floating 8px above the action row, over the card's bottom edge. The PNG is drawn from data, so the pill never appears in it. In 내 컬 the same status is an inline line under the buttons.

### CurlCard spec (`CARD` constants shared by DOM and canvas)

- **Frame:** 345 wide, radius 24, flat tint fill, padding 20 / 18. An inner frame inset 8 has a 1.5px chocolate line at radius 16.
- **Stack, top to bottom:**
  1. **Header (48):** three equal columns split by 1.5px chocolate rules.
     - Row 1: `CURL`, `THICKNESS`, `DENSITY` (11/600, tracking 0.08em, drawn letter by letter in the canvas). A tag pill can follow `CURL`: 18 high, 11/600, cream with a 1px outline.
     - Row 2: the Korean label, such as `곱슬`, `보통`, `많음` (15/700).
     - A 1.5px rule runs under the header, then a 14px gap.
  2. **Code (44):** for example `C·2·3` at 40/700, centered. It's the card's H2, with the screen-reader text `컬 타입 C, 굵기 2, 숱 3`.
  3. **Subtitle (24):** 16/600, centered. Then a 14px gap.
  4. **Illustration frame (305×160):** a 1.5px chocolate dashed border (6/4) with no fill. It holds the figure at 120, centered at top 8. A 22-high label pill sits 8 above the bottom edge and reads `캐릭터 일러스트 자리 · {물결 머리·곱슬 머리·강곱슬 머리·숨은 컬·뿌리부터 곱슬}`. The frame has `role="img"` and `aria-label="새 캐릭터 일러스트 자리, {label}"`. Then a 14px gap.
  5. **Gauges (3 rows × 24, 2px gaps):** a `<dl>`. Each row has a 14/600 label on the left, and on the right three 10px dots (`aria-hidden`) plus the value text (13, min-width 64).
     - `수분·단백질 밸런스`: the dot position encodes the result. Left means 수분 부족, middle 균형, and right 단백질 부족. Both outer dots mean 둘 다 부족.
     - `다공성` and `손상`: 1–3 dots are filled from the left.
  6. **Banner (if scalpAlert):** a 12 gap, then a 76-high cream box with a 1.5px outline, radius 16, and 10/14 padding.
     - Line 1 is the heading `전문가 상담을 권해요` (14/700).
     - Below it, `두피에 신호가 있어요. 피부과 상담을 함께 권해요` (13/1.4) wraps to at most two lines. The canvas wraps it at spaces using `measureText`.
     - On screen the banner is `role="note"`.
  7. **Footer (22):** a 14 gap first. The wordmark is on the left at 18 high. The guidance pill is on the right: 22 high, 12/600, cream with a 1px outline.
- **Height:** 466, or 554 with the banner.
- **Stickers:** positions are relative to the illustration frame and shared with the canvas.
  - symbol stamp: a 52 cream disc with a 1.5px outline and symbol.svg at 36 high, at (−8, −12), rotated −12°
  - mustard star (24) at (278, −10), rotated 12°
  - pink heart (18) at (284, 124), rotated −8°
  - squiggle (44×20) at (−4, 136), rotated −6°

### Variants and expected output (`content/sample.ts`)

| Variant | Answers | Code / tags | Balance → hue | Porosity → tint | Damage | Banner |
|---|---|---|---|---|---|---|
| 기본 | 없음; C; 보통; 많다; goals 컬 정의; 중성; wet 잘 모르겠어요; signals 0/0; 오래 | `C·2·3` | 균형 → sage | 낮음 → `#A8B49B` | 낮음 | no |
| 자라는 중 | 매직·스트레이트, 6개월 이상, 아직 남아 있어요; C; 보통; 많다; chop + 시작; 중성; 부스스함; 1/0; 보통 | `?·2·3`, `자라는 중` | 수분 부족 → sky | 보통 → `#BDD2DF` | 보통 | no |
| 펌 컬 | 펌, 1–6개월, 아직 남아 있어요; C; 보통; 많다; 컬 정의 + 볼륨; 지성; 쭉 늘어나다 끊김; 0/1; 금방 | `C·2·3`, `임시` | 단백질 부족 → pink | 높음 → `#E1D2D3` | 보통 | no |
| 전문가 안내 | 탈색, 1개월 이내, 아직 남아 있어요; C; 보통; 많다; 손상 회복; 건성 + 붉음, 따가움; 쭉 늘어나다 끊김; 2/1; 오래 | `C·2·3` | 둘 다 부족 → lilac | 낮음 → `#C4B1C6` | 높음 | yes |

Subtitles: `보통 굵기에 숱이 많은 곱슬` for all variants except 자라는 중, which gets `보통 굵기에 숱이 많은 머리`.

### PNG export (`diagnosis/exportCard.ts`)

1. **Guard:** if the status is `working`, ignore the click. Otherwise set it to working: the button gets `aria-busy`, and the status line reads `이미지를 만들고 있어요`.
2. **Fonts:** wait for `document.fonts.ready` and run `document.fonts.load` for `400/600/700 16px "Pyeojin Gothic"`. The canvas font strings use the same stack as CSS, so a local SD 초양 matches too.
3. **Images:** load wordmark.svg and symbol.svg as `Image` objects from their imported URLs. These SVGs contain paths only, with no `foreignObject`, so the canvas doesn't get tainted.
4. **Drawing:**
   - The canvas is `CARD.width × 3` by `height × 3` (1035 × 1398 or 1662) with `ctx.scale(3, 3)`. The corners stay transparent, like a die-cut sticker.
   - Fill a `roundRect` with the tint, then stroke the inner frame.
   - Draw the header rules, the text, and the tags. Center text with `measureText`, and space tracked caps by hand instead of relying on `ctx.letterSpacing`.
   - Draw the dashed frame (`setLineDash`), the figure and stickers as Path2D strings from `motifs.tsx` and `stickers.tsx`, the gauges, the banner, and the footer.
   - All colors come from `palette.ts`.
5. **Output:** call `canvas.toBlob('image/png')` and name the file `curlown-card-{code}.png`. In the name, `·` is removed and `?` becomes `X`, so `C·2·3` gives `curlown-card-C23.png` and `?·2·3` gives `curlown-card-X23.png`.
6. **Delivery:**
   - If `matchMedia('(pointer: coarse)')` is true and `navigator.canShare({ files })` is too, call `navigator.share({ files, title: '내 컬 카드' })`. An `AbortError` (the user cancelled) returns to idle silently.
   - Otherwise download through a temporary `<a download>` and revoke the object URL afterward.
7. **Status:** success shows `이미지를 저장했어요` for 3s, then returns to idle. Any failure shows `이미지를 만들지 못했어요. 다시 눌러 주세요` until the next press.
8. **States:** `idle | working | done | error`, local to the export control. The control is shared by the result screen and 내 컬.

## Content (`content/sample.ts`)

Recipes are brand-free and chosen by balance. The eyebrow is `{code} · {for}용`, the meta line lists time · difficulty · ingredient count, and each recipe has three steps.

- **균형 잡힌 머리 — `가볍게 스크런치 컬`** (15분 · 쉬움 · 재료 3가지)
  - 재료: 가벼운 컬 크림 한 줌 / 마이크로파이버 타월 / 기다리는 마음 약간
  - 순서: 물기가 뚝뚝 떨어질 때 컬 크림을 발라요 / 손바닥을 오목하게 모아 아래에서 위로 쥐어요 / 다 마를 때까지 손대지 않고 기다려요
- **수분이 부족한 머리 — `물 한 컵 수분 레시피`** (20분 · 쉬움 · 재료 3가지)
  - 재료: 수분 컨디셔너 넉넉히 / 분무기에 담은 물 한 컵 / 살이 넓은 빗
  - 순서: 컨디셔너를 바른 채 넓은 빗으로 엉킨 곳을 풀어요 / 헹굴 때 컨디셔너를 조금 남겨 둬도 괜찮아요 / 분무기로 물을 더해 가며 컬을 모아 쥐어요
- **단백질이 부족한 머리 — `단백질 한 스푼 마스크 데이`** (30분 · 보통 · 재료 3가지)
  - 재료: 단백질 마스크 한 스푼 / 샤워 캡 / 타이머 10분
  - 순서: 샴푸 후 물기를 가볍게 짜고 마스크를 발라요 / 샤워 캡을 쓰고 10분 기다려요 / 충분히 헹군 뒤 평소처럼 마무리해요
- **수분과 단백질이 모두 부족한 머리 — `수분 먼저, 단백질은 살짝`** (25분 · 보통 · 재료 4가지)
  - 재료: 수분 컨디셔너 / 단백질 마스크 반 스푼 / 마이크로파이버 타월 / 느긋한 저녁
  - 순서: 컨디셔너로 먼저 촉촉하게 풀어 줘요 / 끝부분에만 마스크를 얇게 얹어요 / 타월로 감싸 쥐고 자연 건조해요

Products are three generic types per balance. Each `이유` line names the trait it addresses, for example `숱이 많은 곱슬은 가벼운 크림이 컬을 덜 눌러요.` Articles are as listed under Home and 읽을거리.

## Exact strings (verbatim from your briefs)

- **Splash:** `컬로운`, `Your own curl recipe`, `컬로운을 준비하고 있어요`
- **Onboarding:** `숨어 있던 내 컬, 다시 만나 볼까요?`, `내 컬 타입부터 알아봐요`, `요리책처럼 따라 하는 컬 케어`, `다음`, `이전`, `건너뛰기`, `컬로운 시작하기`
- **Home:** `진단 전`, `내 컬 레시피는 아직 백지예요`, `진단 시작하기`
- **Intro:** `내 컬, 처음 만나볼까요?`, `약 5분 · 거울과 물 한 컵이 필요해요`, `진단 시작`, `이어서 하기`, `처음부터 다시`
- **Question text:** `머리카락 한 가닥을 손가락 사이에 비벼보세요`, `한 손으로 머리를 묶듯 쥐어보세요`, `적신 머리가 마르는 데 얼마나 걸려요?`, `답을 하나 골라 주세요`
- **Treatment options:** `매직·스트레이트`, `펌`, `탈색`, `없음`, `1개월 이내`, `1–6개월`, `6개월 이상`, `아직 남아 있어요`, `거의 다 잘라 냈어요`
- **Profile options:** `물결(W)`, `곱슬(C)`, `강곱슬(S)`, `잘 모르겠어요`, `가늘다`, `보통`, `굵다`, `적다`, `많다`
- **Goal and scalp options:** `시작해보고 싶어요`, `손상 회복`, `펴진 부분 자르기(chop)`, `컬 정의`, `볼륨`, `건성`, `중성`, `지성`, `붉음`, `따가움`, `냄새`
- **Wet test and porosity options:** `쭉 늘어나다 끊김`, `부스스함`, `금방`, `오래`
- **Loading and result:** `컬을 읽는 중이에요`, `이미지로 저장`, `내 레시피 보기`, `다시 진단하기`, `자라는 중`, `임시`, `수분·단백질 밸런스`, `다공성`, `손상`
- **Export and alerts:** `이미지를 만들고 있어요`, `두피에 신호가 있어요. 피부과 상담을 함께 권해요`, `전문가 상담을 권해요`, `결과는 참고용이에요`

`전문가 상담을 권해요` is the visible heading of the card's banner. It also appears as the fourth mini-card chip on home when `scalpAlert` is set.

## Accessibility

- **Structure:** each screen has one H1, and focus moves to it on every screen change.
- **Landmarks:** `main` for the screen, `nav` for the tab bar, and `aside` for the panel.
- **Diagnosis dialog:** works as described under State. The underlying app is `inert`, and Escape closes the dialog.
- **Form controls:** native radios and checkboxes sit inside fieldsets with legends. The SignalScales are radio groups.
- **Announcements:** hints are `aria-live="polite"`. The progress bar has min, max, now, and valuetext. Loading uses `role="status"` with `aria-busy`. Export uses `aria-busy` and a status line. Saved toggles use `aria-pressed` and labels such as `{title} 저장`.
- **Card semantics:** described above, including hidden dots, value text, and screen-reader text for the code.
- **Targets and contrast:** every target is at least 44×44. Contrast follows the Text rules.
- **Focus rings** are visible on every surface.

## Motion

| Element | Motion | Reduced motion |
|---|---|---|
| Splash | 2–4s gate, loader dash cycle | static loader |
| Onboarding | 300ms slide | instant |
| Question change | 220ms slide 24px + fade | instant |
| CurlProgress | 450ms rAF tween | jump |
| Loading stickers | 1.2s bob, staggered | still |
| Result card | 400ms rise + rotate settle | 150ms fade |
| Underlines | 300ms draw-on | drawn |
| Board | none | none |

Transitions list their properties explicitly. Keyframes live in `index.css`, with a `prefers-reduced-motion` block, and JS reads the same media query through a hook.

## Edge cases

- **`없음` exclusivity:** choosing `없음` clears the other treatments and both follow-ups. Choosing a treatment after that removes `없음` and puts the follow-ups back into the screen list. Back navigation skips screens that aren't in the list.
- **Closing mid-quiz** keeps the draft. The intro then offers `이어서 하기` (with a stale-screen fallback) or `처음부터 다시`.
- **Re-diagnosis** keeps the old result everywhere until `SHOW_RESULT`. Closing the new quiz early leaves the old result intact.
- **Double presses** are ignored: `NEXT` and `BACK` outside the question step, `결과 보기`, and repeated export clicks.
- **Timers** for splash, loading, and the export status are cleared on unmount, so StrictMode's double effects are safe.
- **`justDiagnosed`** turns false when the banner is dismissed. Opening the diagnosis doesn't reset it.
- **Saved items:** content saved before diagnosis stays saved afterward, and `saved` survives re-diagnosis.
- **Narrow viewports:** the panel and board are hidden below 960px, and `stage` is forced back to `phone`.
- **Long labels** wrap with `keep-all`, and answer-card min heights stretch to fit.
- **Export failures:** an image or font failure, a missing `toBlob`, or a share error other than abort all lead to the error status.

## Implementation order

1. **Assets and site config:** convert and copy the 6 SVGs, copy the 7 WOFFs, and update `site.json`.
2. **Global CSS:** in `index.css`, add `@font-face`, the tokens, the base layer, and the keyframes, then create `palette.ts`.
3. **Shared visuals:** build `ui/curl.tsx`, `ui/motifs.tsx`, `ui/stickers.tsx`, `ui/art.tsx`, `ui/icons.tsx`, `ui/primitives.tsx`, and `TabBar`.
4. **Logic:** write `store.ts`, `diagnosis/flow.ts`, and `diagnosis/score.ts`, plus the data files `content/quiz.ts`, `copy.ts`, and `sample.ts`.
5. **Shell:** add `CurlownApp`, `PhoneFrame`, `App.tsx` (stage + panel), and `ResultBoard`.
6. **Screens:** Splash, Onboarding, Home (both states), then the four tabs.
7. **Diagnosis:** `DiagnosisFlow` (intro, loading), `QuestionScreen`, `ResultScreen`, `CurlCard`, and `exportCard`.
8. **Sticker and polish pass**, then verification.

## Verification

Run every check in this list. Each must pass (exit 0, or no output for the `rg` scans) unless a step says otherwise.

```sh
.figma/make/format src
pnpm exec tsc --noEmit
pnpm build
rg -n "shadow|gradient|backdrop|transition-all|transition: all" src                 # expect nothing
rg -n "완벽|보장|100%|!" src/content/copy.ts src/content/quiz.ts src/content/sample.ts  # data-only files holding every user-facing string
rg -n "#[0-9A-Fa-f]{3,8}\b" src -g '!src/index.css' -g '!src/content/palette.ts' -g '!src/assets/**'
grep -oh 'PyeojinGothic-[A-Za-z]*-[A-Za-z0-9_-]*\.woff' dist/assets/*.css | sort -u | wc -l  # expect 7 hashed font files
grep -E 'lang="ko"|<title>컬로운 Curlown</title>' dist/index.html                    # if tokens remain, report, don't hand-edit
# art unchanged: re-run pdftocairo into /tmp and `cmp` each file in src/assets/art
# exact strings: `rg -F` each string from the Exact strings list in src/content
```

In the running preview, walk through these checks. Don't start a server.

- **Viewports:** framed at 1440×900, scaled at 1280×720, and full-bleed at 390×844.
- **Keyboard-only quiz:** check a failed `다음`, the hint text, and where focus lands. Check that Escape at every step keeps the draft, and that `이어서 하기` works.
- **`없음` path:** it shows 9 screens, and the counter goes from 1/9 to 2/9.
- **Variants:** on the board, all four variants match the variants table. Each jump button loads the same result.
- **Export:** the saved PNG opens and matches the card's fonts, colors, and layout. Check the Pyeojin Gothic weights in DevTools.
- **Reduced motion:** emulate it and confirm the fallbacks.

## Known limitations (report as-is)

- **Hairline seams:** faint seams show where abutting shapes meet in the supplied art, at stroke joins in symbol, wordmark, and the clips. They're visible in the PDF render too, so they come from the source file. Fixing them belongs there (Illustrator Pathfinder → Unite, then re-export).
- **Sandboxed downloads:** a sandboxed preview iframe may block downloads without reporting an error. Test export in the deployed preview as well.
- **Safari export sharpness:** Safari may rasterize the SVG wordmark and symbol at their natural size before scaling, so they can look slightly soft in the PNG.
- **Font payload:** about 3.6 MB on first load. SD 초양 renders only where it's installed.

## Considered and rejected

- **Recoloring logos to cream for dark surfaces:** the art must stay unchanged. Chocolate surfaces use art that already carries a cream wordmark (clutter, hair everywhere).
- **Drawing our own comb and clip stickers:** the clutter crops match the brand exactly.
- **html-to-image or serializing the card SVG for export:** these add a dependency or risk Safari font timing. The canvas path is deterministic.
- **Native range inputs for signals:** the scale has three discrete labeled stops, and a radio group gives labels and keyboard support for free.
- **Auto-advance on single choice:** this conflicts with the explicit `다음` rule.
- **Prefilling answers on re-diagnosis:** the agreed behavior is fresh answers, with the draft resumable.
- **A router or localStorage persistence:** each review starts fresh, and the panel covers the jumps.
- **Hard-coded `/fonts` and `/art` public paths:** these break under the deploy base. Vite imports are base-safe.

## Out of scope

- Detail pages for articles, recipes, and products
- A backend, accounts, persistence, and analytics
- Real character art for new illustrations (labeled placeholders stand in)
- Sharing to specific social apps beyond the native share sheet
