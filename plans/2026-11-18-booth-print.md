# Booth Quiz → Label Print Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A booth page that runs a 4-tap curl quiz in Chrome on the MacBook and, on 출력하기, sends the pre-rendered label for that result to a NIIMBOT B21 Pro through niimbluelib, with exactly the designer's NiimBlue settings, and with printing switched off until the designer allows it.

**Architecture:** A second Vite entry (`booth.html`, `src/booth/`) beside the phone app. Labels are pre-rendered 1-bit PNGs (one per result) made by a Playwright script from a template. A print module turns a label into the exact bitmap NiimBlue would send (threshold 110, inner offset −30/−20) and, only when enabled, prints it with niimbluelib over Web Serial (USB-C).

**Tech Stack:** Vite 8 + React 19 + TypeScript, Tailwind 4 tokens from `src/index.css`, `@mmote/niimbluelib@0.49.1` (MIT), Playwright (already a devDependency) for label rendering and checks, `node --test` for unit tests.

**Spec:** `exhibition/print-prototype-plan.md` (settings table §2, parts §4, steps §5, risks §7). Paper/copy rules: `exhibition/paper-brief.md` §0.

## Global Constraints

- Runs in Chrome on the MacBook at `http://localhost:8443/booth.html` (localhost is a secure context for Web Serial). Tablet comes later; nothing Mac-specific in the UI.
- Print settings, verbatim from the designer's screenshots: canvas 632 × 1015 px, print direction `top`, threshold 110 on luminance `0.299R + 0.587G + 0.114B` (black if `< 110`) after flattening onto white, offset x −30 y −20 mode Inner (white canvas of the same size, image drawn at (−30, −20)), print task `D110M_V4`, density 3, speed 0, label type Black = 2 unless the roll's RFID tag gives one (`labelTypeInUse` in `src/booth/print/settings.ts`), page color SingleColor, totalPages 1.
- **No printing until the designer says so.** `printEnabled` defaults to `false`; with it off, 출력하기 only produces the bitmap (dry run).
- Label profile is data (one profile now, `54x86`); a later 50 mm continuous profile must be addable without code changes elsewhere.
- Label keys: `${CurlKey}${1|2|3}${1|2|3}-${'L'|'S'}`, CurlKey `W | C | S | Q | N` where `Q` = unknown/growing (shown as `?`) and `N` = straight (shown as `?`, straight silhouette). 5 × 3 × 3 × 2 = **90** labels at `public/labels/<key>.png`.
- Copy: Korean in Pyeojin Gothic, Latin and numbers in Styrene A, English only for names (WAVY | FINE | DENSE etc.). Sentence template `[가는|보통|굵은] 모발에 숱이 [적은|적당한|많은] [웨이브|곱슬|스파이럴|컬을 찾는 중인 머리|숨은 컬을 찾는 머리]`.
- The phone app (`index.html`, `src/App.tsx`) is unchanged.
- Keep niimbluelib's MIT notice: a credit line in the staff panel; the npm package carries its LICENSE file.

## Review Focus

1. Visitor taps 출력하기 while the printer is not connected → result screen stays, shows the code large and "결과지가 잠시 쉬고 있어요", no hang (Task 4 test `printLabel returns not-connected`).
2. Double tap on 출력하기 → exactly one job (Task 4 test `second call while busy returns busy`).
3. Printer goes to sleep mid-job → job ends with `timeout` after 20 s and the booth recovers (Task 4 test with a never-resolving fake, timeout injected as 50 ms).
4. A result whose silhouette is not drawn yet (W short, ?, straight) → a label still exists and prints (Task 3 check: 90 files; template falls back to a placeholder frame).
5. Visitor walks away mid-quiz or on the result → back to the start after 30 s, but never during printing (Task 5 test on the reducer `TICK`).

---

### Task 1: Result model and label keys

**Files:**
- Create: `src/booth/result.ts`
- Test: `tests/boothResult.test.ts`

**Interfaces:**
- Produces:
  - `type CurlKey = 'W' | 'C' | 'S' | 'Q' | 'N'`, `type Level = 1 | 2 | 3`, `type Length = 'L' | 'S'`
  - `interface BoothAnswers { curl: CurlKey | null; thickness: Level | null; density: Level | null; length: Length | null }`
  - `type LabelKey = string` (format above)
  - `labelKey(a: BoothAnswers): LabelKey | null` — null until all four are set
  - `allLabelKeys(): LabelKey[]` — 90 keys, order W, C, S, Q, N × 11..33 × L, S
  - `describe(key: LabelKey): { code: string; triad: [string, string, string]; sentence: string; recipe: { method: string; weight: string; amount: string }; silhouette: string }` — `code` shows `?` for Q and N; `silhouette` is an asset name (`sil_w_long`, …, `sil_q_long`, `sil_n_short`)
  - `labelUrl(key: LabelKey): string` → `/labels/${encodeURIComponent(key)}.png`

- [ ] **Step 1: Write the failing tests**

```ts
test('labelKey needs all four answers', () => {
  assert.equal(labelKey({ curl: 'W', thickness: 1, density: 3, length: null }), null)
  assert.equal(labelKey({ curl: 'W', thickness: 1, density: 3, length: 'L' }), 'W13-L')
})
test('90 distinct keys', () => {
  const keys = allLabelKeys()
  assert.equal(keys.length, 90); assert.equal(new Set(keys).size, 90)
  assert.equal(keys[0], 'W11-L'); assert.equal(keys.at(-1), 'N33-S')
})
test('describe W13-L', () => {
  const d = describe('W13-L')
  assert.equal(d.code, 'W13'); assert.deepEqual(d.triad, ['WAVY', 'FINE', 'DENSE'])
  assert.equal(d.sentence, '가는 모발에 숱이 많은 웨이브'); assert.equal(d.silhouette, 'sil_w_long')
})
test('unknown and straight show ?', () => {
  assert.equal(describe('Q22-S').code, '?22'); assert.equal(describe('N22-L').code, '?22')
  assert.equal(describe('N22-L').sentence, '보통 모발에 숱이 적당한 숨은 컬을 찾는 머리')
  assert.deepEqual(describe('N22-L').triad, ['STRAIGHT', 'MEDIUM', 'MODERATE'])
  assert.deepEqual(describe('Q22-L').triad, ['UNKNOWN', 'MEDIUM', 'MODERATE'])
})
```

- [ ] **Step 2: Run** `node --test tests/boothResult.test.ts` — expected FAIL (module not found).
- [ ] **Step 3: Implement `src/booth/result.ts`.** Recipe lines (short form, from the brief): method by curl — W `스크런치`, C `크림 다음 젤`, S `한 가닥씩 감기`, Q `끝과 뿌리를 따로`, N `가벼운 리브인으로 결 찾기`; weight by thickness — `가벼운 재료` / `크림 + 젤` / `진한 재료`; amount by density — `적게, 한 번에` / `두 구역으로` / `넉넉히 네 구역`.
- [ ] **Step 4: Run** `node --test tests/boothResult.test.ts` — expected PASS.
- [ ] **Step 5: Commit** `git add src/booth/result.ts tests/boothResult.test.ts && git commit -m "Add booth result model and label keys"`

### Task 2: Print settings and bitmap preparation

**Files:**
- Create: `src/booth/print/settings.ts`, `src/booth/print/bitmap.ts`
- Test: `tests/boothBitmap.test.ts`

**Interfaces:**
- Produces:
  - `interface LabelProfile { id: string; width: number; height: number; offset: { x: number; y: number } }` and `const PROFILES: Record<string, LabelProfile>` with `'54x86': { width: 632, height: 1015, offset: { x: -30, y: -20 } }`, `const ACTIVE_PROFILE = '54x86'`
  - `const PRINT = { printTask: 'D110M_V4', density: 3, speed: 0, labelType: 2, totalPages: 1, threshold: 110, direction: 'top' } as const`, `const PRINT_TIMEOUT_MS = 20000`
  - `interface Bitmap { width: number; height: number; data: Uint8ClampedArray }` (RGBA)
  - `threshold(src: Bitmap, level: number): Bitmap` — alpha flattened onto white first, then luminance `< level` → black (0,0,0,255) else white
  - `shiftInner(src: Bitmap, dx: number, dy: number): Bitmap` — same size, white fill, pixel (x, y) moves to (x + dx, y + dy), pixels moved outside are dropped
  - `prepare(src: Bitmap, profile: LabelProfile): Bitmap` = `shiftInner(threshold(src, PRINT.threshold), profile.offset.x, profile.offset.y)` (same order as NiimBlue: post-process, then offset)

- [ ] **Step 1: Write the failing tests**

```ts
test('threshold boundary at 110', () => {
  const out = threshold(px([[109, 109, 109, 255], [110, 110, 110, 255]]), 110)
  assert.deepEqual(rgba(out, 0), [0, 0, 0, 255]); assert.deepEqual(rgba(out, 1), [255, 255, 255, 255])
})
test('transparent pixels become white', () => {
  assert.deepEqual(rgba(threshold(px([[0, 0, 0, 0]]), 110), 0), [255, 255, 255, 255])
})
test('shiftInner -1,-1 drops left column and top row, fills right and bottom with white', () => {
  // 3x2 image, black only at (1,1)
  const out = shiftInner(grid(3, 2, [[1, 1]]), -1, -1)
  assert.equal(out.width, 3); assert.equal(out.height, 2)
  assert.deepEqual(blackCells(out), [[0, 0]])
})
test('prepare uses the 54x86 profile offset', () => {
  const out = prepare(grid(632, 1015, [[30, 20]]), PROFILES['54x86'])
  assert.deepEqual(blackCells(out), [[0, 0]])
})
```

(`px`, `grid`, `rgba`, `blackCells` are small helpers at the top of the test file.)

- [ ] **Step 2: Run** `node --test tests/boothBitmap.test.ts` — expected FAIL.
- [ ] **Step 3: Implement** `settings.ts` and `bitmap.ts` (pure functions, no DOM).
- [ ] **Step 4: Run** `node --test tests/boothBitmap.test.ts` — expected PASS.
- [ ] **Step 5: Commit** `git commit -m "Add booth print settings and NiimBlue-equivalent bitmap prep"`

### Task 3: Label template and the 90-label generator

**Files:**
- Create: `scripts/labels/template.html`, `scripts/labels/make-labels.ts`, `public/labels/*.png` (generated), `public/labels/_sheet.png` (generated)
- Modify: `package.json` (script `"labels": "node scripts/labels/make-labels.ts"`)

**Interfaces:**
- Consumes: `allLabelKeys`, `describe` (Task 1); `threshold`, `PRINT.threshold`, `PROFILES` (Task 2)
- Produces: `public/labels/<key>.png`, 632 × 1015, every pixel pure black or white; the designer's Illustrator master later replaces `template.html` (same slots).

- [ ] **Step 1: Write `template.html`** at exactly 632 × 1015 CSS px (1 px = 1 dot), fonts Styrene A Trial / Pyeojin Gothic, slots filled from `?key=`: wordmark + `No.` row, triad, silhouette (`exhibition/layouts/assets/<silhouette>.png`, filter to black; missing asset → dashed frame "실루엣 준비 중"), code + sentence, recipe line, wave + tagline. Safe area: content only inside x 54–581, y 44–990 (printed band is design x 30–605 after the −30 shift, plus 2 mm).
- [ ] **Step 2: Write `make-labels.ts`**: one Chromium page at viewport 632 × 1015, deviceScaleFactor 1; for each key screenshot → `threshold(…, 110)` → write PNG; then a 10-column contact sheet `_sheet.png`.
- [ ] **Step 3: Run** `npm run labels`, then verify: `ls public/labels/*.png | grep -v _sheet | wc -l` → `90`; a node one-liner reading three files reports `632 1015` and only values 0/255.
- [ ] **Step 4: Look at `_sheet.png`** (Read the image) — every label shows its own code, triad and sentence; no text crosses the safe area.
- [ ] **Step 5: Commit** `git commit -m "Add the label template and generate 90 booth labels"`

### Task 4: Printer module (dry run by default)

**Files:**
- Create: `src/booth/print/printer.ts`
- Modify: `package.json` (dependency `"@mmote/niimbluelib": "0.49.1"`)
- Test: `tests/boothPrinter.test.ts`

**Interfaces:**
- Consumes: `prepare`, `PRINT`, `PRINT_TIMEOUT_MS`, `PROFILES`, `ACTIVE_PROFILE`, `Bitmap` (Task 2); `labelUrl` (Task 1)
- Produces:
  - `interface PrinterDeps { loadBitmap(url: string): Promise<Bitmap>; client: PrintClient; encode(b: Bitmap): unknown; timeoutMs?: number }`
  - `interface PrintClient { isConnected(): boolean; connect(): Promise<void>; print(encoded: unknown, opts: typeof PRINT): Promise<void> }` — the real one wraps niimbluelib: `NiimbotSerialClient`, `navigator.serial.getPorts()` → `connect({ authorizedPort })` else `connect()`; `print` = `stopHeartbeat` → `newPrintTask(PRINT.printTask, { totalPages, density, speed, labelType, pageColor: PageColorType.SingleColor, statusPollIntervalMs: 100, statusTimeoutMs: 8000 })` → `printInit` → `printPage(encoded, 1)` → `waitForPageFinished` → `waitForFinished` → `finally printEnd`, `startHeartbeat`
  - `type PrintResult = { kind: 'printed' } | { kind: 'dry'; bitmap: Bitmap } | { kind: 'error'; reason: 'not-connected' | 'timeout' | 'failed'; message?: string } | { kind: 'busy' }`
  - `createPrinter(deps: PrinterDeps): { printLabel(key: string, enabled: boolean): Promise<PrintResult>; connect(): Promise<void>; isConnected(): boolean }`
  - `createNiimbotClient(): PrintClient` and `canvasEncode(b: Bitmap): unknown` (browser only: `ImageData` on a canvas → `ImageEncoder.encodeCanvas(canvas, PageColorType.SingleColor, 'top')`)

- [ ] **Step 1: Write the failing tests** (fake client records calls; `loadBitmap` returns a 632 × 1015 white bitmap)

```ts
test('disabled: returns dry bitmap and never touches the client', async () => {
  const r = await printer.printLabel('W13-L', false)
  assert.equal(r.kind, 'dry'); assert.deepEqual(fake.calls, [])
})
test('enabled + connected: one print with the screenshot options', async () => {
  const r = await printer.printLabel('W13-L', true)
  assert.equal(r.kind, 'printed')
  assert.deepEqual(fake.calls, [['print', { printTask: 'D110M_V4', density: 3, speed: 0, labelType: 2, totalPages: 1, threshold: 110, direction: 'top' }]])
})
test('printLabel returns not-connected', async () => { /* fake.connected = false */ assert.equal((await p.printLabel('W13-L', true)).reason, 'not-connected') })
test('second call while busy returns busy', async () => { /* first call pending */ assert.equal((await p.printLabel('W13-L', true)).kind, 'busy') })
test('never-finishing print times out', async () => { /* timeoutMs: 50, fake.print never resolves */ assert.equal(r.reason, 'timeout') })
```

- [ ] **Step 2: Run** `node --test tests/boothPrinter.test.ts` — expected FAIL.
- [ ] **Step 3: Implement** `createPrinter` (pure, injected deps; busy flag cleared in `finally`; timeout via `Promise.race`). Then `npm install @mmote/niimbluelib@0.49.1` and implement `createNiimbotClient` / `canvasEncode` in the same file behind a `typeof navigator !== 'undefined'` boundary so the tests never import the library.
- [ ] **Step 4: Run** `node --test tests/boothPrinter.test.ts` and `npx tsc --noEmit` — expected PASS, no type errors.
- [ ] **Step 5: Commit** `git commit -m "Add the booth printer module with a dry-run default"`

### Task 5: Booth page, quiz flow and staff panel

**Files:**
- Create: `booth.html`, `src/booth/main.tsx`, `src/booth/BoothApp.tsx`, `src/booth/flow.ts`, `src/booth/Staff.tsx`
- Modify: `vite.config.ts` (`build.rollupOptions.input = { main: 'index.html', booth: 'booth.html' }`)
- Test: `tests/boothFlow.test.ts`

**Interfaces:**
- Consumes: `BoothAnswers`, `labelKey`, `describe`, `labelUrl` (Task 1); `createPrinter`, `createNiimbotClient`, `canvasEncode`, `PrintResult` (Task 4); question copy from `src/content/quiz.ts` (`QUESTIONS.pattern`, `.thickness`, `.density`)
- Produces:
  - `type Screen = 'idle' | 'curl' | 'thickness' | 'density' | 'length' | 'result' | 'printing' | 'done'`
  - `interface BoothState { screen: Screen; answers: BoothAnswers; lastTouch: number; result?: PrintResult }`
  - `boothReducer(s: BoothState, a: { type: 'START' } | { type: 'ANSWER'; value: string | number } | { type: 'BACK' } | { type: 'PRINT' } | { type: 'PRINTED'; result: PrintResult } | { type: 'TICK'; now: number } | { type: 'RESET' }): BoothState`
  - `IDLE_MS = 30000`

- [ ] **Step 1: Write the failing tests**

```ts
test('four answers lead to result with W13-L', () => {
  let s = run(['START', ['ANSWER', 'W'], ['ANSWER', 1], ['ANSWER', 3], ['ANSWER', 'L']])
  assert.equal(s.screen, 'result'); assert.equal(labelKey(s.answers), 'W13-L')
})
test('straight maps to N', () => { assert.equal(run(['START', ['ANSWER', 'straight']]).answers.curl, 'N') })
test('unknown maps to Q', () => { assert.equal(run(['START', ['ANSWER', 'unknown']]).answers.curl, 'Q') })
test('idle 30 s resets result, not printing', () => {
  assert.equal(boothReducer(at('result', 0), { type: 'TICK', now: 30000 }).screen, 'idle')
  assert.equal(boothReducer(at('printing', 0), { type: 'TICK', now: 60000 }).screen, 'printing')
})
test('PRINTED error keeps the result screen', () => {
  const s = boothReducer(at('printing', 0), { type: 'PRINTED', result: { kind: 'error', reason: 'not-connected' } })
  assert.equal(s.screen, 'result')
})
```

- [ ] **Step 2: Run** `node --test tests/boothFlow.test.ts` — expected FAIL.
- [ ] **Step 3: Implement** `flow.ts`, then the page:
  - `BoothApp` portrait layout (max-width 820 px, centred) using `src/index.css` tokens; screens: idle (big "내 컬 레시피 찾기"), four question screens (pattern options + `{ value: 'straight', label: '생머리예요' }`; length: `L 긴 머리 · 어깨에 닿거나 더 길어요`, `S 짧은 머리 · 어깨 위예요`), result (label PNG, code, sentence, recipe, 출력하기), printing ("결과지가 나오고 있어요"), done ("결과지를 스티커로 꾸며 보세요"); error copy "결과지가 잠시 쉬고 있어요" with the code large.
  - In dry run the done screen shows a small "연습 모드" box with the exact bitmap (canvas 632 × 1015 scaled 50 %).
  - `Staff` opens on a 3 s press on the wordmark: connection state, 프린터 연결 button (`connect()`), 출력 허용 toggle (default off; turning on asks "디자이너가 시험 출력을 허락했나요?"), last bitmap, and the line "Printing by niimbluelib (MIT) · MultiMote".
  - `setInterval` dispatches `TICK` every second.
- [ ] **Step 4: Run** `node --test tests/*.test.ts`, `npx tsc --noEmit`, `npm run build` — expected all pass, `dist/booth.html` exists.
- [ ] **Step 5: Commit** `git commit -m "Add the booth page, quiz flow and staff panel"`

### Task 6: End-to-end dry-run check in Chrome

**Files:**
- Create: `scripts/demo/booth-check.ts`
- Modify: `package.json` (script `"booth:check": "node scripts/demo/booth-check.ts"`)

**Interfaces:**
- Consumes: the running dev server (`npm run dev`) and the booth page from Task 5

- [ ] **Step 1: Write the check**: Playwright Chromium opens `http://localhost:8443/booth.html`, taps through W → 가늘다 → 많다 → 긴 머리, asserts the result shows `W13`, taps 출력하기, asserts the "연습 모드" canvas is 632 × 1015 and its pixel (0, 0) is white and the staff 출력 허용 toggle is off; saves `screens/booth-result.png` and `screens/booth-dry.png`.
- [ ] **Step 2: Run** `npm run dev` in the background, then `npm run booth:check` — expected "booth check passed".
- [ ] **Step 3: Read both screenshots** and confirm the layout reads at tablet portrait size.
- [ ] **Step 4: Commit** `git commit -m "Add a dry-run end-to-end check for the booth page"`
