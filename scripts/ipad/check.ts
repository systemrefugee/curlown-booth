// Headless walk-through of the whole visitor flow (npm run ipad:check).
// Builds the app, serves it with `vite preview`, and drives it in Chromium (fake camera showing the C22-L QR code)
// and, for the Safari-only rendering risks, in WebKit. Screenshots and the summary go to scripts/ipad/out/ (gitignored).
// Exits non-zero when any assertion fails.
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import net from 'node:net'
import { fileURLToPath } from 'node:url'
import QRCode from 'qrcode'
import { chromium, webkit, type Browser, type BrowserContext, type Page } from 'playwright'
import { describe } from '../../src/booth/result.ts'
import { findKey } from '../../src/ipad/camera/findKey.ts'
import { PRODUCTS } from '../../src/ipad/content/products.ts'
import { SEED_OWNED } from '../../src/ipad/content/recipe.ts'
import { STAMP_QUESTIONS } from '../../src/ipad/content/stamps.ts'
import { COMBO_BG, type StampKind } from '../../src/ipad/state.ts'
import { MOODS } from '../../src/ipad/content/today.ts'
import { articleList, galleryColumns, todaysArticle } from '../../src/ipad/content/reading.ts'
import { READING_LOOK } from '../../src/ipad/content/readingLook.ts'
import { BLUR_PX, BLUR_RANGE, HEAD_RANGE, REDUCED_AT } from '../../src/ipad/screens/tabs/articleScroll.ts'
import { RECIPES } from '../../src/content/recipes.ts'
import { STRANDS, type StrandName } from '../../src/ipad/art.generated.ts'
import { STRAND_LOOPS, stepLoops } from '../../src/ipad/ui/loops.ts'
import { DEFAULTS } from '../../src/ipad/settings.ts'
import { GUARD_MS } from '../../src/ipad/tapGuard.ts'
import { CORNER, IDLE_PREVIEW } from '../../src/ipad/ui/layout.ts'
import { CUE_TEXT, READ_DELAY_MS, type Cue } from '../../src/ipad/camera/guide.ts'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = path.join(ROOT, 'scripts/ipad/out')
// A free port is picked at start-up (see startServer), so a leftover server can never answer for the new one.
let BASE = ''
// (8 min: round 13 added the tabs' slides and swipes, the mood circles and the strand's ink, about a minute and a half;
// 9 min: 12/06 added idle's guidance line and the same label shown again, about 45 s; 11 min: round 16 added the stamp
// pages, about a minute, on a run already close to 9 min; 13 min: round 17 added the floating stamp letters in both
// engines, about a minute, and the whole run took 10 min 20 s)
const WATCHDOG_MS = Number(process.env.IPAD_CHECK_WATCHDOG_MS ?? 13 * 60_000)
const SW_READY_MS = 20_000
const FFMPEG = fs.existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg'
const VIEWPORT = { width: 1024, height: 1366 }
const SCAN_KEY = 'C22-L'
/** The walks' date (today follows the device's date from 7 Dec 2026 to 31 Jan 2027; round 9): the 오늘 file's 8th. */
const WALK_DAY = new Date(2026, 11, 8, 10, 0)
const QR_TEXT = `https://curlown.example/r/${SCAN_KEY}`

// ---------- results ----------
interface Result {
  group: string
  name: string
  pass: boolean
  detail?: string
}
const results: Result[] = []
const notes: string[] = []
let group = ''
function ok(name: string, pass: boolean, detail?: string): boolean {
  results.push({ group, name, pass, detail })
  console.log(`${pass ? 'PASS' : 'FAIL'}  [${group}] ${name}${detail ? ` (${detail})` : ''}`)
  return pass
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

// ---------- fake camera videos ----------
// The app treats a stream whose frames are all identical as frozen and restarts it, so every frame carries noise.
async function buildVideos() {
  // The folder name has Korean and a space on purpose: the real repo lives under such a path, and every run then proves
  // that --use-file-for-fake-video-capture copes with it.
  const dir = path.join(OUT, '카메라 테스트')
  fs.mkdirSync(dir, { recursive: true })
  const png = path.join(dir, 'qr.png')
  // The text the printed label's QR code carries (QR_BASE + key in scripts/labels/make-labels.ts). Note it is NOT labelUrl(),
  // which is the label's PNG path and which findKey does not match.
  await QRCode.toFile(png, QR_TEXT, { width: 480, margin: 4 })
  const bg = 'color=c=white:s=1280x720:r=8,noise=alls=24:allf=t+u:all_seed=1'
  const withQr = path.join(dir, 'qr.y4m')
  const noQr = path.join(dir, 'blank.y4m')
  execFileSync(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', bg, '-i', png, '-filter_complex', '[0:v][1:v]overlay=(W-w)/2:(H-h)/2,format=yuv420p', '-t', '2', withQr])
  execFileSync(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', bg, '-vf', 'format=yuv420p', '-t', '2', noQr])
  // The printed label as the iPad's front camera sees it (12/06): the real artwork (public/labels, 300 dpi, QR 9.8 mm and
  // 29 modules), scaled 2x so a module is 8 px (the spike's real reads at zoom 5.4 had 8.6–11.5 px), the QR in the
  // middle of the frame with the label's own text and line around it, a hand-coloured border, defocus blur and noise.
  // Chrome crops a fake camera to the asked 16:9, so the frame is 1280x720.
  const label = path.join(dir, 'label.y4m')
  const QR_AT = { x: 447.7 + 131.7 / 2, y: 711.3 + 131.7 / 2 } // src/booth/print/labelLayout.ts LAYOUT.qr, 1x
  const crop = `crop=1280:720:${Math.round(QR_AT.x * 2 + 700 - 640)}:${Math.round(QR_AT.y * 2 + 700 - 360)}`
  execFileSync(FFMPEG, [
    ...['-y', '-v', 'error', '-loop', '1', '-framerate', '8', '-t', '2', '-i', path.join(ROOT, `public/labels/${SCAN_KEY}.png`)],
    ...['-vf', `scale=iw*2:ih*2,pad=iw+1400:ih+1400:700:700:color=0xbeaa96,${crop},gblur=sigma=3,noise=alls=12:allf=t+u,format=yuv420p`, label],
  ])
  return { withQr, noQr, label }
}

// ---------- server and cleanup ----------
let server: ReturnType<typeof spawn> | null = null
const openBrowsers = new Set<Browser>()

function killServer() {
  if (server?.pid) {
    try {
      process.kill(-server.pid)
    } catch {
      // already gone
    }
  }
  server = null
}
async function closeBrowsers() {
  await Promise.all([...openBrowsers].map((b) => b.close().catch(() => {})))
  openBrowsers.clear()
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = net.createServer()
    s.once('error', reject)
    s.listen(0, 'localhost', () => {
      const { port } = s.address() as net.AddressInfo
      s.close(() => resolve(port))
    })
  })
}

async function startServer() {
  try {
    execFileSync('npm', ['run', 'ipad:build'], { cwd: ROOT, stdio: 'pipe', encoding: 'utf8' })
  } catch (e) {
    const err = e as { stdout?: string; stderr?: string }
    console.error(`${err.stdout ?? ''}\n${err.stderr ?? ''}`)
    throw new Error('ipad:build failed')
  }
  const port = await freePort()
  BASE = `http://localhost:${port}/curlown/`
  const child = spawn('npx', ['vite', 'preview', '--config', 'vite.ipad.config.ts', '--port', String(port), '--strictPort', '--host', 'localhost'], {
    cwd: ROOT,
    stdio: 'ignore',
    detached: true,
  })
  server = child // kept before polling, so every exit path can kill it
  let exited: number | null | undefined
  child.once('exit', (code) => (exited = code ?? -1))
  for (let i = 0; i < 80; i++) {
    if (exited !== undefined) throw new Error(`vite preview exited early (code ${exited})`)
    try {
      const r = await fetch(BASE)
      if (r.ok && exited === undefined) return
    } catch {
      // not up yet
    }
    await sleep(250)
  }
  throw new Error('vite preview did not start')
}

// ---------- per-page helpers ----------
const baseline = new WeakMap<Page, { history: number; url: string }>()
const pageErrors: string[] = []

async function open(page: Page, tag: string) {
  page.on('pageerror', (e) => pageErrors.push(`${tag}: ${e}`))
  await page.goto(BASE)
  await page.waitForLoadState('load')
  await baseline.set(page, await page.evaluate(() => ({ history: history.length, url: location.href })))
}

/**
 * Runs in the page, in the staff panel and on idle (where the preview shows): it must not cover anything anyone reads or
 * taps. Returns every visible button, text run or picture outside the camera layer whose box meets the preview's box.
 * Visible means: inside the viewport and inside every ancestor that clips its overflow (a scroll area),
 * not hidden, and on top at some point of the overlap. The camera layer is pointer-events: none, so elementFromPoint
 * sees what lies under it; a sheet or a full-screen page on top hides what is behind it. Pictures that fill the whole
 * screen (the idle patterns) are backgrounds, not content, and are skipped.
 */
function cameraOverlaps(): string[] {
  type Box = { left: number; top: number; right: number; bottom: number }
  const cam = document.querySelector('[data-testid="screen-camera"]')
  if (!cam) return ['no camera layer']
  const camBoxes = Array.from(cam.children)
    .map((c) => c.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0)
  // no box would make every check below pass trivially (previewShown() says why)
  if (!camBoxes.length) return ['the camera layer has no box']
  const meet = (a: Box, b: Box): Box | null => {
    const l = Math.max(a.left, b.left)
    const t = Math.max(a.top, b.top)
    const r = Math.min(a.right, b.right)
    const btm = Math.min(a.bottom, b.bottom)
    return r - l > 0.5 && btm - t > 0.5 ? { left: l, top: t, right: r, bottom: btm } : null
  }
  const clipped = (el: Element, box: Box): Box | null => {
    let r = meet(box, { left: 0, top: 0, right: innerWidth, bottom: innerHeight })
    for (let a = el.parentElement; a && r; a = a.parentElement) {
      const s = getComputedStyle(a)
      if (s.overflowX !== 'visible' || s.overflowY !== 'visible') r = meet(r, a.getBoundingClientRect())
    }
    return r
  }
  const shown = (el: Element) => {
    for (let a: Element | null = el; a; a = a.parentElement) {
      const s = getComputedStyle(a)
      if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false
    }
    return true
  }
  // elementFromPoint skips pointer-events: none (pattern pictures): test their nearest hittable ancestor.
  const hitTarget = (el: Element) => {
    let a: Element | null = el
    while (a && getComputedStyle(a).pointerEvents === 'none') a = a.parentElement
    return a
  }
  const onTop = (el: Element, r: Box) => {
    const target = hitTarget(el)
    if (!target) return false
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 5; j++) {
        const hit = document.elementFromPoint(r.left + ((r.right - r.left) * (i + 0.5)) / 5, r.top + ((r.bottom - r.top) * (j + 0.5)) / 5)
        if (hit && (hit === target || target.contains(hit))) return true
      }
    return false
  }
  const found: string[] = []
  const check = (el: Element, rects: Box[], what: string) => {
    if (cam.contains(el) || !shown(el)) return
    for (const rect of rects)
      for (const c of camBoxes) {
        const r0 = meet(rect, c)
        const r = r0 && clipped(el, r0)
        if (r && onTop(el, r)) {
          found.push(`${what} at ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.right - r.left)}x${Math.round(r.bottom - r.top)}`)
          return
        }
      }
  }
  for (const b of Array.from(document.querySelectorAll('button'))) check(b, [b.getBoundingClientRect()], `button "${(b.textContent ?? '').trim().slice(0, 20)}"`)
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const text = (n.textContent ?? '').trim()
    const parent = n.parentElement
    if (!text || !parent || parent.closest('script, style')) continue
    const range = document.createRange()
    range.selectNodeContents(n)
    check(parent, Array.from(range.getClientRects()), `text "${text.slice(0, 20)}"`)
  }
  for (const g of Array.from(document.querySelectorAll('img, svg, canvas, video'))) {
    if (g instanceof SVGElement && g.ownerSVGElement) continue // only outermost svgs
    const r = g.getBoundingClientRect()
    if (r.left <= 0 && r.top <= 0 && r.right >= innerWidth && r.bottom >= innerHeight) continue // a whole-screen background
    check(g, [r], `${g.tagName.toLowerCase()}${g.getAttribute('data-testid') ? ` ${g.getAttribute('data-testid')}` : ''}`)
  }
  return found
}

/**
 * Runs in the page. The camera is never covered (12/06: on the real iPad the label read with the video shown in the
 * staff panel and did nothing with it under the opaque screens): on every screen the video is on top at each of 5x5
 * points of its box (elementsFromPoint, top first). After idle visitors never see it (owner, 12/05 evening and 12/06):
 * it is painted at 1 % (its opacity times every ancestor's: above 0, at most 0.02). On idle it is the visitors' live
 * preview, and in the staff panel staff's: full opacity. The layer is pointer-events: none, so for the test it is made
 * hittable for a moment.
 */
function cameraCovered(): { mode: string; staff: boolean; ok: boolean; detail: string } {
  const cam = document.querySelector<HTMLElement>('[data-testid="screen-camera"]')
  const v = cam?.querySelector('video')
  const staff = !!document.querySelector('[data-testid="screen-staff"]')
  const mode = cam?.getAttribute('data-mode') ?? '?'
  if (!cam || !v) return { mode, staff, ok: false, detail: 'no camera video' }
  const name = (e: Element | null) => (e ? `${e.tagName.toLowerCase()}${e.getAttribute('data-testid') ? ` ${e.getAttribute('data-testid')}` : ''}` : 'nothing')
  let opacity = 1
  for (let a: Element | null = v; a; a = a.parentElement) opacity *= Number(getComputedStyle(a).opacity)
  const r = v.getBoundingClientRect()
  const layer = [cam, ...Array.from(cam.querySelectorAll<HTMLElement>('*'))]
  const saved = layer.map((e) => e.style.pointerEvents)
  layer.forEach((e) => (e.style.pointerEvents = 'auto'))
  const bad: string[] = []
  let n = 0
  try {
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 5; j++) {
        const x = r.left + (r.width * (i + 0.5)) / 5
        const y = r.top + (r.height * (j + 0.5)) / 5
        if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue
        n++
        // everything at this point, top first, down to the video
        const stack = document.elementsFromPoint(x, y)
        const below = stack.findIndex((e) => cam.contains(e))
        const at = `${Math.round(x)},${Math.round(y)}`
        if (below !== 0) bad.push(`${at}: ${name(stack[0] ?? null)} is over the ${staff ? 'staff preview' : 'camera'}`)
      }
  } finally {
    layer.forEach((e, k) => (e.style.pointerEvents = saved[k]))
  }
  if (!n) bad.push('no point of the video is in the viewport')
  if (mode !== (staff ? 'staff' : document.querySelector('[data-testid="screen-idle"]') ? 'idle' : 'corner')) bad.push(`mode ${mode}`)
  if (mode === 'corner' ? !(opacity > 0 && opacity <= 0.02) : opacity < 0.99) bad.push(`opacity ${opacity}`)
  return { mode, staff, ok: bad.length === 0, detail: bad.length ? bad.slice(0, 3).join(' | ') : `${n} points on top, opacity ${opacity}` }
}

/**
 * Runs in the page. The camera's video must keep a real size and must not be hidden by CSS on any screen (a hidden or
 * 0-size video can stop delivering frames); after idle visitors don't see it because it is painted at 1 %
 * (cameraCovered). Outside idle and the staff panel it is in the corner, at its full CORNER size; on idle it is the
 * preview: IDLE_PREVIEW high, the video's own shape, centred, IDLE_PREVIEW.bottom over the screen's bottom edge (right
 * above the camera), drawn as a mirror (settings.previewMirror, on by default).
 */
function previewShown(a: { corner: { w: number; h: number }; idle: { h: number; bottom: number } }): { ok: boolean; detail: string } {
  const corner = a.corner
  const v = document.querySelector('[data-testid="screen-camera"] video')
  if (!(v instanceof HTMLVideoElement)) return { ok: false, detail: 'no camera video' }
  for (let a: Element | null = v; a; a = a.parentElement) {
    const s = getComputedStyle(a)
    if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0)
      return { ok: false, detail: `hidden by ${a.tagName.toLowerCase()}${a.getAttribute('data-testid') ? ` ${a.getAttribute('data-testid')}` : ''}` }
  }
  const r = v.getBoundingClientRect()
  const inView = r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight
  const mode = document.querySelector('[data-testid="screen-staff"]') ? 'staff' : document.querySelector('[data-testid="screen-idle"]') ? 'idle' : 'corner'
  let size = mode !== 'corner' || (Math.round(r.width) === corner.w && Math.round(r.height) === corner.h)
  let mirror = ''
  if (mode === 'idle') {
    const shape = v.videoWidth > 0 ? v.videoWidth / v.videoHeight : 720 / 1280
    size =
      Math.round(r.height) === a.idle.h &&
      Math.abs(r.width - a.idle.h * shape) <= 1 &&
      Math.abs(r.left + r.width / 2 - innerWidth / 2) <= 1 &&
      Math.abs(innerHeight - r.bottom - a.idle.bottom) <= 1
    mirror = getComputedStyle(v).transform
    if (mirror !== 'matrix(-1, 0, 0, 1, 0, 0)') size = false
  }
  return { ok: r.width > 0 && r.height > 0 && inView && size, detail: `${mode}: ${Math.round(r.width)}x${Math.round(r.height)} at ${Math.round(r.left)},${Math.round(r.top)}${mirror ? ` ${mirror}` : ''}` }
}

/** Screenshot plus the invariants (no text fields, history untouched, URL unchanged, the camera covers nothing). */
async function snap(page: Page, dir: string, name: string) {
  await page.evaluate(() => document.fonts.ready)
  // back on idle, a settled frame: the visit's last screen has faded out and the camera preview has faded in (450 ms)
  await page
    .waitForFunction(
      () => {
        const cam = document.querySelector('[data-testid="screen-camera"]')
        return !document.querySelector('[data-testid="leaving"]') && (!cam || cam.getAttribute('data-mode') !== 'idle' || getComputedStyle(cam).opacity === '1')
      },
      null,
      { timeout: 3000, polling: 50 },
    )
    .catch(() => {})
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, `${name}.png`)
  await page.screenshot({ path: file })
  const now = await page.evaluate(() => ({
    fields: document.querySelectorAll('input, textarea, select, [contenteditable]').length,
    history: history.length,
    url: location.href,
  }))
  const b = baseline.get(page)!
  ok(`${name}: no input/textarea/select/contenteditable`, now.fields === 0, `${now.fields} found`)
  ok(`${name}: history.length unchanged`, now.history === b.history, `${b.history} -> ${now.history}`)
  ok(`${name}: URL unchanged`, now.url === b.url, now.url)
  const preview = await page.evaluate(previewShown, { corner: { w: CORNER.w, h: CORNER.h }, idle: { h: IDLE_PREVIEW.h, bottom: IDLE_PREVIEW.bottom } })
  ok(`${name}: the camera's video keeps a real size and is not hidden by CSS`, preview.ok, preview.detail)
  const cover = await page.evaluate(cameraCovered)
  if (cover.mode === 'staff' || cover.mode === 'idle') {
    const who = cover.mode === 'staff' ? 'the staff panel shows the camera preview' : 'idle shows visitors the live camera preview, at the bottom centre'
    ok(`${name}: ${who}, on top`, cover.ok, cover.detail)
    const covered = await page.evaluate(cameraOverlaps)
    ok(`${name}: the ${cover.mode} preview covers no button, text or picture`, covered.length === 0, covered.slice(0, 4).join(' | '))
  } else ok(`${name}: after idle visitors do not see the camera, which is never covered (on top of every screen at 1 %)`, cover.ok, cover.detail)
  const bouncy = await page.evaluate(() =>
    Array.from(document.querySelectorAll('*'))
      .filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && getComputedStyle(e).overscrollBehaviorY !== 'none')
      .map((e) => e.getAttribute('data-testid') ?? e.tagName.toLowerCase()),
  )
  ok(`${name}: every scroll area has overscroll-behavior none`, bouncy.length === 0, bouncy.join(', '))
  return file
}

/** Pinch zoom is off (F4): touch-action and overscroll on html and body, and Safari's gesture events are cancelled. */
async function zoomGuards(page: Page) {
  const r = await page.evaluate(() => {
    const fire = (type: string) => {
      const e = new Event(type, { cancelable: true })
      document.dispatchEvent(e)
      return e.defaultPrevented
    }
    const st = [document.documentElement, document.body].map((e) => getComputedStyle(e))
    return { touch: st.map((s) => s.touchAction), over: st.map((s) => s.overscrollBehaviorY), gesture: fire('gesturestart') && fire('gesturechange') }
  })
  ok('pinch zoom is off: touch-action pan-x pan-y on html and body', r.touch.every((t) => t === 'pan-x pan-y'), r.touch.join(' / '))
  ok('no rubber-band scrolling on html and body', r.over.every((o) => o === 'none'), r.over.join(' / '))
  ok("Safari's gesturestart and gesturechange are cancelled", r.gesture)
}

const tid = (page: Page, id: string) => page.getByTestId(id)
async function see(page: Page, id: string, timeout = 8000) {
  await tid(page, id).first().waitFor({ state: 'visible', timeout })
}
/** The app drops taps for GUARD_MS after the view changes (the ghost-tap guard), so every scripted tap waits that out. */
const settle = () => sleep(GUARD_MS + 60)
async function tap(page: Page, id: string) {
  await settle()
  await tid(page, id).first().click()
}
const visible = (page: Page, id: string) => tid(page, id).first().isVisible()
/** What an outlined string says (Styrene outlines are svg paths: the text is their aria-label). */
const said = async (page: Page, id: string) => {
  const el = tid(page, id).first()
  return (await el.count()) ? ((await el.getAttribute('aria-label')) ?? '').trim() : '' // no element (an empty stamp): nothing said
}
const textOf = async (page: Page, id: string) => ((await tid(page, id).first().textContent()) ?? '').replace(/\s+/g, '')

// ---------- round 5 (owner, 12/05): stamp colours, the light lemon 내 컬, the popups' look, 처음으로 alone ----------
const BURGUNDY = 'rgb(79, 12, 40)'
const LEMON_PAGE = 'rgb(255, 254, 245)'
/** The stamp combos (ui/CircleButton.tsx, STAMP_COMBOS) as computed colours: fill and text. 4 is round 6's pink pair. */
const COMBO_RGB = [
  ['rgb(197, 210, 248)', BURGUNDY],
  ['rgb(227, 213, 249)', BURGUNDY],
  ['rgb(214, 140, 179)', 'rgb(255, 254, 227)'],
  [BURGUNDY, 'rgb(227, 213, 249)'],
  ['rgb(214, 140, 179)', BURGUNDY],
]
const styleOf = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((e) => {
    const s = getComputedStyle(e)
    return { bg: s.backgroundColor, color: s.color }
  })

/**
 * The label's chosen stamps: the name above the circle, the circle a plain fill (no outline) in one of the five combos
 * (since round 17 the colour its letter floated in, so two may share a background). Returns the combos in BALANCE,
 * POROSITY, HEALTH order.
 */
async function stampLook(page: Page): Promise<string[]> {
  const looks = await page.evaluate(() =>
    ['BALANCE', 'POROSITY', 'HEALTH'].map((t) => {
      const b = document.querySelector(`[data-testid="stamp-${t}"]`)!
      const [name, disc] = Array.from(b.children) as HTMLElement[]
      const s = getComputedStyle(disc)
      return {
        combo: b.getAttribute('data-combo') ?? '',
        above: name.getBoundingClientRect().bottom <= disc.getBoundingClientRect().top,
        outline: disc.querySelectorAll('circle[stroke]').length,
        bg: s.backgroundColor,
        color: s.color,
      }
    }),
  )
  const combos = looks.map((l) => l.combo)
  ok(
    'label: each chosen stamp is a plain circle in one of the five combos',
    looks.every((l) => /^[0-4]$/.test(l.combo) && l.outline === 0 && l.bg === COMBO_RGB[+l.combo][0] && l.color === COMBO_RGB[+l.combo][1]),
    JSON.stringify(looks),
  )
  ok("label: every stamp's name sits above its circle", looks.every((l) => l.above))
  return combos
}

// ---------- round 6 (owner, 12/05) ----------
/** The section gap (ipad.css --spacing-section) and a Safari tab's height on the 12.9″ iPad (toolbars and tab bar). */
const SECTION = 78
const SAFARI_TAB_H = 1256
const LIGHT_PERIWINKLE = 'rgb(225, 234, 255)'
const LIGHT_LAVENDER = 'rgb(242, 235, 255)'
const CARE_RGB: Record<string, string> = { wash: 'rgb(214, 140, 179)', refresh: 'rgb(197, 210, 248)', deep: 'rgb(227, 213, 249)' }

/** The label's [건너뛰기] / [다 골랐어요] sits at least a section under the stamp circles, never touching them. */
async function labelGap(page: Page, where: string) {
  const g = await page.evaluate(() => {
    const discs = ['BALANCE', 'POROSITY', 'HEALTH'].map((t) => (document.querySelector(`[data-testid="stamp-${t}"]`)!.children[1] as HTMLElement).getBoundingClientRect())
    const b = document.querySelector('[data-testid="label-done"]')!.getBoundingClientRect()
    const section = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--spacing-section'))
    return { gap: Math.round(b.top - Math.max(...discs.map((d) => d.bottom))), section, top: Math.round(discs[0].top), bottom: Math.round(b.bottom), nav: innerHeight - 176 }
  })
  ok(
    `label (${where}): the button is at least a section under the stamp circles and above the bottom bar`,
    g.section === SECTION && g.gap >= SECTION && g.bottom <= g.nav,
    JSON.stringify(g),
  )
}

/** The popup over the screen: a translucent backdrop, [네] and [아니요] as two equal squircle rectangles side by side. */
async function popupLook(page: Page, id: string, yes: string, no: string) {
  const look = await page.evaluate(
    ([id, yes, no]) => {
      const box = (t: string) => document.querySelector(`[data-testid="${t}"]`)!.getBoundingClientRect()
      const a = box(yes)
      const b = box(no)
      const yesEl = document.querySelector(`[data-testid="${yes}"]`)!
      return {
        backdrop: getComputedStyle(document.querySelector(`[data-testid="${id}"]`)!).backgroundColor,
        yes: [Math.round(a.width), Math.round(a.height)],
        no: [Math.round(b.width), Math.round(b.height)],
        sideBySide: Math.abs(a.top - b.top) < 1 && a.right <= b.left,
        round: getComputedStyle(yesEl).borderRadius,
        clip: (yesEl as HTMLElement).style.clipPath.startsWith('path('),
      }
    },
    [id, yes, no],
  )
  // rgba(r, g, b, a) or color(srgb r g b / a) / oklab(l a b / a), as browsers print a colour with alpha
  const alpha = /\/\s*([\d.]+)\s*\)$/.exec(look.backdrop) ?? /^rgba\((?:[^,]+,){3}\s*([\d.]+)\s*\)$/.exec(look.backdrop)
  ok(
    `${id}: a translucent backdrop, [네] [아니요] two equal squircles side by side, at least 88 px tall`,
    !!alpha && Number(alpha[1]) > 0 && Number(alpha[1]) < 1 && look.sideBySide && look.clip && look.round === '0px' && look.yes[1] >= 88 && look.yes[0] > look.yes[1] * 2 && Math.abs(look.yes[0] - look.no[0]) <= 2 && look.yes[1] === look.no[1],
    JSON.stringify(look),
  )
}

/** [처음으로] asks first (owner, 12/05 round 4): tap it, answer [네], and wait for the popup to go. */
async function goHome(page: Page) {
  await tap(page, 'home')
  await see(page, 'home-prompt', 5000)
  await tap(page, 'home-yes')
  await tid(page, 'home-prompt').waitFor({ state: 'detached', timeout: 5000 })
}

/** 처음으로's popup on the label or a tab: it asks, and [아니요] leaves the visitor where they were (same tab, same stamps). */
async function homeAsks(page: Page, dir: string, where: 'label' | 'tab', shot: string) {
  const screen = where === 'label' ? 'screen-label' : 'screen-tabs'
  const place = async () => {
    const sel = page.locator('[data-testid="bottom-nav"] [aria-current="page"]')
    const tab = (await sel.count()) ? await sel.first().getAttribute('data-testid') : null
    const stamps = await Promise.all(Object.values(STAMP_QUESTIONS).map((q) => said(page, `stamp-letter-${q.title}`)))
    return JSON.stringify({ tab, stamps, code: await said(page, 'label-code'), detail: await visible(page, 'back') })
  }
  const before = await place()
  await tap(page, 'home')
  await see(page, 'home-prompt', 5000)
  ok(`처음으로 on the ${where} asks "처음으로 돌아갈까요?" with [네] [아니요]`, (await textOf(page, 'home-prompt')).includes('처음으로돌아갈까요?네아니요'), await textOf(page, 'home-prompt'))
  await popupLook(page, 'home-prompt', 'home-yes', 'home-no')
  await snap(page, dir, shot)
  await tap(page, 'home-no')
  await tid(page, 'home-prompt').waitFor({ state: 'detached', timeout: 5000 })
  const after = await place()
  ok(`[아니요] on the ${where} closes the popup and stays where it was`, (await visible(page, screen)) && after === before, `${before} -> ${after}`)
}

/**
 * A stamp on the label (round 17): tap its slot, the letters float up, tap the letter; it flies in and the layer goes.
 * Returns the combo the letter floated in.
 */
async function floatPick(page: Page, kind: StampKind, letter: string) {
  await tap(page, `stamp-${STAMP_QUESTIONS[kind].title}`)
  await see(page, 'stamp-float')
  const combo = (await tid(page, `float-${letter}`).getAttribute('data-combo')) ?? ''
  await tap(page, `float-${letter}`)
  await tid(page, 'stamp-float').waitFor({ state: 'detached', timeout: 5000 })
  return combo
}

/** The label's slots as they stand: each stamp's letter and combo. */
const slotsNow = (page: Page) =>
  page.evaluate(() =>
    ['BALANCE', 'POROSITY', 'HEALTH'].map((t) => {
      const b = document.querySelector(`[data-testid="stamp-${t}"]`)!
      return `${b.querySelector(`[data-testid="stamp-letter-${t}"]`)?.getAttribute('aria-label') ?? ''}:${b.getAttribute('data-combo') ?? ''}`
    }),
  )

/** A tap on the label away from the letters and the slots (the strand's left end): it closes the letters. */
async function tapAway(page: Page) {
  await settle()
  await page.mouse.click(100, 300)
  await tid(page, 'stamp-float').waitFor({ state: 'detached', timeout: 5000 })
}

/** The staff gesture: hold the wordmark for 3 s. */
async function holdWordmark(page: Page) {
  const box = (await tid(page, 'wordmark').first().boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await sleep(3300)
  await page.mouse.up()
}

// ---------- the visit, from the label to the goodbye ----------
const STAMP_PICKS = [
  { kind: 'BAL', letter: 'P' },
  { kind: 'POR', letter: 'H' },
  { kind: 'HP', letter: 'O' },
] as const

interface WalkOpts {
  dir: string
  key: string
  /** Visit every tab's detail and the steps pager (the Chromium walk); WebKit only needs the screens to compare. */
  full: boolean
  tag: string
  /** Walk 가지고 있어요: uncheck an example product, check another, and follow both into the recipes. */
  owned?: boolean
  /** The tabs' slides and swipes and the mood circles' 띠용 (round 13; once is enough: tabMotion). */
  motion?: boolean
}

/** Starts on screen-label. Chooses stamps P / H / O, reads the recipe and the steps, visits the tabs, ends on idle. */
/** The steps sheet's close: the stamp picker's ×, top right, and no [닫기] button any more (owner, 12/05 round 7). */
async function stepsX(page: Page) {
  const r = await page.evaluate(() => {
    const x = document.querySelector('[data-testid="steps-x"]') as HTMLElement | null
    if (!x) return null
    const b = x.getBoundingClientRect()
    const s = getComputedStyle(x)
    return {
      w: Math.round(b.width),
      h: Math.round(b.height),
      right: Math.round(innerWidth - b.right),
      top: Math.round(b.top),
      label: x.getAttribute('aria-label'),
      text: x.textContent?.trim(),
      font: s.fontFamily,
      weight: s.fontWeight,
      color: s.color,
      oldClose: !!document.querySelector('[data-testid="steps-close"]'),
    }
  })
  const pass =
    !!r && r.w >= 88 && r.h >= 88 && r.label === '닫기' && r.text === '×' && /^"?Pyeojin/.test(r.font) && r.weight === '700' && r.color === BURGUNDY && r.top < 120 && r.right < 40 && !r.oldClose
  return { ok: pass, detail: JSON.stringify(r) }
}

/**
 * The progress strand inside `root` bled off both edges (owner, 12/06 round 10): the drawing reaches past both sides
 * of the 1024 px screen, the tail's flick starts off the left edge and the hook lies wholly off the right one; the
 * straight run's bottom is on the 첫레시피 file's line (207 px).
 */
async function strandBleeds(page: Page, root: string) {
  const r = await page.evaluate((root) => {
    const svg = document.querySelector(`${root} [data-testid="curl-strand"]`)
    if (!svg) return null
    const box = (e: Element | null) => {
      if (!e) return null
      const b = e.getBoundingClientRect()
      return { l: Math.round(b.left), r: Math.round(b.right), b: Math.round(b.bottom) }
    }
    const g = svg.querySelector('g')!
    return { svg: box(svg), tail: box(g.firstElementChild), hook: box(g.lastElementChild), run: box(g.querySelector('rect')), vw: innerWidth }
  }, root)
  const pass =
    !!r && r.svg!.l < 0 && r.svg!.r > r.vw && r.tail!.l < 0 && r.hook!.l >= r.vw && (r.run === null || Math.abs(r.run.b - 207) <= 1)
  return { ok: pass, detail: JSON.stringify(r) }
}

/**
 * Where the pager's strand comes to rest (owner, 12/06 round 11): waits for it to stop, then reads how many loops'
 * worth it draws, whether a loop is still being drawn (data-pen: the loop its pen is on), and where the straight run starts (the
 * drawn length's end) in the drawing's units.
 */
async function strandRest(page: Page) {
  const read = () =>
    page.evaluate(() => {
      const svg = document.querySelector('[data-testid="screen-steps"] [data-testid="curl-strand"]')!
      const rect = svg.querySelector('g > rect')
      return {
        strand: svg.getAttribute('data-strand') as StrandName,
        loops: Number(svg.getAttribute('data-loops')),
        pen: svg.hasAttribute('data-pen'),
        front: rect ? Number(rect.getAttribute('x')) : null,
        count: document.querySelector('[data-testid="steps-count"]')?.getAttribute('aria-label') ?? '',
      }
    })
  await sleep(700)
  let last = await read()
  for (let k = 0; k < 30; k++) {
    await sleep(100)
    const now = await read()
    if (now.loops === last.loops && now.front === last.front && !now.pen) return now
    last = now
  }
  return last
}

/** The rests are whole loops: each the end of a loop (the run starts at its end, no pen), the visible loops shared out. */
function wholeLoops(rests: Awaited<ReturnType<typeof strandRest>>[], n: number) {
  const name = rests[0]?.strand
  const s = STRANDS[name]
  const visible = STRAND_LOOPS[name]?.visible ?? 0
  const bad = rests.filter((r, i) => {
    const k = stepLoops(i, n, visible)
    return r.pen || Math.abs(r.loops - k) > 1e-3 || r.front === null || Math.abs(r.front - s.loops[k - 1].x1) > 0.01
  })
  return { ok: !!s && rests.length === n && bad.length === 0, detail: `${name} ${visible} visible: ${rests.map((r) => r.loops).join(' ')} ${JSON.stringify(bad)}` }
}

/** The pager's step: its count (1/5), title, [다음]'s label, and the type's look. */
async function stepsLook(page: Page) {
  return page.evaluate(() => {
    const q = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
    const box = (e: Element | null) => {
      if (!e) return null
      const b = e.getBoundingClientRect()
      return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height) }
    }
    const root = getComputedStyle(document.documentElement)
    const ko = q('steps-ko')
    const line = q('steps-lines')?.firstElementChild as HTMLElement | null
    const count = q('steps-count')
    return {
      count: count?.getAttribute('aria-label') ?? '',
      title: q('steps-title')?.getAttribute('aria-label') ?? q('steps-title')?.textContent ?? '',
      titleTag: q('steps-title')?.tagName.toLowerCase() ?? '',
      titleSize: q('steps-title') ? getComputedStyle(q('steps-title')!).fontSize : '',
      headline: root.getPropertyValue('--text-headline').trim(),
      sub: root.getPropertyValue('--text-sub').trim(),
      caption: root.getPropertyValue('--text-caption').trim(),
      ko: ko?.textContent ?? '',
      koSize: ko ? getComputedStyle(ko).fontSize : '',
      koGap: ko && q('steps-title') ? Math.round(ko.getBoundingClientRect().top - q('steps-title')!.getBoundingClientRect().bottom) : null,
      lineHeight: line ? Number.parseFloat(getComputedStyle(line).lineHeight) / Number.parseFloat(getComputedStyle(line).fontSize) : null,
      linesGap: line && ko ? Math.round(line.getBoundingClientRect().top - ko.getBoundingClientRect().bottom) : null,
      minutes: q('steps-minutes')?.getAttribute('aria-label') ?? '',
      countSize: count ? getComputedStyle(count).fontSize : '',
      countBox: box(count),
      prev: box(q('steps-prev')),
      next: { ...box(q('steps-next')), text: (q('steps-next')?.textContent ?? '').trim() },
    }
  })
}

/** A sideways swipe on the pager's empty space: `dir` -1 moves the finger left (next), 1 right (previous). */
async function swipeX(page: Page, dir: -1 | 1) {
  await settle()
  const x = 512
  const y = 1100
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let k = 1; k <= 10; k++) {
    await page.mouse.move(x + dir * 12 * k, y)
    await sleep(16)
  }
  await page.mouse.up()
  await sleep(400)
}

/** A tap on the pager at `share` of the screen's width, low on the page where it is empty. */
async function tapPager(page: Page, share: number) {
  await settle()
  await page.mouse.click(Math.round(1024 * share), 1100)
  await sleep(300)
}

/**
 * Drags the steps sheet down by `share` of its height, starting on `from`, slowly (no flick), and lets go. Returns how
 * far the sheet followed the finger mid-drag, whether it is still open, and its transform after.
 */
async function swipeSteps(page: Page, from: string, share: number) {
  await settle()
  const sheet = tid(page, 'screen-steps')
  const h = (await sheet.boundingBox())!.height
  const b = (await tid(page, from).first().boundingBox())!
  const x = b.x + b.width / 2
  const y = b.y + b.height / 2
  const dist = h * share
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let k = 1; k <= 20; k++) {
    await page.mouse.move(x, y + (dist * k) / 20)
    await sleep(20)
  }
  await sleep(150) // held still before letting go: not a flick
  const mid = await sheet.evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).m42)
  await page.mouse.up()
  await sleep(800)
  const open = (await sheet.count()) > 0
  const after = open ? await sheet.evaluate((e) => (e as HTMLElement).style.transform) : 'gone'
  return { h: Math.round(h), dist: Math.round(dist), mid: Math.round(mid), open, after }
}

// ---------- round 13 (owner, 12/06): the tabs slide and swipe, the mood circles' 띠용, no goodbye, the strand's ink ----------

type PageAt = { tab: string; live: boolean; x: number }
/** The tab pages there are now: tab, in use or not, left edge (px), and its own background. */
const tabPages = (page: Page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll('[data-testid="tab-page"]')).map((p) => ({
      tab: (p as HTMLElement).dataset.tab!,
      live: (p as HTMLElement).dataset.live === 'true',
      x: Math.round(p.getBoundingClientRect().left),
      bg: getComputedStyle(p).backgroundColor,
    })),
  )
const navOn = (page: Page) => page.evaluate(() => document.querySelector('[data-testid="bottom-nav"] [aria-current="page"]')?.getAttribute('data-testid') ?? '')
/** At rest on `tab`: its page alone, in place, and the nav on it. */
async function restsOn(page: Page, tab: string) {
  const p = await tabPages(page)
  const nav = await navOn(page)
  return { ok: p.length === 1 && p[0].tab === tab && p[0].live && p[0].x === 0 && nav === `tab-${tab}`, detail: `${nav} ${JSON.stringify(p)}` }
}

/** The tab pages every frame (in the page) from just before `act` until `ms` after. */
async function filmPages(page: Page, act: () => Promise<unknown>, ms = 700) {
  await page.evaluate((ms) => {
    const w = window as unknown as { __film: { t: number; p: PageAt[] }[] }
    w.__film = []
    const t0 = performance.now()
    const tick = () => {
      const t = performance.now() - t0
      w.__film.push({
        t: Math.round(t),
        p: Array.from(document.querySelectorAll('[data-testid="tab-page"]')).map((e) => ({
          tab: (e as HTMLElement).dataset.tab!,
          live: (e as HTMLElement).dataset.live === 'true',
          x: Math.round(e.getBoundingClientRect().left),
        })),
      })
      if (t < ms) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }, ms)
  await act()
  await sleep(ms + 150)
  return page.evaluate(() => (window as unknown as { __film: { t: number; p: PageAt[] }[] }).__film)
}

/**
 * A tap's slide from `from` to `to`, frame by frame: the two pages side by side (abutting), the new one coming in from
 * the side its tab is on (`dir` 1: from the right), only ever towards its place, several frames on the way, done in
 * about 380 ms, then the new page alone in place.
 */
function slideSeen(film: { t: number; p: PageAt[] }[], from: string, to: string, dir: 1 | -1) {
  const two = film.filter((f) => f.p.length === 2)
  const pairs = two.map((f) => ({ t: f.t, a: f.p.find((p) => p.tab === from), b: f.p.find((p) => p.tab === to) }))
  const side = pairs.every(({ a, b }) => a && b && !a.live && b.live && Math.abs(b.x - a.x - dir * 1024) <= 2 && Math.sign(b.x) !== -dir)
  const between = pairs.filter(({ b }) => b && Math.abs(b.x) > 4 && Math.abs(b.x) < 1020).length
  const xs = pairs.map(({ b }) => b?.x ?? NaN)
  const onward = xs.every((x, i) => i === 0 || dir * (xs[i - 1] - x) >= -1)
  const ms = two.length ? two[two.length - 1].t - two[0].t : 0
  const end = film[film.length - 1].p
  const rest = end.length === 1 && end[0].tab === to && end[0].live && end[0].x === 0
  return {
    ok: two.length > 0 && side && between >= 3 && onward && ms >= 250 && ms <= 560 && rest,
    detail: `${two.length} frames with both, ${between} on the way, ${ms} ms; xs ${xs.filter((_, i) => i % 3 === 0).join(' ')}; end ${JSON.stringify(end)}`,
  }
}

/** A mouse drag on the tabs from (x, y) by (dx, dy), slowly unless `stepMs` is short; held still `hold` ms before letting go. */
async function dragTabs(page: Page, x: number, y: number, dx: number, dy: number, o: { steps?: number; stepMs?: number; hold?: number; release?: boolean } = {}) {
  const { steps = 20, stepMs = 25, hold = 0, release = true } = o
  await settle()
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let k = 1; k <= steps; k++) {
    await page.mouse.move(x + (dx * k) / steps, y + (dy * k) / steps)
    await sleep(stepMs)
  }
  if (hold) await sleep(hold)
  const mid = await tabPages(page)
  if (release) await page.mouse.up()
  return mid
}

/**
 * Starts and ends on 오늘 at rest. The nav's slide each way, the swipe (1:1, spring-back, commit, flick, the ends'
 * give), the axis lock (a vertical finger is the page's scroll), where a swipe never starts, a drag is never a tap,
 * and the four mood circles' 띠용 into their recipes (and its reduced-motion fade).
 */
async function tabMotion(page: Page, dir: string) {
  // a tap on the nav: pages slide in nav order, each in its own colours, the nav's own background following
  await settle()
  const right = await filmPages(page, () => tid(page, 'tab-reading').first().click())
  const r = slideSeen(right, 'today', 'reading', 1)
  ok('nav 오늘 → 읽을거리: the 읽을거리 page pushes in from the right, 오늘 going out left beside it, ~380 ms ease-out, then alone in place (round 13)', r.ok, r.detail)
  await settle()
  const left = await filmPages(page, () => tid(page, 'tab-today').first().click())
  const l = slideSeen(left, 'reading', 'today', -1)
  ok('nav 읽을거리 → 오늘: 오늘 comes back in from the left (round 13)', l.ok, l.detail)
  await settle()
  await tid(page, 'tab-reading').first().click()
  await sleep(150)
  const mixed = await tabPages(page)
  await page.screenshot({ path: path.join(dir, '13a-tab-slide-mid.png') })
  ok(
    'mid-slide (오늘 → 읽을거리): each page carries its own background (lemon 오늘, burgundy 읽을거리)',
    mixed.length === 2 && mixed.find((p) => p.tab === 'today')?.bg === LEMON_PAGE && mixed.find((p) => p.tab === 'reading')?.bg === BURGUNDY,
    JSON.stringify(mixed),
  )
  await sleep(500)
  await tap(page, 'tab-today')
  await sleep(500)

  // the swipe: 1:1 under the finger; let go short of a quarter, it springs back
  const held = await dragTabs(page, 600, 1000, -205, 0, { hold: 150 })
  await sleep(500)
  const back = await restsOn(page, 'today')
  const t0 = held.find((p) => p.tab === 'today')
  const r0 = held.find((p) => p.tab === 'recipes')
  ok(
    'swipe: the pages follow the finger 1:1 (205 px left: 오늘 at -205, 레시피 beside it at 819); let go at 20%, they spring back to 오늘 (round 13)',
    !!t0 && !!r0 && Math.abs(t0.x + 205) <= 3 && Math.abs(r0.x - 819) <= 3 && back.ok,
    `${JSON.stringify(held)} → ${back.detail}`,
  )
  await dragTabs(page, 600, 1000, -300, 0, { hold: 150 })
  await sleep(600)
  const went = await restsOn(page, 'recipes')
  ok('swipe: let go past a quarter (300 px, held still), it goes on to 레시피', went.ok, went.detail)
  await dragTabs(page, 300, 1000, 120, 0, { steps: 6, stepMs: 8 })
  await sleep(600)
  const flick = await restsOn(page, 'today')
  ok('swipe: a short quick flick (120 px) goes to the tab beside (레시피 → 오늘)', flick.ok, flick.detail)
  const edge = await dragTabs(page, 300, 1000, 300, 0, { hold: 100, release: false })
  await page.screenshot({ path: path.join(dir, '13b-swipe-edge.png') })
  await page.mouse.up()
  await sleep(500)
  const edgeBack = await restsOn(page, 'today')
  ok(
    'swipe: nothing before 오늘, so the page gives a fifth of the finger (300 px → 60) and springs back',
    edge.length === 1 && Math.abs(edge[0].x - 60) <= 3 && edgeBack.ok,
    `${JSON.stringify(edge)} → ${edgeBack.detail}`,
  )
  const mid = await dragTabs(page, 600, 1000, -350, 0, { hold: 100, release: false })
  await page.screenshot({ path: path.join(dir, '13c-swipe-mid.png') })
  await page.mouse.up()
  await sleep(600)
  ok('swipe mid-drag shot (13c), then on to 레시피', mid.length === 2 && (await restsOn(page, 'recipes')).ok)
  await tap(page, 'tab-today')
  await sleep(500)

  // the axis lock: a mostly vertical finger never moves the pages
  const vert = await dragTabs(page, 600, 1000, 9, -160, { hold: 50 })
  await sleep(300)
  ok('axis lock: a vertical drag (9 px sideways, 160 up) leaves the pages in place', vert.length === 1 && vert[0].x === 0 && (await restsOn(page, 'today')).ok, JSON.stringify(vert))
  // a real touch (CDP): a vertical one scrolls the page under it, a sideways one swipes
  await tap(page, 'tab-reading')
  await sleep(500)
  const cdp = await page.context().newCDPSession(page)
  const touch = async (x: number, y: number, dx: number, dy: number, steps = 12) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    for (let k = 1; k <= steps; k++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * k) / steps, y: y + (dy * k) / steps }] })
      await sleep(16)
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  const scrollTop = () => page.evaluate(() => document.querySelector('[data-testid="tab-page"][data-live="true"] [data-testid="tab-body"]')!.scrollTop)
  const top0 = await scrollTop()
  await touch(500, 1000, 6, -400)
  await sleep(300)
  const top1 = await scrollTop()
  const still = await restsOn(page, 'reading')
  ok('axis lock (touch): a vertical finger on 읽을거리 scrolls its page and moves no page sideways', top1 - top0 > 150 && still.ok, `${top0} → ${top1}; ${still.detail}`)
  await touch(700, 900, -420, 8, 16)
  await sleep(700)
  const touched = await restsOn(page, 'mycurl')
  ok('swipe (touch): a sideways finger on 읽을거리 goes on to 내 컬', touched.ok, touched.detail)
  await cdp.detach()
  await tap(page, 'tab-today')
  await sleep(500)

  // where a swipe never starts: a slider, a sideways scroller, the 처음으로 popup, the staff panel, the steps pager
  await page.evaluate(() => {
    const host = document.querySelector('[data-testid="tab-page"][data-live="true"] [data-testid="tab-body"]')!
    const slider = document.createElement('div')
    slider.setAttribute('role', 'slider')
    slider.dataset.testid = 'probe-slider'
    slider.style.cssText = 'position:absolute;left:100px;top:40px;width:800px;height:140px;background:#0000'
    const scroller = document.createElement('div')
    scroller.dataset.testid = 'probe-scroller'
    scroller.style.cssText = 'position:absolute;left:100px;top:240px;width:800px;height:140px;overflow-x:auto;overscroll-behavior:none'
    scroller.innerHTML = '<div style="width:2400px;height:120px"></div>'
    host.append(slider, scroller)
  })
  const probe = async (id: string) => {
    const b = (await tid(page, id).first().boundingBox())!
    return dragTabs(page, b.x + 600, b.y + 70, -400, 0, { hold: 80 })
  }
  const onSlider = await probe('probe-slider')
  const onScroller = await probe('probe-scroller')
  await page.evaluate(() => document.querySelectorAll('[data-testid^="probe-"]').forEach((e) => e.remove()))
  await sleep(300)
  ok(
    'no swipe from a slider or a sideways-scrolling area',
    [onSlider, onScroller].every((m) => m.length === 1 && m[0].x === 0) && (await restsOn(page, 'today')).ok,
    JSON.stringify([onSlider, onScroller]),
  )
  await tap(page, 'home')
  await see(page, 'home-prompt')
  const onPopup = await dragTabs(page, 700, 300, -450, 0, { hold: 80 })
  await tap(page, 'home-no')
  await tid(page, 'home-prompt').waitFor({ state: 'detached' })
  ok('no swipe under the 처음으로 popup', onPopup.length === 1 && onPopup[0].x === 0 && (await restsOn(page, 'today')).ok, JSON.stringify(onPopup))
  await tap(page, 'start-recipe')
  await see(page, 'screen-steps')
  await sleep(600)
  const before = await said(page, 'steps-count')
  const onPager = await dragTabs(page, 700, 1100, -300, 0)
  await sleep(500)
  const after = await said(page, 'steps-count')
  await tap(page, 'steps-x')
  await tid(page, 'screen-steps').waitFor({ state: 'detached', timeout: 5000 })
  await sleep(300)
  ok(
    'no tab swipe from the steps pager: its own swipe turns the step, the tab stays',
    onPager.every((p) => p.x === 0) && before !== after && (await restsOn(page, 'today')).ok,
    `${before} → ${after}; ${JSON.stringify(onPager)}`,
  )
  await holdWordmark(page)
  await see(page, 'screen-staff')
  const onStaff = await dragTabs(page, 700, 700, -450, 0, { hold: 80 })
  await tap(page, 'staff-close')
  await tid(page, 'screen-staff').waitFor({ state: 'detached', timeout: 5000 })
  ok('no swipe on the staff panel', onStaff.every((p) => p.x === 0) && (await restsOn(page, 'today')).ok, JSON.stringify(onStaff))

  // a drag is never a tap: a swipe that starts on a mood circle swipes and opens nothing
  const mb = (await tid(page, 'mood-flat').first().boundingBox())!
  await dragTabs(page, mb.x + mb.width / 2, mb.y + mb.height / 2, -330, 0, { hold: 100 })
  await sleep(700)
  const noOpen = await restsOn(page, 'recipes')
  ok('a swipe starting on a mood circle goes to 레시피 and opens nothing (no 띠용, no recipe)', noOpen.ok && !(await visible(page, 'back')) && (await tid(page, 'mood-boing').count()) === 0, noOpen.detail)
  // …and the next tap is a tap
  await tap(page, 'tab-today')
  await sleep(500)
  ok('after a swipe, the next tap on the nav works', (await restsOn(page, 'today')).ok)

  // the mood circles: each grows over everything (the nav too, taking every tap) and pops its recipe in on 오늘
  for (const m of MOODS) {
    await settle()
    await page.evaluate(() => {
      const w = window as unknown as { __boing: { on?: number; off?: number } }
      w.__boing = {}
      const mo = new MutationObserver(() => {
        const b = document.querySelector('[data-testid="mood-boing"]')
        if (b && w.__boing.on === undefined) w.__boing.on = performance.now()
        if (!b && w.__boing.on !== undefined) {
          w.__boing.off = performance.now()
          mo.disconnect()
        }
      })
      mo.observe(document.body, { childList: true, subtree: true })
    })
    const c = (await tid(page, `mood-${m.id}`).first().boundingBox())!
    await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2)
    await sleep(170)
    const during = await page.evaluate(() => {
      const nav = document.querySelector('[data-testid="tab-reading"]')!.getBoundingClientRect()
      const top = document.elementFromPoint(nav.x + nav.width / 2, nav.y + nav.height / 2)
      return { phase: document.querySelector('[data-testid="mood-boing"]')?.getAttribute('data-phase') ?? '', covered: !!top?.closest('[data-testid="mood-boing"]') }
    })
    if (m.id === MOODS[0].id) await page.screenshot({ path: path.join(dir, '13d-mood-grow.png') })
    // a tap on 읽을거리 mid-transition is ignored
    const nb = (await tid(page, 'tab-reading').first().boundingBox())!
    await page.mouse.click(nb.x + nb.width / 2, nb.y + nb.height / 2)
    await tid(page, 'mood-boing').waitFor({ state: 'detached', timeout: 3000 })
    const boing = await page.evaluate(() => (window as unknown as { __boing: { on?: number; off?: number } }).__boing)
    const ms = Math.round((boing.off ?? 0) - (boing.on ?? 0))
    const title = await textOf(page, 'detail-title')
    const want = RECIPES.find((x) => x.id === m.recipeId)!.title.replace(/\s+/g, '')
    const pages = await tabPages(page)
    const nav = await navOn(page)
    ok(
      `mood ${m.en}: the circle grows over everything (the nav too; a tap on 읽을거리 meanwhile ignored), then its recipe (${want}) pops in on 오늘's lemon page, in under 1 s (${ms} ms; round 13)`,
      during.phase === 'grow' && during.covered && title === want && nav === 'tab-today' && pages.length === 1 && pages[0].tab === 'today' && pages[0].bg === LEMON_PAGE && ms >= 600 && ms <= 1000,
      JSON.stringify({ during, title, nav, pages, ms }),
    )
    if (m.id === MOODS[0].id) await snap(page, dir, '13e-mood-recipe')
    await tap(page, 'back')
    await sleep(400)
  }
  // reduced motion: no growing circle, the recipe fades in
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await tap(page, `mood-${MOODS[1].id}`)
  await sleep(80)
  const plain = (await tid(page, 'mood-boing').count()) === 0
  await sleep(300)
  ok('mood circle with reduced motion: no growing circle, the recipe simply fades in', plain && (await textOf(page, 'detail-title')) === RECIPES.find((x) => x.id === MOODS[1].recipeId)!.title.replace(/\s+/g, ''))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await tap(page, 'back')
  await sleep(400)
  await startBoing(page, dir)
  ok('tabMotion ends on 오늘 at rest', (await restsOn(page, 'today')).ok)
}

/**
 * 오늘's [레시피 시작 ›] grows over the screen as the mood circles do (owner, 12/06 round 15: "동일한 효과"): its own shape
 * (the bar, its corners) from its own place, in its own burgundy, over the nav too and taking every tap, the same
 * bounce and timing; then the steps pager pops in on the visitor's own recipe at step 1 (where it always went). With
 * reduced motion, no shape: the pager fades in. Starts and ends on 오늘 at rest.
 */
async function startBoing(page: Page, dir: string) {
  await settle()
  await page.evaluate(() => {
    const w = window as unknown as { __boing: { on?: number; off?: number } }
    w.__boing = {}
    const mo = new MutationObserver(() => {
      const b = document.querySelector('[data-testid="mood-boing"]')
      if (b && w.__boing.on === undefined) w.__boing.on = performance.now()
      if (!b && w.__boing.on !== undefined) {
        w.__boing.off = performance.now()
        mo.disconnect()
      }
    })
    mo.observe(document.body, { childList: true, subtree: true })
  })
  const btn = tid(page, 'start-recipe').first()
  const sb = (await btn.boundingBox())!
  const colour = await btn.evaluate((e) => getComputedStyle(e).backgroundColor)
  await page.mouse.click(sb.x + sb.width / 2, sb.y + sb.height / 2)
  await sleep(30)
  // the shape's start: a rounded bar on the button, in its colour (the clip as it is now, its first frames)
  const first = await page.evaluate(() => {
    const s = document.querySelector('[data-testid="boing-shape"]')
    if (!s) return null
    const cs = getComputedStyle(s)
    const n = (cs.clipPath.match(/-?[\d.]+/g) ?? []).map(Number)
    return { clip: cs.clipPath, bg: cs.backgroundColor, to: s.parentElement?.getAttribute('data-to'), n }
  })
  await sleep(140)
  const during = await page.evaluate(() => {
    const nav = document.querySelector('[data-testid="tab-reading"]')!.getBoundingClientRect()
    const top = document.elementFromPoint(nav.x + nav.width / 2, nav.y + nav.height / 2)
    return { phase: document.querySelector('[data-testid="mood-boing"]')?.getAttribute('data-phase') ?? '', covered: !!top?.closest('[data-testid="mood-boing"]') }
  })
  await page.screenshot({ path: path.join(dir, '13f-start-grow.png') })
  const nb = (await tid(page, 'tab-reading').first().boundingBox())!
  await page.mouse.click(nb.x + nb.width / 2, nb.y + nb.height / 2)
  await tid(page, 'mood-boing').waitFor({ state: 'detached', timeout: 3000 })
  const boing = await page.evaluate(() => (window as unknown as { __boing: { on?: number; off?: number } }).__boing)
  const ms = Math.round((boing.off ?? 0) - (boing.on ?? 0))
  const steps = await page.evaluate(() => {
    const st = document.querySelector('[data-testid="screen-steps"]')
    return st && { recipe: st.getAttribute('data-recipe'), step: st.getAttribute('data-step'), pop: !!st.querySelector('[data-testid="steps-body"].animate-pop') }
  })
  const count = await said(page, 'steps-count')
  const nav = await navOn(page)
  // the inset's centre is the button's: inset(top right bottom left round r)
  const [t, r, b, l, rad] = first?.n ?? []
  const centre = first ? [(l + (1024 - r)) / 2, (t + (page.viewportSize()!.height - b)) / 2] : [0, 0]
  const pass =
    !!first &&
    first.clip.startsWith('inset(') &&
    first.bg === colour &&
    first.to === 'steps' &&
    Math.abs(centre[0] - (sb.x + sb.width / 2)) <= 2 &&
    Math.abs(centre[1] - (sb.y + sb.height / 2)) <= 2 &&
    rad > 30 &&
    rad <= 40 &&
    during.phase === 'grow' &&
    during.covered &&
    !!steps &&
    steps.recipe === 'mine' &&
    steps.step === '1' &&
    steps.pop &&
    /^1\/\d+$/.test(count) &&
    nav === 'tab-today' &&
    ms >= 600 &&
    ms <= 1000
  ok(
    `오늘's [레시피 시작 ›]: grows from its own place as the mood circles do, a rounded bar in its burgundy (over the nav too; a tap on 읽을거리 meanwhile ignored), then the steps pager pops in on the visitor's own recipe, step 1 (${ms} ms; round 15)`,
    pass,
    JSON.stringify({ first, colour, button: sb, during, steps, count, nav, ms }),
  )
  await snap(page, dir, '13g-start-steps')
  await tap(page, 'steps-x')
  await tid(page, 'screen-steps').waitFor({ state: 'detached', timeout: 5000 })
  await sleep(300)
  // reduced motion: no shape, the pager fades in
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await tap(page, 'start-recipe')
  await sleep(80)
  const plain = (await tid(page, 'mood-boing').count()) === 0
  const fades = await page.evaluate(() => !!document.querySelector('[data-testid="screen-steps"] [data-testid="steps-body"].animate-fade-in'))
  await sleep(300)
  ok(
    "오늘's [레시피 시작 ›] with reduced motion: no growing shape, the steps pager (the visitor's own recipe, step 1) simply fades in",
    plain && fades && (await said(page, 'steps-count')).startsWith('1/') && (await tid(page, 'screen-steps').first().getAttribute('data-recipe')) === 'mine',
  )
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await tap(page, 'steps-x')
  await tid(page, 'screen-steps').waitFor({ state: 'detached', timeout: 5000 })
  await sleep(300)
}

/**
 * The pager's strand never loses ink (owner, 12/06 round 13: on the iPad the loop just drawn vanished and came back as
 * the next began). WebKit, with requestAnimationFrame's time a display frame early as on the iPad's 120 Hz screen (40
 * ms here, more than a frame): through three step changes, the drawn loops never go back (data-done, data-loops, on
 * every DOM change), and every screenshot keeps the ink of the loops drawn before the change.
 */
async function strandInk(browser: Browser) {
  const ctx = await browser.newContext(ctxOpts)
  const page = await ctx.newPage()
  try {
    await page.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = (cb) => raf((ts) => cb(ts - 40))
    })
    await open(page, 'webkit-strand')
    await see(page, 'screen-idle')
    await tap(page, 'sample')
    await see(page, 'screen-label')
    await sleep(2600)
    await tap(page, 'label-done')
    await see(page, 'screen-recipe')
    await tap(page, 'recipe-steps')
    await see(page, 'screen-steps')
    await sleep(1500)
    const box = await page.evaluate(() => {
      const b = document.querySelector('[data-testid="screen-steps"] [data-testid="curl-strand"]')!.getBoundingClientRect()
      return { x: 0, y: Math.max(0, Math.round(b.top) - 4), width: 1024, height: Math.round(b.height) + 30 }
    })
    // dark ink per 16 px column band, decoded in the page
    const inkOf = (png: Buffer) =>
      page.evaluate(async (b64) => {
        const img = new Image()
        img.src = `data:image/png;base64,${b64}`
        await img.decode()
        const c = document.createElement('canvas')
        c.width = img.width
        c.height = img.height
        const g = c.getContext('2d')!
        g.drawImage(img, 0, 0)
        const d = g.getImageData(0, 0, c.width, c.height).data
        const bands = new Array(Math.ceil(c.width / 16)).fill(0)
        for (let y = 0; y < c.height; y++)
          for (let x = 0; x < c.width; x++) {
            const i = (y * c.width + x) * 4
            if (d[i] < 140 && d[i + 1] < 90 && d[i + 2] < 110) bands[x >> 4]++
          }
        return bands as number[]
      }, png.toString('base64'))
    const runs: string[] = []
    let worst = 1
    let back = 0
    for (let k = 0; k < 3; k++) {
      await sleep(700)
      await page.evaluate(() => {
        const svg = document.querySelector('[data-testid="screen-steps"] [data-testid="curl-strand"]')!
        const w = window as unknown as { __strand: number[][]; __mo: MutationObserver }
        w.__strand = []
        const read = () => w.__strand.push([Number(svg.getAttribute('data-done')), Number(svg.getAttribute('data-loops'))])
        w.__mo = new MutationObserver(read)
        w.__mo.observe(svg, { attributes: true, subtree: true, childList: true })
        read()
      })
      const ink0 = await inkOf(await page.screenshot({ clip: box }))
      await settle()
      await tid(page, 'steps-next').first().click()
      const shots: Buffer[] = []
      const t0 = Date.now()
      while (Date.now() - t0 < 1200) shots.push(await page.screenshot({ clip: box }))
      const log = await page.evaluate(() => {
        const w = window as unknown as { __strand: number[][]; __mo: MutationObserver }
        w.__mo.disconnect()
        return w.__strand
      })
      for (let j = 1; j < log.length; j++) if (log[j][0] < log[j - 1][0] - 1e-9 || log[j][1] < log[j - 1][1] - 1e-9) back++
      const drawn = ink0.map((v) => v > 160)
      let min = 1
      for (const s of shots) {
        const ink = await inkOf(s)
        let a = 0
        let b = 0
        ink.forEach((v, i) => {
          if (drawn[i]) {
            a += ink0[i]
            b += Math.min(v, ink0[i])
          }
        })
        min = Math.min(min, a ? b / a : 0)
      }
      worst = Math.min(worst, min)
      runs.push(`${k + 1}→${k + 2}: ${shots.length} shots, ink kept ≥ ${min.toFixed(3)}, ${log.length} changes, done ${log[0]?.[0]}→${log[log.length - 1]?.[0]}`)
    }
    ok(
      'WebKit, iPad frame timing: through three step changes the strand never undraws (drawn loops never go back on any DOM change; every frame keeps ≥ 98% of the ink drawn before; round 13)',
      back === 0 && worst >= 0.98,
      `${back} back; ${runs.join(' | ')}`,
    )
  } finally {
    await ctx.close()
  }
}

// ---------- round 15 (owner, 12/06): the loop being drawn shows on every frame ----------

/**
 * The loop being drawn, frame by frame (owner, 12/06 round 15: in the owner's recording of the iPad the loop never
 * showed while it was drawn; the pen's link slid along a gap and the loop popped in whole when done). It is now painted
 * on a canvas over the strand's svg (strand/pen.ts). The page's clock (Playwright's) is paused at the pager and moved
 * 16 ms at a time, so every frame the page draws is looked at: its requestAnimationFrame and performance.now are the
 * clock's. On each frame, from the canvas's own pixels (getImageData, not what the page says), and from a screenshot:
 * - with the pen on a loop, the canvas has that loop's ink from the first frame, and it only grows until the svg takes
 *   the loop over (data-done goes up); the canvas's solid pixels are dark on the screen (it is shown, not just drawn);
 * - at each hand-over the loop's pixels stay where they were: what the canvas had is dark in the svg's loop, and its
 *   edge is no lighter there (the canvas lies where the svg is drawn, pen.ts penPlace: off by a device pixel, about
 *   half the edge would be);
 * - no SVG mask or filter anywhere in the strand.
 */
async function penFrames(browser: Browser, engine: string, curl: 'C' | 'W', changes: number) {
  const ctx = await browser.newContext(ctxOpts)
  const page = await ctx.newPage()
  try {
    await page.clock.install({ time: WALK_DAY })
    await open(page, `${engine}-pen-${curl}`)
    await see(page, 'screen-idle')
    await tap(page, 'open-keypad')
    await see(page, 'screen-keypad')
    for (const id of [`curl-${curl}`, 'thickness-2', 'density-2', 'length-L', 'keypad-open']) await tap(page, id)
    await see(page, 'screen-label')
    await sleep(3000)
    await tap(page, 'label-done')
    await see(page, 'screen-recipe')
    await sleep(700)
    await tap(page, 'recipe-steps')
    await see(page, 'screen-steps')
    await sleep(1500)
    const next = (await tid(page, 'steps-next').first().boundingBox())!
    const strand = await page.evaluate(() => document.querySelector('[data-testid="screen-steps"] [data-testid="curl-strand"]')!.getAttribute('data-strand'))
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 50)
    type Hand = { kept: number; lighter: number; edges: number; full: boolean }
    type Frame = { done: number; pen: number | null; ink: number; full: number; shown: number; solid: number; masks: number; hand?: Hand }
    const frames: Frame[] = []
    for (let k = 0; k < changes; k++) {
      await page.mouse.click(next.x + next.width / 2, next.y + next.height / 2)
      await sleep(60)
      let still = 0
      for (let f = 0; f < 90 && still < 4; f++) {
        await page.clock.runFor(16)
        await sleep(45)
        const band = await page.evaluate(() => {
          const r = document.querySelector('[data-testid="screen-steps"] [data-testid="strand-pen"]')!.getBoundingClientRect()
          return { x: 0, y: Math.floor(r.top), width: 1024, height: Math.ceil(r.bottom) - Math.floor(r.top) }
        })
        const png = (await page.screenshot({ clip: band })).toString('base64')
        const m: Frame = await page.evaluate(
          async ({ png, y0 }) => {
            const svg = document.querySelector('[data-testid="screen-steps"] [data-testid="curl-strand"]')!
            const c = document.querySelector('[data-testid="screen-steps"] [data-testid="strand-pen"]') as HTMLCanvasElement
            const img = new Image()
            img.src = `data:image/png;base64,${png}`
            await img.decode()
            const s = document.createElement('canvas')
            s.width = img.width
            s.height = img.height
            const g = s.getContext('2d')!
            g.drawImage(img, 0, 0)
            const shot = g.getImageData(0, 0, s.width, s.height).data
            // darkness on the screen: 0 on the lemon page, 1 on the burgundy ink (its red channel: 255 → 79)
            const darkIn = (data: Uint8ClampedArray, x: number, y: number) =>
              x < 0 || y < 0 || x >= s.width || y >= s.height ? 0 : Math.min(1, Math.max(0, (255 - data[(y * s.width + x) * 4]) / 176))
            const dark = (x: number, y: number) => darkIn(shot, x, y)
            const cw = c.width
            const ch = c.height
            const px = c.getContext('2d')!.getImageData(0, 0, cw, ch).data
            const r = c.getBoundingClientRect()
            const dpr = s.width / 1024
            // a canvas pixel's place in the screenshot (its centre)
            const at = (i: number, j: number) => [Math.floor((r.left + ((i + 0.5) * r.width) / cw) * dpr), Math.floor((r.top - y0 + ((j + 0.5) * r.height) / ch) * dpr)]
            let ink = 0
            let solid = 0
            let shown = 0
            const solids: number[] = []
            // the loop's edge (its antialiased pixels): x, y, the canvas's alpha
            const edges: number[] = []
            for (let j = 1; j < ch - 1; j++)
              for (let i = 1; i < cw - 1; i++) {
                const a = px[(j * cw + i) * 4 + 3]
                if (!a) continue
                ink += a / 255
                const al = (di: number, dj: number) => px[((j + dj) * cw + i + di) * 4 + 3]
                const [x, y] = at(i, j)
                if (x < 0 || x >= s.width) continue
                if (a < 250) {
                  if (a >= 64) edges.push(x, y, a / 255)
                  continue
                }
                if (al(1, 0) < 250 || al(-1, 0) < 250 || al(0, 1) < 250 || al(0, -1) < 250) continue
                solid++
                if (dark(x, y) > 0.8) shown++
                solids.push(x, y)
              }
            type Prev = { done: number; ink: number; full: number; solids: number[]; edges: number[] }
            const w = window as unknown as { __pen?: Prev }
            const done = Number(svg.getAttribute('data-done'))
            const prev = w.__pen
            let hand
            if (prev && done > prev.done && prev.solids.length) {
              // the svg has taken the loop over: what the canvas had is dark now, and the loop's edge is where it was. Over
              // the svg's loop, a pixel is as dark as the canvas had it, or darker (the rest of the loop, the strand's other
              // parts); lighter by a quarter only where the loop moved (off by a device pixel: about half its edge)
              let kept = 0
              for (let k = 0; k < prev.solids.length; k += 2) if (dark(prev.solids[k], prev.solids[k + 1]) > 0.8) kept++
              let lighter = 0
              for (let k = 0; k < prev.edges.length; k += 3) if (dark(prev.edges[k], prev.edges[k + 1]) < prev.edges[k + 2] - 0.25) lighter++
              const n = prev.edges.length / 3
              hand = { kept: kept / (prev.solids.length / 2), lighter: lighter / Math.max(1, n), edges: n, full: prev.ink >= prev.full * 0.995 }
            }
            const full = Number(c.getAttribute('data-full') ?? 0)
            w.__pen = { done, ink, full, solids, edges }
            const pen = svg.getAttribute('data-pen')
            return { done, pen: pen === null ? null : Number(pen), ink, full, shown, solid, masks: svg.querySelectorAll('mask, filter, feImage').length, hand }
          },
          { png, y0: band.y },
        )
        frames.push(m)
        still = frames.length > 1 && m.pen === null && frames[frames.length - 2].pen === null ? still + 1 : 0
      }
    }
    // the in-progress loop: ink on every frame with a pen, growing while on the same loop, shown on the screen
    const drawn = frames.filter((f) => f.pen !== null)
    const blank = drawn.filter((f) => f.ink <= 0).length
    let back = 0
    for (let j = 1; j < frames.length; j++) if (frames[j].pen !== null && frames[j].pen === frames[j - 1].pen && frames[j].ink < frames[j - 1].ink - 0.5) back++
    const hidden = drawn.filter((f) => f.solid > 20 && f.shown / f.solid < 0.98).length
    const hands = frames.flatMap((f) => (f.hand ? [f.hand] : []))
    const lost = hands.filter((h) => h.kept < 0.98).length
    const shifted = hands.filter((h) => h.lighter > 0.01).length
    const masks = frames.reduce((n, f) => n + f.masks, 0)
    const worstShown = Math.min(1, ...drawn.filter((f) => f.solid > 20).map((f) => f.shown / f.solid))
    ok(
      `${engine}, ${strand}: frame by frame through ${changes} step change${changes > 1 ? 's' : ''}, the loop being drawn shows from its first frame and only grows, on screen, until the svg takes it over in the same device pixels (round 15)`,
      drawn.length >= 10 && blank === 0 && back === 0 && hidden === 0 && hands.length >= changes && lost === 0 && shifted === 0 && masks === 0,
      JSON.stringify({
        frames: frames.length,
        withPen: drawn.length,
        blank,
        back,
        hidden,
        worstShown: Number(worstShown.toFixed(3)),
        handOvers: hands.map((h) => `${h.full ? 'full' : 'part'} kept ${h.kept.toFixed(3)}, edge lighter ${h.lighter.toFixed(3)} of ${h.edges}`),
        masks,
      }),
    )
  } finally {
    await ctx.close()
  }
}

/** penFrames in both engines: curly (its own link) and wavy (the booth's). */
async function flowPen() {
  for (const [engine, type] of [
    ['Chromium', chromium],
    ['WebKit', webkit],
  ] as const) {
    const browser = await type.launch()
    openBrowsers.add(browser)
    try {
      await penFrames(browser, engine, 'C', 2)
      await penFrames(browser, engine, 'W', 1)
    } finally {
      openBrowsers.delete(browser)
      await browser.close()
    }
  }
}

// ---------- round 16 (owner, 12/06): a stamp's page from its circle on the 내 컬 card ----------
/** Four visits stamp all nine options between them; the last leaves POROSITY and HEALTH empty, to choose on the page. */
const STAMP_VISITS: Partial<Record<StampKind, string>>[] = [{ BAL: 'P', POR: 'L', HP: 'O' }, { BAL: 'E', POR: 'N', HP: 'X' }, { BAL: 'M', POR: 'H' }, { BAL: 'D' }]
/** Where each option sits on 어디쯤: [column, row] (BALANCE: 수분 across, 단백질 down), or its place along the line. */
const STAMP_SPOT: Record<string, [number, number]> = { 'BAL:E': [0, 0], 'BAL:M': [1, 0], 'BAL:P': [0, 1], 'BAL:D': [1, 1], 'POR:L': [0, 0], 'POR:N': [1, 0], 'POR:H': [2, 0], 'HP:O': [0, 0], 'HP:X': [1, 0] }
/** The goal's letter and the 4-weekly checkpoints before it. */
const STAMP_GOAL: Record<string, [string, number]> = { 'BAL:P': ['E', 1], 'BAL:E': ['E', 1], 'BAL:M': ['E', 1], 'BAL:D': ['E', 2], 'POR:L': ['L', 1], 'POR:N': ['N', 1], 'POR:H': ['N', 1], 'HP:O': ['X', 1], 'HP:X': ['X', 1] }

/** A fresh load, then the keypad's C22-L, to its label. */
async function keypadLabel(page: Page) {
  await page.goto(BASE)
  await page.waitForLoadState('load')
  baseline.set(page, await page.evaluate(() => ({ history: history.length, url: location.href })))
  await see(page, 'screen-idle', 15000)
  for (const id of ['open-keypad', 'curl-C', 'thickness-2', 'density-2', 'length-L', 'keypad-open']) await tap(page, id)
  await see(page, 'screen-label')
  await sleep(700)
}

/** From the label (its stamps done) through the recipe to 내 컬. */
async function toMyCurl(page: Page) {
  await tap(page, 'label-done')
  await see(page, 'screen-recipe')
  await sleep(600)
  await tap(page, 'recipe-done')
  await see(page, 'screen-tabs')
  await sleep(800)
  await tap(page, 'tab-mycurl')
  await sleep(700)
}

/** A visit by the keypad (C22-L) with these stamps on the label, to 내 컬. */
async function stampVisit(page: Page, stamps: Partial<Record<StampKind, string>>) {
  await keypadLabel(page)
  for (const [k, v] of Object.entries(stamps)) await floatPick(page, k as StampKind, v)
  await toMyCurl(page)
}

/** Taps a stamp circle on 내 컬 and watches it grow: the shape's first frame, the nav covered, the page that opens. */
async function openStamp(page: Page, kind: StampKind) {
  await settle()
  const btn = page.locator(`${LIVE} [data-testid="stamp-${kind}"] [data-testid="stamp-circle"]`)
  const b = (await btn.boundingBox())!
  const colour = await btn.evaluate((e) => getComputedStyle(e).backgroundColor)
  const t0 = Date.now()
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
  await sleep(30)
  const first = await page.evaluate(() => {
    const s = document.querySelector('[data-testid="boing-shape"]')
    if (!s) return null
    const cs = getComputedStyle(s)
    return { clip: cs.clipPath, n: (cs.clipPath.match(/-?[\d.]+/g) ?? []).map(Number), bg: cs.backgroundColor, to: s.parentElement?.getAttribute('data-to') ?? '' }
  })
  await sleep(140)
  const covered = await page.evaluate(() => {
    const nav = document.querySelector('[data-testid="tab-reading"]')!.getBoundingClientRect()
    return !!document.elementFromPoint(nav.x + nav.width / 2, nav.y + nav.height / 2)?.closest('[data-testid="mood-boing"]')
  })
  await tid(page, 'mood-boing').waitFor({ state: 'detached', timeout: 3000 })
  const ms = Date.now() - t0
  await see(page, 'stamp-page')
  await sleep(250)
  return { b, colour, first, covered, ms }
}

/** The stamp page as it is: its stamp, name, 지금 여기, the track, and whether it fits above the nav. */
const stampPageLook = (page: Page) =>
  page.evaluate((live) => {
    const root = document.querySelector(live)!
    const p = root.querySelector('[data-testid="stamp-page"]')!
    const body = root.querySelector('[data-testid="tab-body"]')!
    const name = p.querySelector('[data-testid="stamp-name"]')
    const track = p.querySelector('[data-testid="stamp-track"]')
    const here = Array.from(p.querySelectorAll('[data-testid="stamp-here"]'))
    const node = here[0]?.closest('[data-testid^="stamp-node-"]')
    const nodes = Array.from(p.querySelectorAll('[data-testid^="stamp-node-"]')).map((n) => {
      const r = n.querySelector('[data-tone]')!.getBoundingClientRect()
      return { l: n.getAttribute('data-testid')!.slice(-1), x: r.left + r.width / 2, y: r.top + r.height / 2, tone: n.querySelector('[data-tone]')!.getAttribute('data-tone') }
    })
    const disc = p.querySelector('[data-testid="stamp-head"] [data-tone]')!
    const nav = document.querySelector('[data-testid="bottom-nav"]')!.getBoundingClientRect()
    return {
      stamp: p.getAttribute('data-stamp'),
      letter: p.getAttribute('data-letter'),
      head: { tone: disc.getAttribute('data-tone'), bg: getComputedStyle(disc).backgroundColor, letter: disc.querySelector('svg[aria-label]')?.getAttribute('aria-label') ?? '' },
      name: name ? (name.querySelector('svg')?.getAttribute('aria-label') ?? name.textContent ?? '').trim() : '',
      here: here.length,
      at: node?.getAttribute('data-testid')?.slice(-1) ?? '',
      nodes,
      goal: track?.getAttribute('data-goal') ?? '',
      checkpoints: Number(track?.getAttribute('data-checkpoints') ?? -1),
      keep: track?.getAttribute('data-keep') === 'true',
      stops: track ? track.querySelectorAll('[data-testid^="track-"]').length : 0,
      today: p.querySelector('[data-testid="track-today"]')?.textContent ?? '',
      how: p.querySelectorAll('[data-testid="stamp-how"] li').length,
      picks: Array.from(p.querySelectorAll('[data-testid^="stamp-pick-"]')).map((e) => Math.round(e.getBoundingClientRect().height)),
      fits: body.scrollHeight <= body.clientHeight && body.scrollWidth <= body.clientWidth && p.getBoundingClientRect().bottom <= nav.top,
      size: `${body.scrollWidth}x${body.scrollHeight} in ${body.clientWidth}x${body.clientHeight}, ends ${Math.round(p.getBoundingClientRect().bottom)} / nav ${Math.round(nav.top)}`,
      scheme: root.getAttribute('data-scheme'),
    }
  }, LIVE)

/** Does 지금 여기 sit where the option is on 어디쯤: its column and row among the others? */
function hereAt(kind: StampKind, look: Awaited<ReturnType<typeof stampPageLook>>) {
  const xs = [...new Set(look.nodes.map((n) => Math.round(n.x)))].sort((a, b) => a - b)
  const ys = [...new Set(look.nodes.map((n) => Math.round(n.y)))].sort((a, b) => a - b)
  const n = look.nodes.find((m) => m.l === look.at)
  if (!n) return false
  const [c, r] = STAMP_SPOT[`${kind}:${look.at}`]
  const others = look.nodes.filter((m) => m !== n)
  return xs.indexOf(Math.round(n.x)) === c && ys.indexOf(Math.round(n.y)) === r && n.tone === 'filled' && others.every((m) => m.tone === 'outline')
}

async function flowStamps() {
  for (const [engine, type] of [
    ['Chromium', chromium],
    ['WebKit', webkit],
  ] as const) {
    const dir = path.join(OUT, engine === 'WebKit' ? 'webkit' : 'chromium')
    const browser = await type.launch()
    openBrowsers.add(browser)
    try {
      const ctx = await browser.newContext(ctxOpts)
      const page = await ctx.newPage()
      page.on('pageerror', (e) => pageErrors.push(`${engine} stamps: ${e}`))
      await page.clock.install({ time: WALK_DAY })
      const date = `${WALK_DAY.getMonth() + 1}월 ${WALK_DAY.getDate()}일`
      // all nine options in WebKit (the iPad's engine); in Chromium the last visit only (D's two checkpoints, the empty
      // stamp chosen on its page, reduced motion), so the whole check stays inside its watchdog
      const visits = engine === 'WebKit' ? STAMP_VISITS : STAMP_VISITS.slice(-1)
      for (const [vi, stamps] of visits.entries()) {
        await stampVisit(page, stamps)
        for (const [k, letter] of Object.entries(stamps)) {
          const kind = k as StampKind
          const key = `${kind}:${letter}`
          const o = STAMP_QUESTIONS[kind].options.find((x) => x.letter === letter)!
          const tapped = await openStamp(page, kind)
          const look = await stampPageLook(page)
          await snap(page, dir, `18-stamp-${kind}-${letter}`)
          const f = tapped.first
          // circle(r at x y): the stamp circle's own box
          const circle = !!f && f.clip.startsWith('circle(') && Math.abs(f.n[0] - tapped.b.width / 2) <= 12 && Math.abs(f.n[1] - (tapped.b.x + tapped.b.width / 2)) <= 3
          ok(
            `${engine} ${key}: the circle (${Math.round(tapped.b.width)} px) grows over the nav in its own colour, then its page (${tapped.ms} ms)`,
            circle && f!.bg === tapped.colour && f!.to === 'stamp' && tapped.covered && tapped.b.width >= 88 && tapped.ms >= 500 && tapped.ms <= 1400,
            JSON.stringify({ first: f, colour: tapped.colour, covered: tapped.covered }),
          )
          ok(
            `${engine} ${key}: its page: the stamp filled in the same colour, ${o.ko || o.en}, 지금 여기 on ${letter} in its place, the light ink on the others`,
            look.stamp === kind && look.letter === letter && look.head.tone === 'filled' && look.head.bg === tapped.colour && look.head.letter === letter &&
              look.name === (o.ko || o.en) && look.here === 1 && look.at === letter && hereAt(kind, look) && look.scheme === 'a',
            JSON.stringify({ ...look, nodes: look.nodes.map((n) => `${n.l}:${Math.round(n.x)},${Math.round(n.y)}:${n.tone}`) }),
          )
          const [goal, cps] = STAMP_GOAL[key]
          ok(
            `${engine} ${key}: 오늘 (${date}) -> ${cps} checkpoint${cps > 1 ? 's' : ''} -> ${goal}${look.keep ? ' (유지)' : ''}; ${look.how} 이렇게 해요 lines`,
            look.goal === goal && look.checkpoints === cps && look.stops === 1 + cps + (look.keep ? 0 : 1) && look.keep === (goal === letter) && look.today.includes(date) && look.how >= 1 && look.how <= 3,
            JSON.stringify({ goal: look.goal, checkpoints: look.checkpoints, stops: look.stops, today: look.today }),
          )
          ok(`${engine} ${key}: fits above the nav at 1024 x 1366, no scrolling either way`, look.fits, look.size)
          ok(`${engine} ${key}: a chosen stamp is not changed here`, look.picks.length === 0)
          await tap(page, 'back')
          await sleep(400)
          const back = await page.evaluate((live) => ({ page: !!document.querySelector(`${live} [data-testid="stamp-page"]`), card: !!document.querySelector(`${live} [data-testid="curl-card"]`), tab: document.querySelector(live)?.getAttribute('data-tab') }), LIVE)
          ok(`${engine} ${key}: ← 뒤로 returns to 내 컬`, !back.page && back.card && back.tab === 'mycurl', JSON.stringify(back))
        }
        if (vi !== visits.length - 1) continue
        // POROSITY not chosen on the label: its page asks, the options on the line; a tap chooses it and the page fills in
        const empty = await openStamp(page, 'POR')
        const ask = await stampPageLook(page)
        const askText = await page.evaluate((live) => document.querySelector(`${live} [data-testid="stamp-page"]`)!.textContent ?? '', LIVE)
        await snap(page, dir, '18-stamp-POR-empty')
        ok(
          `${engine}: an empty stamp opens too (its circle grows in its colour): the question, 아직 도장을 고르지 않았어요, every option a button at least 88 px tall`,
          !!empty.first && empty.first.to === 'stamp' && empty.first.bg !== 'rgba(0, 0, 0, 0)' && ask.letter === '' && ask.head.tone === 'empty' &&
            askText.includes(STAMP_QUESTIONS.POR.question) && askText.includes('아직 도장을 고르지 않았어요') && ask.picks.length === 3 && ask.picks.every((h) => h >= 88),
          JSON.stringify({ first: empty.first, picks: ask.picks }),
        )
        // the options to pick from wear their letters' colours (round 17), as on the label's floating letters
        const optionInk = await page.evaluate(
          (live) =>
            Object.fromEntries(
              Array.from(document.querySelectorAll(`${live} [data-testid^="stamp-pick-"]`)).map((b) => {
                const d = b.querySelector('[data-tone]')!
                return [b.getAttribute('data-testid')!.slice(-1), `${d.getAttribute('data-tone')}:${getComputedStyle(d).backgroundColor}`]
              }),
            ),
          LIVE,
        )
        const inks = Object.values(optionInk)
        ok(
          `${engine}: on the empty stamp's page each option is filled in its own letter's colour, no two alike`,
          inks.length === 3 && inks.every((v) => v.startsWith('filled:')) && new Set(inks).size === 3,
          JSON.stringify(optionInk),
        )
        await tap(page, 'stamp-pick-H')
        await sleep(500)
        const filled = await stampPageLook(page)
        ok(`${engine}: picked, the page's stamp takes H's colour`, `filled:${filled.head.bg}` === optionInk.H, `${filled.head.bg} / ${optionInk.H}`)
        await snap(page, dir, '18-stamp-POR-picked')
        ok(
          `${engine}: picking H fills the page in place: 고다공성, 지금 여기 on H, the goal N, nothing more to pick`,
          filled.letter === 'H' && filled.name === '고다공성' && filled.at === 'H' && filled.goal === 'N' && filled.picks.length === 0 && filled.fits,
          JSON.stringify({ letter: filled.letter, name: filled.name, at: filled.at, goal: filled.goal, picks: filled.picks, size: filled.size }),
        )
        await tap(page, 'back')
        await sleep(400)
        const card = await page.evaluate((live) => {
          const s = document.querySelector(`${live} [data-testid="stamp-POR"]`)!
          const c = s.querySelector('[data-testid="stamp-circle"]')!
          return { combo: s.getAttribute('data-combo'), bg: getComputedStyle(c).backgroundColor, letter: c.querySelector('svg[aria-label]')?.getAttribute('aria-label') ?? '', text: s.textContent ?? '' }
        }, LIVE)
        await snap(page, dir, '18-stamp-card-after-pick')
        ok(
          `${engine}: back on 내 컬 the card's POROSITY is H, filled in H's colour, named 고다공성`,
          card.combo !== '' && card.letter === 'H' && `filled:${card.bg}` === optionInk.H && card.text.includes('고다공성'),
          JSON.stringify(card),
        )
        // reduced motion: no growing, the page fades in
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await settle()
        await page.locator(`${LIVE} [data-testid="stamp-BAL"] [data-testid="stamp-circle"]`).click()
        await sleep(40)
        const calm = await page.evaluate((live) => ({ boing: !!document.querySelector('[data-testid="mood-boing"]'), fade: !!document.querySelector(`${live} [data-testid="tab-body"].animate-fade-in`), page: !!document.querySelector(`${live} [data-testid="stamp-page"]`) }), LIVE)
        ok(`${engine}: with reduced motion a stamp's page fades in, nothing grows`, !calm.boing && calm.fade && calm.page, JSON.stringify(calm))
        await page.emulateMedia({ reducedMotion: 'no-preference' })
      }
    } finally {
      openBrowsers.delete(browser)
      await browser.close()
    }
  }
}

// ---------- round 17 (owner, 12/06): tap a slot, its letters float up; tap yours and it stamps itself in ----------
/** The floating letters now: each one's combo, colours, centre, box and hover; the slots' opacity; the button below. */
const floatLook = (page: Page) =>
  page.evaluate(() => {
    const layer = document.querySelector('[data-testid="stamp-float"]')
    const r = (e: Element) => e.getBoundingClientRect()
    const done = r(document.querySelector('[data-testid="label-done"]')!)
    return {
      kind: layer?.getAttribute('data-kind') ?? '',
      letters: Array.from(layer?.querySelectorAll('[data-testid^="float-"][data-combo]') ?? []).map((b) => {
        const d = b.querySelector('[data-testid="float-disc"]')!
        const s = getComputedStyle(d)
        const box = r(d)
        return {
          l: b.getAttribute('data-testid')!.slice(6),
          letter: d.querySelector('svg[aria-label]')?.getAttribute('aria-label') ?? '',
          combo: Number(b.getAttribute('data-combo')),
          bg: s.backgroundColor,
          color: s.color,
          x: box.left + box.width / 2,
          y: box.top + box.height / 2,
          w: r(b).width,
          h: r(b).height,
          box: { left: box.left, top: box.top, right: box.right, bottom: box.bottom },
          hover: s.animationName,
          ring: !!b.querySelector('[data-testid="float-current"]') && b.getAttribute('data-current') === 'true',
        }
      }),
      slots: ['BALANCE', 'POROSITY', 'HEALTH'].map((t) => {
        const b = document.querySelector(`[data-testid="stamp-${t}"]`)!
        return { t, opacity: Number(getComputedStyle(b).opacity), top: r(b).top, bottom: r(b).bottom }
      }),
      done: { left: done.left, top: done.top, right: done.right, bottom: done.bottom },
    }
  })
type FloatLook = Awaited<ReturnType<typeof floatLook>>
type Rect = { left: number; top: number; right: number; bottom: number }
const meets = (a: Rect, b: Rect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
/** The camera's corner (ui/layout.ts) on the 1024 x 1366 screen. */
const CORNER_RECT = { left: CORNER.left, top: VIEWPORT.height - CORNER.bottom - CORNER.h, right: CORNER.left + CORNER.w, bottom: VIEWPORT.height - CORNER.bottom }

/**
 * Round 17 in both engines, one keypad visit (C22-L):
 * - each slot floats exactly its stamp's letters, Styrene on filled circles at least 88 px, every one of a stamp's
 *   letters on its own background, hovering (a few px up and down, never sideways) over the slots and clear of the
 *   button and the camera; the other slots dim; a tap away closes them, nothing stamped;
 * - a pick: the letter flies (the others take no tap meanwhile), the ink spreads, and the slot holds that letter in
 *   its colour; a re-pick (the current letter ringed) changes letter and colour, the current letter again changes
 *   nothing; the picks hold through the 처음으로 popup and on 내 컬's card and the stamp's page;
 * - reduced motion: no hover, no flight, the stamp at once.
 */
async function flowFloat() {
  for (const [engine, type] of [
    ['Chromium', chromium],
    ['WebKit', webkit],
  ] as const) {
    const dir = path.join(OUT, engine === 'WebKit' ? 'webkit' : 'chromium')
    const browser = await type.launch()
    openBrowsers.add(browser)
    try {
      const ctx = await browser.newContext(ctxOpts)
      const page = await ctx.newPage()
      page.on('pageerror', (e) => pageErrors.push(`${engine} letters: ${e}`))
      await page.clock.install({ time: WALK_DAY })
      await keypadLabel(page)
      const picks: Record<string, { letter: string; combo: number }> = {}
      for (const [kind, letter] of [['BAL', 'M'], ['POR', 'L'], ['HP', 'X']] as [StampKind, string][]) {
        const q = STAMP_QUESTIONS[kind]
        const want = q.options.map((o) => o.letter)
        await tap(page, `stamp-${q.title}`)
        await see(page, 'stamp-float')
        await sleep(600)
        const looks: FloatLook[] = []
        for (let i = 0; i < 4; i++) {
          looks.push(await floatLook(page))
          await sleep(450)
        }
        const a = looks[0]
        await snap(page, dir, `19-float-${kind}`)
        const bgs = a.letters.map((l) => COMBO_BG[l.combo])
        ok(
          `${engine} ${kind}: its slot floats exactly ${want.join(' ')}, each a filled circle (at least 88 px) in Styrene, in one of the combos, every one on its own background`,
          a.kind === kind && a.letters.map((l) => l.l).join() === want.join() && a.letters.every((l) => l.letter === l.l && l.w >= 88 && l.h >= 88 && l.bg === COMBO_RGB[l.combo]?.[0] && l.color === COMBO_RGB[l.combo]?.[1]) && new Set(bgs).size === want.length,
          JSON.stringify(a.letters.map((l) => `${l.l}:${l.combo}:${l.bg}`)),
        )
        const drift = want.map((_, i) => {
          const xs = looks.map((k) => k.letters[i].x)
          const ys = looks.map((k) => k.letters[i].y)
          return { dx: Math.max(...xs) - Math.min(...xs), dy: Math.max(...ys) - Math.min(...ys) }
        })
        ok(
          `${engine} ${kind}: the letters stay put, only hovering (sideways ≤ 1 px, up and down 1–10 px over 1.4 s)`,
          drift.every((d) => d.dx <= 1 && d.dy <= 10) && drift.some((d) => d.dy >= 1) && a.letters.every((l) => l.hover === 'bob'),
          JSON.stringify(drift.map((d) => `${d.dx.toFixed(1)}/${d.dy.toFixed(1)}`)),
        )
        const slot = a.slots.find((s) => s.t === q.title)!
        ok(
          `${engine} ${kind}: the letters float above the slots, on the screen, clear of [${(await tid(page, 'label-done').textContent())?.trim()}] and the camera`,
          looks.every((k) => k.letters.every((l) => l.box.bottom <= Math.min(...k.slots.map((s) => s.top)) && l.box.left >= 0 && l.box.right <= VIEWPORT.width && l.box.top >= 0 && !meets(l.box, k.done) && !meets(l.box, CORNER_RECT))),
          JSON.stringify(a.letters.map((l) => [l.l, Math.round(l.box.left), Math.round(l.box.top), Math.round(l.box.right), Math.round(l.box.bottom)])),
        )
        ok(
          `${engine} ${kind}: the other slots dim while they float`,
          slot.opacity === 1 && a.slots.filter((s) => s !== slot).every((s) => s.opacity < 0.5),
          JSON.stringify(a.slots.map((s) => `${s.t}:${s.opacity}`)),
        )
        const before = await slotsNow(page)
        await tapAway(page)
        ok(`${engine} ${kind}: a tap away closes them, nothing stamped`, (await slotsNow(page)).join() === before.join(), (await slotsNow(page)).join())

        // the pick
        await tap(page, `stamp-${q.title}`)
        await see(page, 'stamp-float')
        await sleep(600)
        const combo = a.letters.find((l) => l.l === letter)!.combo
        const other = want.find((l) => l !== letter)!
        const o = await centre(page, `float-${other}`)
        const p = await centre(page, `float-${letter}`)
        await settle()
        await page.mouse.click(p.x, p.y)
        await sleep(60)
        const flying = await page.evaluate(() => document.querySelector('[data-testid="stamp-float"]')?.getAttribute('data-flying') ?? '')
        await page.mouse.click(o.x, o.y) // in flight: ignored
        const ink = await page.waitForSelector('[data-testid="stamp-ink"]', { state: 'attached', timeout: 2000 }).then(() => true, () => false)
        await tid(page, 'stamp-float').waitFor({ state: 'detached', timeout: 5000 })
        const now = await slotsNow(page)
        const i = ['BAL', 'POR', 'HP'].indexOf(kind)
        ok(
          `${engine} ${kind}: ${letter} flies in (a tap on ${other} meanwhile does nothing), the ink spreads, the slot holds ${letter} in the colour it floated in`,
          flying === letter && ink && now[i] === `${letter}:${combo}` && now.every((s, j) => j === i || s === before[j]),
          JSON.stringify({ flying, ink, before, now }),
        )
        picks[kind] = { letter, combo }
      }
      await snap(page, dir, '19-float-stamped')

      // re-pick: the current letter ringed; itself again changes nothing; another letter re-stamps in its colour
      await tap(page, `stamp-${STAMP_QUESTIONS.BAL.title}`)
      await see(page, 'stamp-float')
      await sleep(600)
      const re = await floatLook(page)
      ok(`${engine}: a stamped slot floats its letters again, ${picks.BAL.letter} ringed`, re.letters.filter((l) => l.ring).map((l) => l.l).join() === picks.BAL.letter, JSON.stringify(re.letters.map((l) => `${l.l}:${l.ring}`)))
      const kept = await slotsNow(page)
      await tap(page, `float-${picks.BAL.letter}`)
      await tid(page, 'stamp-float').waitFor({ state: 'detached', timeout: 5000 })
      ok(`${engine}: tapping the stamp's own letter closes them, nothing changes`, (await slotsNow(page)).join() === kept.join())
      const d = await floatPick(page, 'BAL', 'D')
      const after = await slotsNow(page)
      ok(`${engine}: re-picking D changes BALANCE's letter and colour, the others stay`, after[0] === `D:${d}` && d !== String(picks.BAL.combo) && after.slice(1).join() === kept.slice(1).join(), `${kept} -> ${after}`)
      picks.BAL = { letter: 'D', combo: Number(d) }

      // they hold: through 처음으로's popup, onto 내 컬's card and the stamp's page
      await tap(page, 'home')
      await see(page, 'home-prompt', 5000)
      await tap(page, 'home-no')
      await tid(page, 'home-prompt').waitFor({ state: 'detached', timeout: 5000 })
      ok(`${engine}: the picks hold through 처음으로 [아니요]`, (await slotsNow(page)).join() === after.join())
      const slotBg = await page.evaluate(() => getComputedStyle(document.querySelector('[data-testid="stamp-BALANCE"]')!.children[1]).backgroundColor)
      await toMyCurl(page)
      const card = await page.evaluate(
        (live) =>
          ['BAL', 'POR', 'HP'].map((k) => {
            const s = document.querySelector(`${live} [data-testid="stamp-${k}"]`)
            return `${s?.querySelector('[data-testid="stamp-circle"] svg[aria-label]')?.getAttribute('aria-label') ?? ''}:${s?.getAttribute('data-combo') ?? ''}`
          }),
        LIVE,
      )
      ok(`${engine}: 내 컬's card has the same letters in the same colours`, card.join() === after.join(), `${after} / ${card}`)
      await openStamp(page, 'BAL')
      const pg = await stampPageLook(page)
      ok(`${engine}: BALANCE's page shows D in the label's colour`, pg.letter === 'D' && pg.head.bg === slotBg, `${pg.letter} ${pg.head.bg} / ${slotBg}`)

      // reduced motion: no hover, no flight, the stamp at once
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await keypadLabel(page)
      await tap(page, `stamp-${STAMP_QUESTIONS.POR.title}`)
      await see(page, 'stamp-float')
      await sleep(300)
      const calm = await floatLook(page)
      await settle()
      const n = await centre(page, 'float-N')
      await page.mouse.click(n.x, n.y)
      await sleep(80)
      const quick = { letter: await said(page, `stamp-letter-${STAMP_QUESTIONS.POR.title}`), flying: await page.evaluate(() => document.querySelector('[data-testid="stamp-float"]')?.getAttribute('data-flying') ?? 'gone') }
      await tid(page, 'stamp-float').waitFor({ state: 'detached', timeout: 3000 })
      ok(
        `${engine}: with reduced motion the letters hold still and a pick stamps at once (no flight)`,
        calm.letters.length === 3 && calm.letters.every((l) => l.hover === 'none') && quick.letter === 'N' && (quick.flying === '' || quick.flying === 'gone'),
        JSON.stringify({ hover: calm.letters.map((l) => l.hover), quick }),
      )
      await page.emulateMedia({ reducedMotion: 'no-preference' })
    } finally {
      openBrowsers.delete(browser)
      await browser.close()
    }
  }
}

// ---------- round 14 (owner, 12/06):읽을거리 and the article page as the owner's files lay them out ----------
const LIVE = '[data-testid="tab-page"][data-live="true"]'
const PINK = 'rgb(214, 140, 179)'

/** 읽을거리 (symbol_261126_1읽을거리.ai): 오늘의 한 편's card, the two-column gallery, titles in SD Choyang outlines, the fade. */
async function readingLook(page: Page, key: string) {
  await page.waitForFunction(() => Array.from(document.querySelectorAll<HTMLImageElement>('[data-testid="article-photo"]')).every((i) => i.complete), null, { timeout: 10_000 }).catch(() => {})
  const look = await page.evaluate((live) => {
    const root = document.querySelector(live)!
    const r = (e: Element) => e.getBoundingClientRect()
    const photos = Array.from(root.querySelectorAll<HTMLImageElement>('[data-testid="article-photo"]')).map((i) => {
      const a = r(i)
      const b = r(i.parentElement!)
      return {
        src: i.getAttribute('src'),
        w: i.naturalWidth,
        h: i.naturalHeight,
        covers: a.left <= b.left + 0.5 && a.top <= b.top + 0.5 && a.right >= b.right - 0.5 && a.bottom >= b.bottom - 0.5,
        ratio: Math.round((a.width / a.height) * 1000) / 1000,
      }
    })
    const tiles = Array.from(root.querySelectorAll<HTMLElement>('[data-testid^="article-article-"]')).map((t) => {
      const title = t.querySelector('[data-testid="tile-title"]')!
      const a = r(title)
      const b = r(t)
      return {
        id: t.dataset.article!,
        x: Math.round(b.left),
        w: Math.round(b.width),
        radius: getComputedStyle(t).borderTopLeftRadius,
        title: title.getAttribute('aria-label'),
        tag: title.tagName.toLowerCase(),
        inside: a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom,
      }
    })
    const hero = root.querySelector<HTMLElement>('[data-testid="today-article"]')!
    const fade = root.querySelector('[data-testid="page-fade"]')
    return {
      photos,
      tiles,
      hero: { id: hero.dataset.article, title: hero.querySelector('[data-testid="hero-title"]')?.getAttribute('aria-label'), box: [r(hero).left, r(hero).width, r(hero).height].map(Math.round) },
      fade: fade && { bottom: Math.round(innerHeight - r(fade).bottom), h: Math.round(r(fade).height), bg: getComputedStyle(fade).backgroundImage },
      text: root.querySelectorAll('[data-testid="tile-title"] text, [data-testid="hero-title"] text').length,
    }
  }, LIVE)
  ok(
    '읽을거리: 12 photos (오늘의 한 편 + 11 tiles), each loaded 1920×1080, never stretched (16:9), covering its box where the file puts it',
    look.photos.length === 12 &&
      look.photos.every((p) => p.w === 1920 && p.h === 1080 && p.covers && Math.abs(p.ratio - 16 / 9) < 0.02) &&
      new Set(look.photos.map((p) => p.src)).size === 12,
    JSON.stringify(look.photos.filter((p) => p.w !== 1920 || !p.covers || Math.abs(p.ratio - 16 / 9) >= 0.02).slice(0, 3)) + ` n=${look.photos.length}`,
  )
  const today = todaysArticle(key as never)
  const [left, right] = galleryColumns(articleList(key as never).map((a) => a.id))
  const col = (x: number) => look.tiles.filter((t) => t.x === x).map((t) => t.id)
  ok(
    "읽을거리: the file's gallery: two 420 px columns 72 px from the edges, alternately left and right in the file's order, 70.6 px corners",
    look.tiles.length === 11 && look.tiles.every((t) => t.w === 420 && t.radius === '70.6px') && col(72).join() === left.join() && col(532).join() === right.join(),
    JSON.stringify({ left: col(72), right: col(532), w: [...new Set(look.tiles.map((t) => t.w))], r: [...new Set(look.tiles.map((t) => t.radius))] }),
  )
  ok(
    '읽을거리: every title in SD Choyang outlines (svg, no text), as the file breaks it, inside its photo; 오늘의 한 편 the picked article in an 880 x 641 card',
    look.text === 0 &&
      look.tiles.every((t) => t.tag === 'svg' && t.inside && t.title === READING_LOOK[t.id].lines.join(' ')) &&
      look.hero.id === today.id &&
      look.hero.title === READING_LOOK[today.id].lines.join(' ') &&
      look.hero.box.join() === '72,880,641',
    JSON.stringify({ hero: look.hero, bad: look.tiles.filter((t) => t.tag !== 'svg' || !t.inside || t.title !== READING_LOOK[t.id].lines.join(' ')) }),
  )
  ok(
    '읽을거리: the gallery fades into the nav over the last 100 px above it (the file), to the burgundy page',
    !!look.fade && look.fade.bottom === 176 && look.fade.h === 100 && look.fade.bg.includes('rgb(79, 12, 40)'),
    JSON.stringify(look.fade),
  )
}

/** The article page (글 예시.ai and its scrolled state): the photo on top, ☰ 목록, the Choyang title, the blur with the scroll. */
async function articlePage(page: Page, dir: string, key: string) {
  const id = todaysArticle(key as never).id
  const dark = !!READING_LOOK[id].darkCorner
  await page.waitForFunction(() => Array.from(document.querySelectorAll<HTMLImageElement>('[data-testid="article-top-photo"]')).every((i) => i.complete), null, { timeout: 10_000 }).catch(() => {})
  const at = (y: number) =>
    page.evaluate(
      ({ live, y }) => {
        const root = document.querySelector(live)!
        const body = root.querySelector<HTMLElement>('[data-testid="tab-body"]')!
        body.scrollTop = y
        body.dispatchEvent(new Event('scroll'))
        const blur = root.querySelector<HTMLElement>('[data-testid="article-top-blur"]')!
        const head = root.querySelector<HTMLElement>('[data-testid="article-head"]')!
        return { y: body.scrollTop, blur: Number(getComputedStyle(blur).opacity), head: Number(getComputedStyle(head).opacity) }
      },
      { live: LIVE, y },
    )
  const page0 = await page.evaluate((live) => {
    const root = document.querySelector(live)!
    const r = (e: Element) => e.getBoundingClientRect()
    const photo = r(root.querySelector('[data-testid="article-top-photo"]')!)
    const back = r(root.querySelector('[data-testid="back"]')!)
    const title = root.querySelector('[data-testid="detail-title"]')!
    const p = root.querySelector('[data-testid="tab-body"] p')!
    return {
      photo: [photo.left, photo.top, photo.width, Math.round(photo.height)],
      back: { x: Math.round(back.left), h: Math.round(back.height), w: Math.round(back.width), text: root.querySelector('[data-testid="back"]')!.textContent },
      title: { tag: title.tagName.toLowerCase(), label: title.getAttribute('aria-label'), x: Math.round(r(title).left) },
      body: { size: getComputedStyle(p).fontSize, line: getComputedStyle(p).lineHeight, family: getComputedStyle(p).fontFamily, x: Math.round(r(p).left) },
      filter: getComputedStyle(root.querySelector('[data-testid="article-top-blur"]')!).filter,
      navOff: getComputedStyle(document.querySelector('[data-testid="tab-recipes"]')!).color,
      fade: !!root.querySelector('[data-testid="page-fade"]'),
    }
  }, LIVE)
  ok(
    '글 예시: the photo full width on top (1024 x 576, the whole frame), ☰ 목록 (a 96 px button) over it, the title in SD Choyang at x 75.5, the body Pyeojin 31.9/49.9 px, pink nav, the fade',
    page0.photo.join() === '0,0,1024,576' &&
      page0.back.h >= 88 &&
      page0.back.text === '목록' &&
      page0.title.tag === 'svg' &&
      page0.title.label === READING_LOOK[id].page.join(' ') &&
      Math.abs(page0.title.x - 75.5) <= 1 &&
      page0.body.size === '31.9px' &&
      page0.body.line === '49.9px' &&
      page0.body.family.startsWith('"Pyeojin Gothic"') &&
      page0.navOff === PINK &&
      page0.fade,
    JSON.stringify(page0),
  )
  const s0 = await at(0)
  const mid = await at(BLUR_RANGE / 2)
  const end = await at(BLUR_RANGE + 80)
  await sleep(200)
  await snap(page, dir, '12c-detail-reading-scrolled')
  const share = (y: number) => Math.min(1, y / HEAD_RANGE)
  ok(
    `글 예시 scrolled: the photo blurs with the scroll (a fixed ${BLUR_PX} px blur faded in by opacity) and the lemon header comes in behind 목록${dark ? ' (there from the start: the photo is dark at its corner)' : ''}`,
    page0.filter === `blur(${BLUR_PX}px)` &&
      s0.blur === 0 &&
      Math.abs(mid.blur - 0.5) < 0.02 &&
      end.blur === 1 &&
      Math.abs(s0.head - (dark ? 1 : 0)) < 0.02 &&
      Math.abs(mid.head - (dark ? 1 : share(mid.y))) < 0.02 &&
      end.head === 1,
    JSON.stringify({ s0, mid, end }),
  )
  // reduced motion: nothing follows the finger; past REDUCED_AT the scrolled look, before it the page as it opened
  await tap(page, 'back')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await tap(page, 'today-article')
  await sleep(400)
  const r1 = await at(REDUCED_AT - 20)
  const r2 = await at(REDUCED_AT + 20)
  await at(0)
  await tap(page, 'back')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await tap(page, 'today-article')
  await sleep(500)
  ok(
    `글 예시 with reduced motion: no blur or header before ${REDUCED_AT} px of scroll, the whole scrolled look after it`,
    r1.blur === 0 && r1.head === (dark ? 1 : 0) && r2.blur === 1 && r2.head === 1,
    JSON.stringify({ r1, r2 }),
  )
}

/** SD Choyang is licensed (owner, 12/06 round 14): outlines only. No font file of it, no @font-face, not even its name in the build. */
function distFonts() {
  const dist = path.join(ROOT, 'dist-ipad')
  const files: string[] = []
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) walk(path.join(d, e.name))
      else files.push(path.join(d, e.name))
    }
  }
  walk(dist)
  const rel = files.map((f) => path.relative(dist, f))
  const fonts = rel.filter((f) => /\.(otf|ttf|woff2?)$/i.test(f))
  const others = fonts.filter((f) => !/^(Sora|PyeojinGothic)-/.test(path.basename(f)))
  const named = rel.filter((f) => /choyang|sandoll|초양|70cc57fd12ae1087/i.test(f))
  const said = files
    .filter((f) => /\.(js|mjs|css|html|json|webmanifest|txt|svg|map)$/i.test(f))
    .filter((f) => /choyang|sandoll|초양/i.test(fs.readFileSync(f, 'utf8')))
    .map((f) => path.relative(dist, f))
  ok(
    `build: no SD Choyang in dist-ipad: its ${fonts.length} font files are Sora and Pyeojin only, and no file, @font-face or text names Choyang or Sandoll (outlines only)`,
    fonts.length > 0 && others.length === 0 && named.length === 0 && said.length === 0,
    JSON.stringify({ others, named, said }),
  )
}

async function walkVisit(page: Page, o: WalkOpts) {
  const { dir, key, full } = o
  const code = describe(key as never).code

  await see(page, 'screen-label')
  ok(`label shows ${code}`, (await said(page, 'label-code')) === code)
  await sleep(3000) // the strand draws itself in
  await snap(page, dir, '02-label-strand-end')

  const floated: string[] = []
  for (const { kind, letter } of STAMP_PICKS) {
    const title = STAMP_QUESTIONS[kind].title
    if (letter === 'P') {
      await tap(page, `stamp-${title}`)
      await see(page, 'stamp-float')
      await sleep(500)
      await snap(page, dir, '03-stamp-float')
      await tapAway(page)
      ok('stamp letters: a tap away closes them with no stamp', (await said(page, `stamp-letter-${title}`)) === '')
    }
    floated.push(await floatPick(page, kind, letter))
    ok(`stamp ${title} = ${letter}`, (await said(page, `stamp-letter-${title}`)) === letter)
  }
  await snap(page, dir, '04-label-stamped')
  const combos = await stampLook(page)
  ok('label: each stamp is in the colour its letter floated in', combos.join() === floated.join(), `${floated} -> ${combos}`)
  await labelGap(page, 'iPad full screen')
  // a Safari tab's toolbars leave less height: the silhouette gives way, the gap holds
  await page.setViewportSize({ width: VIEWPORT.width, height: SAFARI_TAB_H })
  await sleep(300)
  await labelGap(page, `a Safari tab, ${SAFARI_TAB_H} px tall`)
  await page.setViewportSize(VIEWPORT)
  await sleep(300)
  ok('label: the RECIPE FOR line is gone', (await tid(page, 'label-recipe-for').count()) === 0)
  ok('label: 처음으로 alone is burgundy', (await styleOf(page, '[data-testid="home"]')).color === BURGUNDY)
  // picking again: the stamp takes the new letter's colour; back to the first letter, its first colour (the letters
  // keep their colours for the visit); the other stamps never change
  const e = await floatPick(page, 'BAL', 'E')
  const mid = await page.evaluate(() => ['BALANCE', 'POROSITY', 'HEALTH'].map((t) => document.querySelector(`[data-testid="stamp-${t}"]`)?.getAttribute('data-combo') ?? ''))
  await floatPick(page, 'BAL', 'P')
  const again = await page.evaluate(() => ['BALANCE', 'POROSITY', 'HEALTH'].map((t) => document.querySelector(`[data-testid="stamp-${t}"]`)?.getAttribute('data-combo') ?? ''))
  ok(
    "label: picking a stamp again takes the new letter's colour, the first letter brings its colour back, the others stay",
    mid.join() === [e, combos[1], combos[2]].join() && e !== combos[0] && again.join() === combos.join(),
    `${combos} -> ${mid} -> ${again}`,
  )
  await homeAsks(page, dir, 'label', '04b-home-prompt-label')
  ok('[다 골랐어요] shown once a stamp is chosen', ((await tid(page, 'label-done').textContent()) ?? '').includes('다 골랐어요'))
  await tap(page, 'label-done')

  await see(page, 'screen-recipe')
  await sleep(600)
  await snap(page, dir, '05-recipe-top')
  ok('recipe: 처음으로 alone is burgundy', (await styleOf(page, '[data-testid="home"]')).color === BURGUNDY)
  // a visit starts with its first SEED_OWNED products checked (the demo's examples): their cards say 내 제품
  const seeded = await page.locator('[data-testid="recipe-scroll"] [data-testid="mine"]').count()
  const firstMine = await page.locator('[data-testid="recipe-step-1"] [data-testid="mine"]').count()
  ok(`recipe: the ${SEED_OWNED} example products are marked 내 제품, from the first step`, seeded === SEED_OWNED && firstMine === 1, `${seeded} marked`)
  const scroll = tid(page, 'recipe-scroll')
  const dims = await scroll.evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight }))
  ok('recipe has steps and a summary', (await tid(page, 'recipe-summary').isVisible()) && (await page.locator('[data-testid^="recipe-step-"]').count()) > 0)
  // the 첫레시피 file (owner, 12/06 round 9): RECIPE FOR C22 centred with the code on the highlighter; the strand off
  // both edges (round 10); CHEF'S TIP and its highlighter lines; one column (numbers at 67, text at 112, boxes 106–918); the
  // list fades out at the bottom; [레시피 시작 ›] burgundy at the right end of the nav's band, [앱 둘러보기] light
  // periwinkle before it, both centred on 처음으로, which has the first column
  const look = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement)
    const q = (sel: string) => document.querySelector(sel) as HTMLElement
    const box = (e: Element | null) => {
      const r = e!.getBoundingClientRect()
      return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) }
    }
    const head = q('[data-testid="recipe-head"]')
    const summary = q('[data-testid="recipe-summary"]')
    const btn = (id: string) => {
      const e = q(`[data-testid="${id}"]`)
      return { bg: getComputedStyle(e).backgroundColor, color: getComputedStyle(e).color, text: (e.textContent ?? '').trim(), ...box(e) }
    }
    const home = q('[data-testid="home"]')
    const homeInk = box(home.querySelector('svg')).t
    const homeLabel = box(home.lastElementChild).b
    const step = q('[data-testid="recipe-step-1"]')
    return {
      head: Array.from(head.querySelectorAll('[aria-label]')).map((e) => e.getAttribute('aria-label')).join(' '),
      headMid: Math.round((box(head.querySelector('svg')).l + box(q('[data-testid="recipe-code"]')).r) / 2),
      codeSize: getComputedStyle(q('[data-testid="recipe-code"]')).fontSize,
      headline: root.getPropertyValue('--text-headline').trim(),
      mark: getComputedStyle(q('[data-testid="recipe-code-mark"]')).backgroundColor,
      strand: box(q('[data-testid="curl-strand"]')),
      tip: summary.querySelector('[aria-label]')?.getAttribute('aria-label') ?? '',
      summaryBg: getComputedStyle(summary).backgroundColor,
      marks: Array.from(summary.querySelectorAll('p > span')).map((s) => getComputedStyle(s).backgroundColor),
      card: getComputedStyle(q('[data-testid="recipe-scroll"] .bg-obj')).backgroundColor,
      cards: Array.from(document.querySelectorAll('[data-testid="recipe-scroll"] [data-testid^="recipe-step-"] .bg-obj')).map((e) => [box(e).l, box(e).r].join('-')),
      lines: Array.from(step.children[1].children).map((e) => box(e).l),
      number: box(step.querySelector('svg')).l,
      tips: q('[data-testid="recipe-tips"]') ? getComputedStyle(q('[data-testid="recipe-tips"]')).backgroundColor : null,
      fades: ['top', 'bottom'].map((f) => q(`[data-testid="recipe-fade-${f}"]`).getAttribute('data-on')).join(),
      steps: btn('recipe-steps'),
      done: btn('recipe-done'),
      home: { ...box(home), mid: Math.round((homeInk + homeLabel) / 2) },
    }
  })
  ok(
    'recipe: RECIPE FOR C22, centred, at the headline size, the code on the light periwinkle highlighter (the 첫레시피 file)',
    look.head === `RECIPE FOR ${code}` && Math.abs(look.headMid - 512) <= 2 && look.codeSize === look.headline && look.mark === LIGHT_PERIWINKLE,
    JSON.stringify([look.head, look.headMid, look.codeSize, look.mark]),
  )
  const recipeBleed = await strandBleeds(page, '[data-testid="screen-recipe"]')
  ok("recipe: the strand's ends are off both edges of the screen, its run on the file's line (round 10)", recipeBleed.ok, recipeBleed.detail)
  ok(
    "recipe: CHEF'S TIP with its lines on the light periwinkle highlighter, no box",
    look.tip === 'CHEF’S TIP' && look.summaryBg === 'rgba(0, 0, 0, 0)' && look.marks.length === 2 && look.marks.every((m) => m === LIGHT_PERIWINKLE),
    JSON.stringify([look.tip, look.marks]),
  )
  ok(
    'recipe: one column: step numbers at 67 px, lines at 112 px, every product box from 106 to 918 px',
    Math.abs(look.number - 67) <= 1 && look.lines.every((l) => l === 112) && look.cards.length > 0 && look.cards.every((c) => c === '106-918'),
    JSON.stringify([look.number, look.lines, look.cards]),
  )
  ok('recipe: the product boxes (and the tips) are light lavender', look.card === LIGHT_LAVENDER && (look.tips === null || look.tips === LIGHT_LAVENDER), `${look.card} ${look.tips}`)
  ok('recipe: at the top the list fades out at the bottom only', look.fades === 'false,true', look.fades)
  ok(
    'recipe: [레시피 시작 ›] burgundy at the right end (54 px in), [앱 둘러보기] light periwinkle before it, both 104 px and centred on 처음으로, which has the first column',
    look.steps.bg === BURGUNDY && look.steps.text === '레시피 시작' && look.steps.r === 970 && look.steps.b - look.steps.t === 104 &&
      look.done.bg === LIGHT_PERIWINKLE && look.done.color === BURGUNDY && look.done.text === '앱 둘러보기' && look.done.r < look.steps.l && look.done.t === look.steps.t &&
      Math.abs((look.steps.t + look.steps.b) / 2 - look.home.mid) <= 3 && look.home.r <= 220,
    JSON.stringify([look.steps, look.done, look.home]),
  )
  const slots = await page
    .locator('[data-testid="recipe-scroll"] [data-testid="product-photo"], [data-testid="recipe-scroll"] [data-testid="product-texture"]')
    .evaluateAll((els) => els.map((e) => `${e.getAttribute('data-testid')} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`))
  ok('recipe: every product shows a photo or a texture card, all in the same 132x132 slot', slots.length > 0 && slots.every((x) => x.endsWith(' 132x132')), slots.join(', '))
  if (dims.sh > dims.ch + 40) {
    await scroll.evaluate((el) => (el.scrollTop = (el.scrollHeight - el.clientHeight) / 2))
  } else notes.push(`${o.tag}: the recipe list fits on screen (${dims.sh} <= ${dims.ch}), so the strand cannot be shown mid-draw`)
  await sleep(500)
  await snap(page, dir, '06-recipe-mid')
  if (dims.sh > dims.ch + 40) {
    const fades = await page.evaluate(() => ['top', 'bottom'].map((f) => document.querySelector(`[data-testid="recipe-fade-${f}"]`)!.getAttribute('data-on')).join())
    ok('recipe: scrolled halfway, the list fades out at the top and the bottom', fades === 'true,true', fades)
  }

  // Steps (the pager over the visitor's own recipe)
  await tap(page, 'recipe-steps')
  await see(page, 'screen-steps')
  const count0 = (await said(page, 'steps-count'))
  ok('steps start at 1/N', /^1\/\d+$/.test(count0), count0)
  await sleep(500)
  await snap(page, dir, '07-steps')
  const stepsBleed = await strandBleeds(page, '[data-testid="screen-steps"]')
  ok("steps: the strand's ends are off both edges of the screen, at the Recipe screen's place (round 10)", stepsBleed.ok, stepsBleed.detail)
  const s0 = await stepsLook(page)
  ok(
    'steps: the English step name in outlines at the headline size, its Korean name under it (25 px, 18 px down), the lines at 1.5 a little further (round 10)',
    s0.title === 'CLEANSE' && s0.titleTag === 'svg' && s0.titleSize === s0.headline && s0.ko === '세정' && s0.koSize === s0.sub && s0.koGap === 18 &&
      s0.lineHeight === 1.5 && (s0.linesGap ?? 0) > 30,
    JSON.stringify(s0),
  )
  ok(
    'steps: the count small (caption) and centred at the bottom, level with [다음 ›] on the right; no [‹ 이전] on step 1 (round 10)',
    s0.countSize === s0.caption && Math.abs((s0.countBox!.l + s0.countBox!.r) / 2 - 512) <= 1 && s0.countBox!.b > 1190 &&
      Math.abs((s0.countBox!.t + s0.countBox!.b) / 2 - (s0.next.t! + s0.next.b!) / 2) <= 3 && s0.next.r === 970 && s0.next.text === '다음' && s0.prev === null,
    JSON.stringify([s0.countSize, s0.countBox, s0.next, s0.prev]),
  )
  if (full) {
    await tap(page, 'steps-next')
    const count1 = (await said(page, 'steps-count'))
    ok('[다음] moves to step 2', count1.startsWith('2/'), count1)
    await snap(page, dir, '07b-steps-2')
    const s1 = await stepsLook(page)
    ok('steps: [‹ 이전] light (no box) on the left from step 2', s1.prev !== null && s1.prev.l < 100 && (await styleOf(page, '[data-testid="steps-prev"]')).bg === 'rgba(0, 0, 0, 0)', JSON.stringify(s1.prev))
    await tap(page, 'steps-prev')
    ok('[이전] goes back to step 1', (await said(page, 'steps-count')) === count0)
    // the gestures (owner, 12/06 round 10): a swipe left / right, a tap on the right / left third
    await swipeX(page, -1)
    const afterLeft = await said(page, 'steps-count')
    await swipeX(page, 1)
    const afterRight = await said(page, 'steps-count')
    await swipeX(page, 1)
    const beforeFirst = await said(page, 'steps-count')
    ok('steps: a swipe left turns to the next step, a swipe right back; none before the first', afterLeft.startsWith('2/') && afterRight === count0 && beforeFirst === count0, [afterLeft, afterRight, beforeFirst].join(' '))
    await tapPager(page, 0.85)
    const afterRightThird = await said(page, 'steps-count')
    await tapPager(page, 0.5)
    const afterMiddle = await said(page, 'steps-count')
    await tapPager(page, 0.15)
    const afterLeftThird = await said(page, 'steps-count')
    await tapPager(page, 0.15)
    const leftOnFirst = await said(page, 'steps-count')
    ok(
      'steps: a tap on the right third turns on, on the left third back, the middle nothing; none before the first',
      afterRightThird.startsWith('2/') && afterMiddle === afterRightThird && afterLeftThird === count0 && leftOnFirst === count0,
      [afterRightThird, afterMiddle, afterLeftThird, leftOnFirst].join(' '),
    )
    const product = tid(page, 'steps-product')
    if ((await product.count()) === 0) ok('steps: step 1 shows its product box', false)
    else {
      const pb = (await product.boundingBox())!
      await settle()
      await page.mouse.click(pb.x + pb.width * 0.9, pb.y + pb.height / 2) // in the right third, on the box
      await sleep(300)
      ok("steps: a tap on the product box (even in the right third) doesn't turn the page", (await said(page, 'steps-count')) === count0, await said(page, 'steps-count'))
    }
  }
  // [닫기] is gone: the stamp picker's × at the top right, and a swipe down (owner, 12/05 round 7)
  const x = await stepsX(page)
  ok('steps: no [닫기] by [다음]; an 88 px × at the top right (Pyeojin Gothic Bold, burgundy, 닫기)', x.ok, x.detail)
  if (full) {
    const count = await said(page, 'steps-count')
    const short = await swipeSteps(page, 'steps-x', 0.12)
    ok(
      'steps: a short drag down (even from the ×) follows the finger, springs back, and is no tap',
      short.mid > 50 && short.open && short.after === '' && (await said(page, 'steps-count')) === count,
      JSON.stringify(short),
    )
  }
  await tap(page, 'steps-x')
  await tid(page, 'screen-steps').waitFor({ state: 'detached', timeout: 5000 })
  ok('[×] closes the steps and returns to the recipe', await visible(page, 'screen-recipe'))
  if (full) {
    await tap(page, 'recipe-steps')
    await see(page, 'screen-steps')
    const long = await swipeSteps(page, 'steps-title', 0.4)
    ok('steps: swiped down past a quarter of the sheet, it slides away and closes, back on the recipe', long.mid > 200 && !long.open && (await visible(page, 'screen-recipe')), JSON.stringify(long))
  }

  if (full) {
    // the label flow's last step: [다음] is [앱 둘러보기 ›], straight into the app (owner, 12/06 round 10)
    await tap(page, 'recipe-steps')
    await see(page, 'screen-steps')
    // the strand rests on a whole loop on every step (owner, 12/06 round 11)
    const rests = [await strandRest(page)]
    for (let k = 0; k < 8 && (await stepsLook(page)).next.text === '다음'; k++) {
      await tap(page, 'steps-next')
      rests.push(await strandRest(page))
    }
    const end = await stepsLook(page)
    const whole = wholeLoops(rests, rests.length)
    ok(`steps (from the Recipe screen): the strand rests at the end of a whole loop on every step, the last on the last one on screen (${whole.detail})`, whole.ok && rests[rests.length - 1].count === end.count, whole.detail)
    // two fast [이전]s and a [다음] while it glides: it turns smoothly and still rests on a loop's end
    const steps = rests.length
    const glide = page.evaluate(
      () =>
        new Promise<number[]>((done) => {
          const svg = () => document.querySelector('[data-testid="screen-steps"] [data-testid="curl-strand"]')!
          const seq: number[] = []
          const t0 = performance.now()
          const f = () => {
            seq.push(Number(svg().getAttribute('data-loops')))
            if (performance.now() - t0 < 1500) requestAnimationFrame(f)
            else done(seq)
          }
          requestAnimationFrame(f)
        }),
    )
    await settle()
    await tid(page, 'steps-prev').click()
    await sleep(120)
    await tid(page, 'steps-prev').click()
    await sleep(160)
    await tid(page, 'steps-next').click()
    const seq = await glide
    const back = await strandRest(page)
    let jump = 0
    for (let j = 1; j < seq.length; j++) jump = Math.max(jump, Math.abs(seq[j] - seq[j - 1]))
    const want = stepLoops(steps - 2, steps, STRAND_LOOPS[back.strand].visible)
    ok(
      `steps: two fast [이전]s and a [다음] mid-glide turn the strand smoothly (at most ${jump.toFixed(2)} loops a frame) and it rests on loop ${want}'s end`,
      jump <= 0.5 && !back.pen && back.loops === want && back.front === STRANDS[back.strand].loops[want - 1].x1 && back.count === `${steps - 1}/${steps}`,
      JSON.stringify([back, want, jump]),
    )
    await tap(page, 'steps-next')
    await strandRest(page)
    await swipeX(page, -1)
    await tapPager(page, 0.85)
    const stays = await said(page, 'steps-count')
    await snap(page, dir, '07c-steps-last')
    ok(
      "steps (from the Recipe screen): the last step's [다음] reads [앱 둘러보기 ›], never disabled; a swipe left or a right-third tap stays put",
      /^(\d+)\/\1$/.test(end.count) && end.next.text === '앱 둘러보기' && stays === end.count && (await tid(page, 'steps-next').evaluate((e) => getComputedStyle(e).opacity)) === '1',
      JSON.stringify([end.count, end.next, stays]),
    )
    await tap(page, 'steps-next')
    await tid(page, 'screen-steps').waitFor({ state: 'detached', timeout: 5000 })
    await see(page, 'screen-tabs')
    ok('steps: [앱 둘러보기] lands on the tabs, on 오늘', (await visible(page, 'today-panel')) && !(await visible(page, 'screen-recipe')))
  } else await tap(page, 'recipe-done')
  await see(page, 'screen-tabs')
  await sleep(400)
  await snap(page, dir, '08-tab-today')
  if (full) {
    // 오늘 without the hero's box, all of it at a glance above the nav (owner, 12/06 round 10)
    const fits = async () =>
      page.evaluate(() => {
        const q = (sel: string) => document.querySelector(sel) as HTMLElement
        const body = q('[data-testid="tab-body"]')
        const nav = q('[data-testid="bottom-nav"]').getBoundingClientRect().top
        const legend = q('[data-testid="care-legend"]').getBoundingClientRect().bottom
        return {
          vh: innerHeight,
          sh: body.scrollHeight,
          ch: body.clientHeight,
          legend: Math.round(legend),
          nav: Math.round(nav),
          box: getComputedStyle(q('[data-testid="today-panel"]')).backgroundColor,
          mark: q('[data-testid="wash-day-mark"]').getAttribute('fill'),
          markColor: getComputedStyle(q('[data-testid="wash-day-mark"]')).fill,
          start: (() => {
            const b = q('[data-testid="start-recipe"]').getBoundingClientRect()
            return { r: Math.round(b.right), h: Math.round(b.height) }
          })(),
        }
      })
    const f1366 = await fits()
    ok(
      "오늘: no box behind TODAY IS WASH DAY! (its highlighter light periwinkle), [레시피 시작 ›] 42 px from the right edge, and everything fits above the nav at 1366 (round 10)",
      f1366.box === 'rgba(0, 0, 0, 0)' && f1366.markColor === LIGHT_PERIWINKLE && f1366.start.r === 982 && f1366.start.h === 104 && f1366.sh <= f1366.ch && f1366.legend <= f1366.nav,
      JSON.stringify(f1366),
    )
    await page.setViewportSize({ width: 1024, height: 1256 })
    await sleep(400)
    const f1256 = await fits()
    await snap(page, dir, '08b-tab-today-1256')
    await page.setViewportSize({ width: 1024, height: 1366 })
    await sleep(400)
    ok("오늘: everything fits above the nav in Safari's height too (1256)", f1256.vh === 1256 && f1256.sh <= f1256.ch && f1256.legend <= f1256.nav, JSON.stringify(f1256))
    if (o.motion) await tabMotion(page, dir)
  }

  const tabs = full ? (['today', 'recipes', 'reading', 'mycurl'] as const) : (['mycurl'] as const)
  for (const t of tabs) {
    await tap(page, `tab-${t}`)
    await sleep(500)
    if (t !== 'today') await snap(page, dir, t === 'mycurl' ? '11-tab-mycurl' : `${t === 'recipes' ? '09' : '10'}-tab-${t}`)
    // the wordmark is 오늘's only (owner, 12/06 round 14): the other tabs start where it was, their first heading's top at 71
    const head = await page.evaluate(() => {
      const live = document.querySelector('[data-testid="tab-page"][data-live="true"]')!
      const h = live.querySelector('h2 svg')
      return { marks: live.querySelectorAll('[data-testid="wordmark"]').length, top: h ? Math.round(h.getBoundingClientRect().top) : null }
    })
    ok(
      t === 'today' ? '오늘: the C and CURLOWN wordmark at the top (the staff hold)' : `${t}: no wordmark; the first heading moved up into its place (top ${head.top} px)`,
      t === 'today' ? head.marks === 1 : head.marks === 0 && head.top !== null && Math.abs(head.top - 71) <= 1,
      JSON.stringify(head),
    )
    if (t === 'reading') {
      await readingLook(page, key)
      const body = '[data-testid="tab-page"][data-live="true"] [data-testid="tab-body"]'
      await page.evaluate((s) => (document.querySelector(s)!.scrollTop = 1000), body)
      await sleep(300)
      await snap(page, dir, '10b-tab-reading-gallery')
      await page.evaluate((s) => (document.querySelector(s)!.scrollTop = 0), body)
      await sleep(200)
    }
    if (t === 'mycurl') {
      ok('내 컬: card, stamps and 케어 수첩 are shown', (await visible(page, 'curl-card')) && (await visible(page, 'stamps')) && (await visible(page, 'care-book')))
      ok('내 컬 shows the code', (await said(page, 'curl-code')) === code)
      const card = await page.evaluate(() => ['BAL', 'POR', 'HP'].map((k) => document.querySelector(`[data-testid="stamp-${k}"]`)?.getAttribute('data-combo') ?? ''))
      ok("내 컬: the card's stamps have the label's colours", card.join() === combos.join(), `${combos} / ${card}`)
      const order = await page.evaluate(() =>
        ['BAL', 'POR', 'HP'].map((k) => {
          const [title, disc, name] = Array.from(document.querySelector(`[data-testid="stamp-${k}"]`)!.children).map((e) => e.getBoundingClientRect())
          return title.bottom <= disc.top && disc.bottom <= name.top
        }),
      )
      ok('내 컬: BALANCE / POROSITY / HEALTH above their circles, as on the label; the stamp names under them (round 6)', order.every(Boolean), JSON.stringify(order))
      const boxes = {
        card: (await styleOf(page, '[data-testid="curl-card"]')).bg,
        book: (await styleOf(page, '[data-testid="care-book"]')).bg,
        shelf: (await styleOf(page, '[data-testid^="shelf-"] button')).bg,
      }
      ok("내 컬: the card, 케어 수첩 and the shelf's products are the light lemon #FFFEF5", Object.values(boxes).every((b) => b === LEMON_PAGE), JSON.stringify(boxes))
      ok('tabs: 처음으로 is in the soft colour among the tabs', (await styleOf(page, '[data-testid="home"]')).color !== BURGUNDY)
      // the nav, a little smaller (owner, 12/06 round 9): 25 px labels, 0.88 of the file's icons; each item still a
      // 195 x 176 touch area
      const nav = await page.evaluate(() =>
        Array.from(document.querySelectorAll('[data-testid="bottom-nav"] button')).map((b) => {
          const r = b.getBoundingClientRect()
          const icon = b.querySelector('svg')!.getBoundingClientRect()
          return { w: Math.round(r.width), h: Math.round(r.height), label: getComputedStyle(b.lastElementChild!).fontSize, icon: Math.round(icon.height) }
        }),
      )
      ok(
        'nav: labels 25 px, icons 40–52 px tall (0.88 of the file), every item 195 x 176',
        nav.length === 5 && nav.every((n) => n.w === 195 && n.h === 176 && n.label === '25px' && n.icon >= 40 && n.icon <= 52),
        JSON.stringify(nav),
      )
    }
    if (!full) continue
    // one detail per tab
    const target =
      t === 'today'
        ? page.locator('[data-testid^="mood-"]').first()
        : t === 'recipes'
          ? page.locator('[data-testid^="recipe-"]').first()
          : t === 'reading'
            ? page.locator('[data-testid="today-article"]').first()
            : page.locator('[data-testid^="shelf-"] button').first()
    if ((await target.count()) === 0) {
      ok(`tab ${t}: has an item to open for its detail`, false, 'nothing to open')
      continue
    }
    await settle()
    await target.click()
    await sleep(t === 'today' ? 1100 : 500) // a mood circle grows over the screen first (round 13)
    const shown = t === 'mycurl' ? await visible(page, 'product-card') : await visible(page, 'detail-title')
    ok(`tab ${t}: a detail opens`, shown)
    await snap(page, dir, `12-detail-${t}`)
    const detailMarks = await page.locator('[data-testid="tab-page"][data-live="true"] [data-testid="wordmark"]').count()
    ok(`tab ${t}: no wordmark on its detail page (round 14)`, detailMarks === 0, String(detailMarks))
    if (t === 'reading') await articlePage(page, dir, key)
    if (t === 'today') {
      // a library recipe's steps (the mood's recipe): named steps, and the last one's [나가기] returns to the recipe
      const title = await textOf(page, 'detail-title')
      await tap(page, 'steps-btn')
      await see(page, 'screen-steps')
      const first = await stepsLook(page)
      const rests = [await strandRest(page)]
      for (let k = 0; k < 8 && (await stepsLook(page)).next.text === '다음'; k++) {
        await tap(page, 'steps-next')
        rests.push(await strandRest(page))
      }
      const end = await stepsLook(page)
      const whole = wholeLoops(rests, rests.length)
      ok(`steps (a library recipe): the strand rests at the end of a whole loop on every step (${whole.detail})`, whole.ok, whole.detail)
      await swipeX(page, -1)
      const stays = await said(page, 'steps-count')
      await snap(page, dir, '12b-steps-library-last')
      ok(
        "steps (a library recipe): named in outlines from step 1, and the last step's [다음] reads [나가기]; a swipe left stays put (round 10)",
        first.titleTag === 'svg' && /^[A-Z -]+$/.test(first.title) && first.ko.length > 0 && end.next.text === '나가기' && stays === end.count,
        JSON.stringify([first.title, first.ko, end.count, end.title, end.next, stays]),
      )
      await tap(page, 'steps-next')
      await tid(page, 'screen-steps').waitFor({ state: 'detached', timeout: 5000 })
      ok('steps: [나가기] returns to the recipe it was opened from', (await visible(page, 'detail-title')) && (await textOf(page, 'detail-title')) === title, title)
    }
    await tap(page, 'back')
    await sleep(300)
    ok(`tab ${t}: [back] returns to the tab`, !(await visible(page, 'back')))
    if (t === 'mycurl') {
      // most products have no photo: their detail shows the texture card in the photo's place (F2)
      const bare = page.locator('[data-testid^="shelf-"] button:has([data-testid="product-texture"])').first()
      if ((await bare.count()) === 0) notes.push(`${o.tag}: every product on this shelf has a photo, so no texture-card detail was shown`)
      else {
        await settle()
        await bare.click()
        await sleep(500)
        ok('내 컬: a product with no photo opens with its texture card', await visible(page, 'product-texture'))
        await snap(page, dir, '12-detail-mycurl-texture')
        await tap(page, 'back')
        await sleep(300)
      }
    }
  }
  if (o.owned) await calendarWalk(page, dir)
  if (o.owned) await ownedWalk(page, dir)

  await homeAsks(page, dir, 'tab', '12b-home-prompt-tab')
  // [네]: straight back to idle, no goodbye (owner, 12/06 round 13: no 또 만나요); the visit's screen fades out over it
  await page.evaluate(() => {
    const w = window as unknown as { __home: { ending: boolean; on?: number; off?: number; idle?: number } }
    w.__home = { ending: false }
    const mo = new MutationObserver(() => {
      const h = w.__home
      if (document.querySelector('[data-testid="screen-ending"]')) h.ending = true
      const l = document.querySelector('[data-testid="leaving"]')
      if (l && h.on === undefined) h.on = performance.now()
      if (document.querySelector('[data-testid="screen-idle"]') && h.idle === undefined) h.idle = performance.now()
      if (!l && h.on !== undefined && h.off === undefined) h.off = performance.now()
    })
    mo.observe(document.body, { childList: true, subtree: true })
  })
  await goHome(page)
  await see(page, 'screen-idle', 2000)
  await tid(page, 'leaving').waitFor({ state: 'detached', timeout: 3000 })
  const home = await page.evaluate(() => (window as unknown as { __home: { ending: boolean; on?: number; off?: number; idle?: number } }).__home)
  const fade = Math.round((home.off ?? 0) - (home.on ?? 0))
  ok(
    `처음으로 → [네]: straight to idle, no goodbye screen (no 또 만나요); idle is there at once under the visit's screen, which fades out (${fade} ms; round 13)`,
    !home.ending && home.on !== undefined && home.idle !== undefined && Math.abs(home.idle - home.on) < 50 && fade >= 350 && fade <= 800,
    JSON.stringify(home),
  )
  await snap(page, dir, '13-home-idle')
  void code
}

/**
 * 가지고 있어요 (owner, 12/05 round 3). On a tab. The visit's example products show in a library recipe's 재료 as
 * 내 제품; unchecking one turns its row back into the recommendation; checking another product on 내 재료함 puts it in
 * the recipe's row and in the visitor's own steps. Ends on the 레시피 tab.
 */
async function ownedWalk(page: Page, dir: string) {
  const row = (type: string) => tid(page, `ingredient-${type}`)
  const rowState = async (type: string) => ({
    owned: (await row(type).getAttribute('data-owned')) === 'true',
    product: (await row(type).getAttribute('data-product')) ?? '',
    text: ((await row(type).textContent()) ?? '').replace(/\s+/g, ' '),
  })
  const toggle = async () => ({
    checked: (await tid(page, 'own-toggle').getAttribute('aria-checked')) === 'true',
    note: ((await tid(page, 'own-note').textContent()) ?? '').trim(),
  })
  const openDeep = async () => {
    await tap(page, 'tab-recipes')
    await see(page, 'recipe-deep')
    await tap(page, 'recipe-deep')
    await see(page, 'ingredients')
  }

  await openDeep()
  const c0 = await rowState('cleanser')
  const l0 = await rowState('leaveIn')
  ok('재료: the example cleanser is marked 내 제품, the leave-in is a recommendation (추천)', c0.owned && c0.text.includes('내 제품') && !l0.owned && l0.text.includes('추천'), `${c0.text} | ${l0.text}`)
  await snap(page, dir, '15-recipe-detail-examples')

  await tap(page, 'ingredient-cleanser')
  await see(page, 'product-card')
  const t0 = await toggle()
  ok('a 재료 row opens its product, already checked, with its note', t0.checked && t0.note === '레시피 재료에 넣었어요', JSON.stringify(t0))
  await tap(page, 'own-toggle')
  const t1 = await toggle()
  ok('[가지고 있어요] unchecks it (role checkbox, aria-checked false, no note)', !t1.checked && t1.note === '', JSON.stringify(t1))
  await snap(page, dir, '16-product-unchecked')
  await tap(page, 'back')
  await see(page, 'ingredients')
  ok('[← 뒤로] from a 재료 product returns to the recipe, not the tab', await visible(page, 'detail-title'))
  const c1 = await rowState('cleanser')
  ok('unchecked: the cleanser row falls back to its recommendation', !c1.owned && c1.text.includes('추천') && c1.product !== '', c1.text)

  // check another leave-in on 내 재료함
  await tap(page, 'tab-mycurl')
  await see(page, 'shelf-leavein')
  const boxes = await page
    .locator('[data-testid="shelf-leavein"] [role="checkbox"]')
    .evaluateAll((els) => els.map((e) => ({ id: (e.getAttribute('data-testid') ?? '').replace(/^own-/, ''), checked: e.getAttribute('aria-checked') === 'true' })))
  const pick = boxes.find((b) => !b.checked && b.id !== l0.product)
  if (!pick) {
    ok('내 재료함: a second leave-in to check', false, JSON.stringify(boxes))
    return
  }
  const box = tid(page, `own-${pick.id}`)
  await box.scrollIntoViewIfNeeded()
  await settle()
  await box.click()
  ok('내 재료함: [가지고 있어요] beside a product checks it', (await box.getAttribute('aria-checked')) === 'true')
  await sleep(300)
  await snap(page, dir, '17-shelf-checked')
  await settle()
  await box.locator('xpath=..').locator('button').first().click()
  await see(page, 'product-card')
  const t2 = await toggle()
  ok('its product page shows it checked, with 레시피 재료에 넣었어요', t2.checked && t2.note === '레시피 재료에 넣었어요', JSON.stringify(t2))
  await snap(page, dir, '18-product-checked')
  await tap(page, 'back')

  await openDeep()
  const l1 = await rowState('leaveIn')
  ok('checked: the recipe\'s leave-in row shows that product as 내 제품', l1.owned && l1.product === pick.id && l1.text.includes('내 제품'), l1.text)
  await snap(page, dir, '19-recipe-detail-checked')

  // the visitor's own recipe uses it too: the steps pager's 리브인 step (today's day on the calendar opens it)
  await tap(page, 'back')
  await tap(page, (await page.locator('[data-testid^="cal-"][data-today]').getAttribute('data-testid')) ?? 'cal-today-missing')
  await tap(page, 'day-recipe')
  await see(page, 'screen-steps')
  await tap(page, 'steps-next')
  await tap(page, 'steps-next')
  const name = PRODUCTS?.products[pick.id]?.name ?? '?'
  const stepText = ((await tid(page, 'screen-steps').textContent()) ?? '').replace(/\s+/g, ' ')
  ok('steps: the 리브인 step\'s card is the checked product, marked 내 제품', (await said(page, 'steps-count')).startsWith('3/') && stepText.includes(name) && (await page.locator('[data-testid="screen-steps"] [data-testid="mine"]').count()) === 1, name)
  await snap(page, dir, '20-steps-owned')
  await tap(page, 'steps-x')
  await tid(page, 'screen-steps').waitFor({ state: 'detached', timeout: 5000 })
}

/**
 * Taps 이번 달 보기 / 이번 주만 보기 and samples the headline's two layers and MORE RECIPES every frame for `ms` (owner,
 * 12/06 round 9): the one leaving rises and dissolves first, the one coming starts later and rises from below as it fades
 * in, so the two never show at once, in a box that clips them. Also where this week's row (today's) is, before and after.
 */
async function monthToggle(page: Page, ms = 1300) {
  await settle()
  const where = () =>
    page.evaluate(() => ({
      row: document.querySelector('[data-testid="cal-calendar"] [data-today]')!.getBoundingClientRect().top,
      more: document.querySelector('[data-testid="more-recipes"]')!.getBoundingClientRect().top,
    }))
  const before = await where()
  await page.evaluate((ms) => {
    const box = document.querySelector('[data-testid="cal-head-en"]')!
    const more = document.querySelector('[data-testid="more-recipes"]')!
    const w = window as unknown as { __head: { t: number; more: number; layers: { o: number; y: number }[] }[] }
    w.__head = []
    const t0 = performance.now()
    const tick = () => {
      w.__head.push({
        t: performance.now() - t0,
        more: more.getBoundingClientRect().top,
        layers: Array.from(box.children).map((c) => {
          const s = getComputedStyle(c)
          return { o: Number(s.opacity), y: s.transform === 'none' ? 0 : new DOMMatrix(s.transform).m42 }
        }),
      })
      if (performance.now() - t0 < ms) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }, ms)
  await tid(page, 'month-toggle').click()
  await sleep(ms + 200)
  const after = await where()
  const trace = await page.evaluate(() => {
    const frames = (window as unknown as { __head: { t: number; more: number; layers: { o: number; y: number }[] }[] }).__head
    const box = document.querySelector('[data-testid="cal-head-en"]')!
    // the layer that was showing leaves; the other comes
    const out = frames[0].layers[0].o > 0.5 ? 0 : 1
    const start = (f: (o: number) => boolean, i: number) => frames.find((x) => f(x.layers[i].o))?.t ?? -1
    const outStart = start((o) => o < 0.98, out)
    const inStart = start((o) => o > 0.02, 1 - out)
    const moving = frames.filter((f) => f.layers.some((l) => l.o > 0.02 && l.o < 0.98)).map((f) => f.t)
    const mores = frames.map((f) => Math.round(f.more))
    const steps = mores.slice(1).map((m, i) => m - mores[i])
    return {
      frames: frames.length,
      // frames where both can be seen
      both: frames.filter((f) => f.layers.every((l) => l.o > 0.25)).length,
      lag: Math.round(inStart - outStart),
      rise: Math.round(Math.max(0, ...frames.flatMap((f) => f.layers.map((l) => Math.abs(l.y))))),
      ms: moving.length ? Math.round(moving[moving.length - 1] - moving[0]) : 0,
      clip: getComputedStyle(box).overflow,
      head: Array.from(box.children)
        .filter((s) => getComputedStyle(s).opacity === '1')
        .map((s) => s.querySelector('[aria-label]')?.getAttribute('aria-label') ?? '')
        .join('|'),
      // MORE RECIPES: how many different places it passed through, its biggest step in a frame, and whether it ever
      // went back
      moreSteps: new Set(mores).size,
      moreJump: Math.max(0, ...steps.map(Math.abs)),
      moreBack: steps.some((d) => d > 0) && steps.some((d) => d < 0),
    }
  })
  return { row: [Math.round(before.row), Math.round(after.row)], more: [Math.round(before.more), Math.round(after.more)], ...trace }
}

/**
 * The 레시피 month's window (round 9): its height, scroll and snapping, the rows and dates fully in view (month/date),
 * the rows not inert, the subline, the fades, the month labels and the row pitch.
 */
const calWin = (page: Page) =>
  page.evaluate(() => {
    const w = document.querySelector('[data-testid="cal-window"]') as HTMLElement
    const vr = w.getBoundingClientRect()
    const rows = Array.from(w.querySelectorAll('[data-row]')) as HTMLElement[]
    const inView = rows.filter((r) => {
      const b = r.getBoundingClientRect()
      return b.top >= vr.top - 1 && b.bottom <= vr.bottom + 1
    })
    const md = (e: Element) => `${e.getAttribute('data-m')}/${e.getAttribute('data-d')}`
    const s = getComputedStyle(w)
    return {
      h: Math.round(vr.height),
      top: Math.round(w.scrollTop),
      max: w.scrollHeight - w.clientHeight,
      open: w.getAttribute('data-open'),
      snap: getComputedStyle(w).scrollSnapType,
      rows: inView.map((r) => Number(r.getAttribute('data-row'))),
      first: inView[0] ? Array.from(inView[0].querySelectorAll('[data-m]')).map(md).join() : '',
      dates: inView.flatMap((r) => Array.from(r.querySelectorAll('[data-m]')).map(md)),
      live: rows.filter((r) => !r.hasAttribute('inert')).map((r) => Number(r.getAttribute('data-row'))),
      sub: (document.querySelector('[data-testid="cal-head-ko"] > [aria-hidden="false"]')?.textContent ?? '').trim(),
      // the fade (round 11): the rows' own opacity through a mask, none at rest
      fade: w.getAttribute('data-fade'),
      mask: s.maskImage || s.webkitMaskImage || 'none',
      fadeLen: `${s.getPropertyValue('--fade-top').trim()},${s.getPropertyValue('--fade-bottom').trim()}`,
      firstOpacity: inView[0] ? getComputedStyle(inView[0]).opacity : '',
      gradients: Array.from(document.querySelectorAll('[data-testid="cal-calendar"] *')).filter((e) => getComputedStyle(e).backgroundImage.includes('gradient')).length,
      labels: Array.from(w.querySelectorAll('[data-testid="month-first"]')).map((e) => e.getAttribute('aria-label')).join(),
      pitch: rows.length > 1 ? Math.round(rows[1].getBoundingClientRect().top - rows[0].getBoundingClientRect().top) : 0,
    }
  })

/**
 * The 레시피 month scrolled `dy` px from a script (smoothly): every frame's fade while it moves, then how it rests
 * (owner, 12/06 round 11: the rows dissolve toward the edges while they move, and nothing at rest).
 */
async function calFadeWhileScrolling(page: Page, dy: number) {
  await settle()
  const seq = await page.evaluate(
    (dy) =>
      new Promise<{ top: number; fade: string; mask: boolean; top0: number; bottom0: number }[]>((done) => {
        const w = document.querySelector('[data-testid="cal-window"]') as HTMLElement
        const seq: { top: number; fade: string; mask: boolean; top0: number; bottom0: number }[] = []
        const t0 = performance.now()
        w.scrollBy({ top: dy, behavior: 'smooth' })
        const f = () => {
          const s = getComputedStyle(w)
          seq.push({
            top: Math.round(w.scrollTop),
            fade: w.getAttribute('data-fade') ?? '',
            mask: (s.maskImage || s.webkitMaskImage || 'none').includes('gradient'),
            top0: Number.parseFloat(s.getPropertyValue('--fade-top')),
            bottom0: Number.parseFloat(s.getPropertyValue('--fade-bottom')),
          })
          if (performance.now() - t0 < 600) requestAnimationFrame(f)
          else done(seq)
        }
        requestAnimationFrame(f)
      }),
    dy,
  )
  await sleep(900)
  return { seq, after: await calWin(page) }
}

/**
 * A calendar date's look (owner, 12/06 round 12): its fill, whether it is drawn bolder (its outline stroked), today's
 * underline, its dot's size.
 */
const dateLook = (page: Page, id: string) =>
  page.evaluate((id) => {
    const c = document.querySelector(`[data-testid="${id}"]`)!
    const p = c.querySelector('svg path')!
    return {
      fill: getComputedStyle(p).fill,
      stroke: getComputedStyle(p).stroke,
      underline: !!c.querySelector('[data-testid="today-mark"]'),
      selected: c.hasAttribute('data-selected'),
      dot: c.querySelector('[data-dot]')?.getAttribute('data-dot') ?? '',
    }
  }, id)

/** The mouse wheel over the 레시피 month's window (dy px), then the snap settles. */
async function wheelCal(page: Page, dy: number) {
  await settle()
  const b = (await tid(page, 'cal-window').boundingBox())!
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await page.mouse.wheel(0, dy)
  await sleep(900)
}

/**
 * The care calendar (owner, 12/05 round 6). On a tab; ends on 내 컬. 오늘's [자세히 보기] opens the 레시피 tab with
 * today's panel; a date opens its recipe row, which opens the recipe, and [← 뒤로] finds the same date open; the nav
 * comes in closed; MORE RECIPES moves down under an open panel; the month pages a week at a time in the week's one row (round 8); the 오늘 week, the 레시피
 * month and the 케어 수첩 agree on every December day; the book's stickers are circles in their care's colour.
 */
async function calendarWalk(page: Page, dir: string) {
  type Cell = { m: number; date: number; care: string; state: string; today: boolean; selected: boolean; mark: string; dot: string }
  const cells = (prefix: string, all = false) =>
    page.evaluate(
      ([p, all]) =>
        // the shown days (not the weeks folded away, which are inert), or with `all` every day drawn (the 레시피
        // calendar has November to January; a book cell is its month's date)
        Array.from(document.querySelectorAll(`[data-testid^="${p}-"][data-${p === 'book' ? 'mark' : 'care'}]`))
          .filter((e) => all || !e.closest('[inert]'))
          .map((e) => ({
            m: Number(e.getAttribute('data-m') ?? 0),
            date: Number(e.getAttribute('data-d') ?? (e.getAttribute('data-testid') ?? '').slice(String(p).length + 1)),
            care: e.getAttribute('data-care') ?? '',
            state: e.getAttribute('data-state') ?? '',
            today: e.hasAttribute('data-today'),
            selected: e.hasAttribute('data-selected'),
            mark: e.getAttribute('data-mark') ?? '',
            dot: (() => {
              const d = e.querySelector('[data-dot]')
              return d ? getComputedStyle(d).backgroundColor : ''
            })(),
          })),
      [prefix, all] as const,
    ) as Promise<Cell[]>
  const panel = () =>
    page.evaluate(() => {
      const r = document.querySelector('[data-testid="day-reveal"]')
      const p = document.querySelector('[data-testid="day-panel"]')
      const row = document.querySelector('[data-testid="day-recipe"]')
      return {
        open: r?.getAttribute('data-open') === 'true' && (r as HTMLElement).getBoundingClientRect().height > 40,
        date: Number(p?.getAttribute('data-date') ?? 0),
        opens: row?.getAttribute('data-opens') ?? '',
        rest: !!document.querySelector('[data-testid="day-rest"]'),
      }
    })
  const moreTop = () => page.evaluate(() => Math.round(document.querySelector('[data-testid="more-recipes"]')!.getBoundingClientRect().top))
  const wait = () => sleep(450) // the panel's height transition (300 ms)

  // 오늘's week, then [자세히 보기]
  await tap(page, 'tab-today')
  await see(page, 'week')
  const week = await cells('day')
  const today = week.find((d) => d.today)?.date ?? 0
  ok('오늘: the week is the 7th to the 13th with today marked', week.map((d) => d.date).join() === '7,8,9,10,11,12,13' && today >= 7, JSON.stringify(week))
  const todayWeek = await dateLook(page, `day-${today}`)
  ok("오늘: today's date is underlined, not bolder, in burgundy (round 12)", todayWeek.underline && todayWeek.stroke === 'none' && todayWeek.fill === BURGUNDY, JSON.stringify(todayWeek))
  await tid(page, 'week-more').scrollIntoViewIfNeeded()
  await tap(page, 'week-more')
  await see(page, 'cal-calendar')
  await wait()
  const p0 = await panel()
  const cal0 = await cells('cal')
  ok(
    "레시피 from 오늘's [자세히 보기]: the week on top, today's panel open with my recipe",
    cal0.length === 7 && p0.open && p0.date === today && p0.opens === 'steps:mine' && cal0.find((d) => d.date === today)?.selected === true,
    JSON.stringify(p0),
  )
  ok('레시피: the MY RECIPE card is gone (the week replaces it)', (await tid(page, 'my-recipe').count()) === 0)
  const todaySel = await dateLook(page, `cal-${today}`)
  ok(
    "레시피: today selected is only underlined, never bolder; its cue is the bigger dot (round 12)",
    todaySel.selected && todaySel.underline && todaySel.stroke === 'none' && (todaySel.dot === '32' || todaySel.dot === ''),
    JSON.stringify(todaySel),
  )
  await snap(page, dir, '21-recipes-from-today')
  await tap(page, 'day-recipe')
  await see(page, 'screen-steps')
  ok("the wash day's row opens my recipe's steps", (await said(page, 'steps-count')).startsWith('1/'))
  await tap(page, 'steps-x')
  await tid(page, 'screen-steps').waitFor({ state: 'detached', timeout: 5000 })
  await wait()
  ok('back from my recipe: the 레시피 tab with the same date open', (await panel()).date === today && (await panel()).open)

  // in from the nav: closed; a refresh day opens its row and pushes MORE RECIPES down
  await tap(page, 'tab-today')
  await tap(page, 'tab-recipes')
  await see(page, 'cal-calendar')
  await wait()
  ok('레시피 from the nav: the panel starts closed', !(await panel()).open)
  await snap(page, dir, '22-recipes-week-closed')
  const closedTop = await moreTop()
  const refresh = cal0.find((d) => d.care === 'refresh')!.date
  await tap(page, `cal-${refresh}`)
  await wait()
  const p1 = await panel()
  const openTop = await moreTop()
  const minutes = await tid(page, 'day-recipe').locator('svg[role="img"]').first().getAttribute('aria-label')
  ok(
    `a refresh day (${refresh}): its panel's row is 세컨데이 리프레시, 10분`,
    p1.open && p1.date === refresh && p1.opens === 'recipe:refresh' && (await textOf(page, 'day-recipe')) === '세컨데이리프레시분' && minutes === '10',
    `${JSON.stringify(p1)} ${await textOf(page, 'day-recipe')} ${minutes}`,
  )
  ok('MORE RECIPES moves down when the panel opens', openTop - closedTop >= 100, `${closedTop} -> ${openTop}`)
  // the selected day: no box (owner, 12/05 round 7), a bigger dot and a bolder date; today keeps its underline
  const cue = await page.evaluate((sel) => {
    const look = (id: string) => {
      const c = document.querySelector(`[data-testid="${id}"]`) as HTMLElement
      const path = c.querySelector('svg path')
      return {
        bg: getComputedStyle(c).backgroundColor,
        dot: c.querySelector('[data-dot]')?.getAttribute('data-dot') ?? '',
        stroke: path ? getComputedStyle(path).stroke : '',
        underline: !!c.querySelector('[data-testid="today-mark"]'),
      }
    }
    const today = document.querySelector('[data-testid^="cal-"][data-today]')!.getAttribute('data-testid')!
    return { sel: look(`cal-${sel}`), today: look(today) }
  }, refresh)
  ok(
    'the selected date: no capsule, its date bolder and its dot 32 px; today keeps its underline (and a 24 px dot)',
    cue.sel.bg === 'rgba(0, 0, 0, 0)' && cue.sel.dot === '32' && cue.sel.stroke !== 'none' && !cue.sel.underline && cue.today.underline && cue.today.dot === '24' && cue.today.stroke === 'none',
    JSON.stringify(cue),
  )
  await snap(page, dir, '23-recipes-day-open')
  await tap(page, 'day-recipe')
  await see(page, 'detail-title')
  ok("the refresh row opens its recipe", (await textOf(page, 'detail-title')) === '세컨데이리프레시')
  await tap(page, 'back')
  await see(page, 'cal-calendar')
  await wait()
  ok('back from a recipe: the same date still open', (await panel()).date === refresh && (await panel()).open)
  const rest = cal0.find((d) => !d.care)!.date
  await tap(page, `cal-${rest}`)
  await wait()
  const p2 = await panel()
  ok(`another date (${rest}, no care) switches the panel to 쉬는 날이에요`, p2.open && p2.date === rest && p2.rest && p2.opens === '', JSON.stringify(p2))
  await tap(page, `cal-${rest}`)
  await wait()
  ok('the same date again closes the panel', !(await panel()).open && (await moreTop()) === closedTop)

  // the month (owner, 12/06 round 9): 이번 달 보기 unfolds the week downward to four weeks, this week staying where it is
  // as the first of them and MORE RECIPES moving down with the height; then only those rows scroll, a week at a time,
  // from November to January. THIS WEEK rises out first, THIS MONTH rises in after it.
  const weekWin = await calWin(page)
  const open1 = await monthToggle(page)
  const m0 = await calWin(page)
  // the month's cells (owner, 12/06 round 12): another month's dates lighter (one token), a month's 1st as M/1 centred
  // in its cell on the row's baseline, today underlined and never bolder
  const cellsLook = await page.evaluate(() => {
    const probe = document.createElement('span')
    probe.style.color = 'var(--color-date-other)'
    document.body.append(probe)
    const token = getComputedStyle(probe).color
    probe.remove()
    const w = document.querySelector('[data-testid="cal-window"]')!
    const fill = (c: Element) => getComputedStyle(c.querySelector('svg path')!).fill
    const firsts = Array.from(w.querySelectorAll('[data-testid="month-first"]')).map((g) => {
      const cell = g.closest('[data-m]')!
      const gb = g.getBoundingClientRect()
      const cb = cell.getBoundingClientRect()
      // the baseline as another date's: its bottom as far under its cell's top (11/1 is alone on its row)
      const ref = w.querySelector('[data-testid="cal-15"]')!
      const next = ref.querySelector('svg')!
      const under = (e: Element, c: Element) => e.getBoundingClientRect().bottom - c.getBoundingClientRect().top
      return {
        label: g.getAttribute('aria-label'),
        dx: Math.round(((gb.left + gb.right) / 2 - (cb.left + cb.right) / 2) * 100) / 100,
        fits: gb.width <= cb.width,
        base: Math.round(Math.abs(under(g, cell) - under(next, ref)) * 100) / 100,
        size: getComputedStyle(g).fontSize === getComputedStyle(next).fontSize,
        fill: fill(cell),
      }
    })
    const set = (sel: string) => [...new Set(Array.from(w.querySelectorAll(sel)).map(fill))]
    return { token, firsts, dec: set('[data-m="12"]'), others: set('[data-m]:not([data-m="12"])'), labels: w.querySelectorAll('[data-testid="month-label"]').length }
  })
  ok(
    `이번 달 보기: November's and January's dates are the lighter token (${cellsLook.token}), every December date burgundy; no opacity (round 12)`,
    cellsLook.token !== BURGUNDY && cellsLook.others.join() === cellsLook.token && cellsLook.dec.join() === BURGUNDY &&
      (await page.evaluate(() => Array.from(document.querySelectorAll('[data-testid="cal-window"] [data-m] > span')).every((e) => getComputedStyle(e).opacity === '1'))),
    JSON.stringify(cellsLook),
  )
  {
    // round 13 (owner, 12/06: "좀 더 연하게"): lighter than round 12's #8A5073 (5.2:1), about 3:1 on the lavender page
    const lum = (c: string) => {
      const [r, g, b] = (c.match(/\d+/g) ?? []).slice(0, 3).map((v) => {
        const s = Number(v) / 255
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const ratio = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)
    const page13 = 'rgb(242, 235, 255)'
    const r13 = ratio(cellsLook.token, page13)
    ok(
      `이번 달 보기: the other months' colour is lighter than round 12's (${r13.toFixed(2)}:1 on the lavender page, round 12 ${ratio('rgb(138, 80, 115)', page13).toFixed(2)}:1; round 13)`,
      r13 >= 2.5 && r13 <= 3.6 && lum(cellsLook.token) > lum('rgb(138, 80, 115)'),
      cellsLook.token,
    )
  }
  ok(
    "이번 달 보기: each month's 1st reads 11/1, 12/1, 1/1 (no small 1월), centred in its cell (within 1 px), on the row's baseline at its size; 11/1 and 1/1 light, 12/1 burgundy",
    cellsLook.firsts.map((f) => f.label).join() === '11/1,12/1,1/1' && cellsLook.labels === 0 &&
      cellsLook.firsts.every((f) => Math.abs(f.dx) <= 1 && f.fits && f.base <= 1 && f.size) &&
      cellsLook.firsts.map((f) => (f.fill === BURGUNDY ? 'b' : f.fill === cellsLook.token ? 't' : '?')).join('') === 'tbt',
    JSON.stringify(cellsLook.firsts),
  )
  const todayMonth = await dateLook(page, `cal-${today}`)
  ok("이번 달 보기: today underlined, not bolder, burgundy", todayMonth.underline && todayMonth.stroke === 'none' && todayMonth.fill === BURGUNDY, JSON.stringify(todayMonth))
  ok(
    `이번 달 보기: this week's row stays at the same y (${open1.row.join(' -> ')}) as the first of four (${m0.h} px, ${m0.pitch} px a week)`,
    open1.row[0] === open1.row[1] && weekWin.h === 88 && m0.h === 370 && m0.pitch === 94 && m0.rows.length === 4 && m0.rows[0] === weekWin.rows[0] && m0.top === weekWin.top,
    JSON.stringify([weekWin, m0]),
  )
  ok(
    `이번 달 보기: MORE RECIPES moves down by three weeks (${open1.more.join(' -> ')}) smoothly (${open1.moreSteps} places, at most ${open1.moreJump} px a frame), never back`,
    open1.more[1] - open1.more[0] === 3 * 94 && open1.moreSteps >= 8 && open1.moreJump <= 80 && !open1.moreBack,
    JSON.stringify(open1),
  )
  ok(
    `이번 달 보기: THIS WEEK rises out first, THIS MONTH ${open1.lag} ms later, never both at once (${open1.both} frames), ${open1.rise} px, ~${open1.ms} ms, clipped`,
    open1.lag >= 100 && open1.both === 0 && open1.rise >= 12 && open1.rise <= 16 && open1.ms >= 380 && open1.ms <= 520 && open1.clip === 'hidden' && open1.head === 'THIS MONTH',
    JSON.stringify(open1),
  )
  ok(
    '이번 달 보기: 7–13 first, 12월 헤어 스케줄, no ‹ › and no 주차; it snaps a week at a time; at rest no fade (no mask, the first week fully opaque, no gradient over it); the link 이번 주만 보기',
    m0.first === '12/7,12/8,12/9,12/10,12/11,12/12,12/13' && m0.sub === '12월 헤어 스케줄' && m0.snap === 'y mandatory' && m0.fade === 'none' && m0.mask === 'none' &&
      m0.firstOpacity === '1' && m0.gradients === 0 &&
      (await page.locator('[data-testid="cal-prev"], [data-testid="cal-next"], [data-testid="cal-week-cue"]').count()) === 0 &&
      (await textOf(page, 'month-toggle')) === '이번주만보기' && (await page.locator('[data-testid="cal-calendar"][data-month]').count()) === 1,
    JSON.stringify(m0),
  )
  await snap(page, dir, '24-recipes-month')
  // scrolled two weeks on: the rows fade toward both edges as they move (a mask over them), and not once they rest
  const moved = await calFadeWhileScrolling(page, 2 * 94)
  const on = moved.seq.filter((f) => f.fade === 'on' && f.mask)
  const deepest = Math.max(...moved.seq.map((f) => Math.min(f.top0, f.bottom0)))
  ok(
    `이번 달 보기 scrolled: the rows fade toward the top and the bottom while they move (${on.length} frames, up to ${deepest.toFixed(1)} px, eased), and rest with no fade on the next weeks (${m0.top} -> ${moved.after.top})`,
    on.length > 0 && deepest > 0 && moved.seq.every((f) => (f.fade === 'none') === !f.mask) && moved.after.fade === 'none' && moved.after.mask === 'none' &&
      moved.after.fadeLen === '0px,0px' && moved.after.firstOpacity === '1' && moved.after.top === m0.top + 2 * 94,
    JSON.stringify({ seq: moved.seq.filter((_, j) => j % 4 === 0), after: moved.after }),
  )
  await wheelCal(page, 150)
  const m1 = await calWin(page)
  ok(
    `a little wheel scrolls on and snaps to a whole week (${moved.after.top} -> ${m1.top}), with no fade once it rests`,
    m1.top > moved.after.top && m1.top % 94 === 0 && m1.rows.length === 4 && m1.fade === 'none' && m1.mask === 'none',
    JSON.stringify(m1),
  )
  await wheelCal(page, 3000)
  const jan = await calWin(page)
  ok(
    `scrolled to the end: January (1/4–1/31), 1월 헤어 스케줄, at rest no fade; each month's 1st reads 11/1, 12/1, 1/1`,
    jan.top === jan.max && jan.top % 94 === 0 && jan.dates[0] === '1/4' && jan.dates[jan.dates.length - 1] === '1/31' && jan.sub === '1월 헤어 스케줄' && jan.fade === 'none' && jan.mask === 'none' && jan.labels === '11/1,12/1,1/1',
    JSON.stringify(jan),
  )
  await snap(page, dir, '24b-recipes-january')
  // a January refresh day opens its recipe, and comes back open on January
  const janDays = (await cells('cal')).filter((d) => d.m === 1 && jan.dates.includes(`1/${d.date}`))
  const janRefresh = janDays.find((d) => d.care === 'refresh')!
  await tap(page, `cal-1-${janRefresh.date}`)
  await wait()
  const pj = await panel()
  const janText = await textOf(page, 'day-panel')
  ok(
    `a January date (1/${janRefresh.date}, planned refresh) opens its panel: 1월 ${janRefresh.date}일, 세컨데이 리프레시`,
    janRefresh.state === 'planned' && pj.open && pj.date === 31 + janRefresh.date && pj.opens === 'recipe:refresh' && janText.startsWith(`1월${janRefresh.date}일`),
    `${JSON.stringify(pj)} ${janText}`,
  )
  await snap(page, dir, '24c-recipes-january-open')
  await tap(page, 'day-recipe')
  await see(page, 'detail-title')
  ok(`1/${janRefresh.date}'s row opens 세컨데이 리프레시`, (await textOf(page, 'detail-title')) === '세컨데이리프레시')
  await tap(page, 'back')
  await see(page, 'cal-calendar')
  await wait()
  const janBack = await calWin(page)
  ok(`back from the recipe: the month still on January, 1/${janRefresh.date} still open`, janBack.dates.includes(`1/${janRefresh.date}`) && (await panel()).date === 31 + janRefresh.date && (await panel()).open, JSON.stringify(janBack))
  // all the way up: November, all done
  await wheelCal(page, -4000)
  const nov = await calWin(page)
  ok(
    'scrolled to the top: November (11/1 on the first row\'s Sunday), 11월 헤어 스케줄, at rest no fade, the first week fully opaque',
    nov.top === 0 && nov.first === '11/1' && nov.sub === '11월 헤어 스케줄' && nov.fade === 'none' && nov.mask === 'none' && nov.firstOpacity === '1',
    JSON.stringify(nov),
  )
  const novDeep = (await cells('cal')).find((d) => d.m === 11 && d.care === 'deep' && nov.dates.includes(`11/${d.date}`))!
  await tap(page, `cal-11-${novDeep.date}`)
  await wait()
  const pn = await panel()
  ok(`a November date (11/${novDeep.date}, done deep care) opens its panel with 주 1회 딥 컨디셔닝`, novDeep.state === 'done' && pn.open && pn.date === novDeep.date - 30 && pn.opens === 'recipe:deep', JSON.stringify(pn))
  await snap(page, dir, '24d-recipes-november')
  // the whole range is drawn: November to January, Monday first
  const range = await cells('cal', true)
  ok('the 레시피 calendar holds 1 November to 31 January (92 days)', range.length === 92 && `${range[0].m}/${range[0].date}` === '11/1' && `${range[91].m}/${range[91].date}` === '1/31', `${range.length}`)
  // MORE RECIPES: a recipe a 오늘 mood circle opens wears that circle's pair (owner, 12/05 round 7), the other periwinkle (round 8)
  const rowLooks = await page.evaluate(() =>
    Array.from(document.querySelectorAll('[data-testid="more-recipes"] [data-testid^="recipe-"]')).map((e) => ({
      id: (e.getAttribute('data-testid') ?? '').slice(7),
      mood: e.getAttribute('data-mood') ?? '',
      bg: getComputedStyle(e).backgroundColor,
      color: getComputedStyle(e).color,
    })),
  )
  const wantRow: Record<string, [string, string]> = { refresh: COMBO_RGB[2] as [string, string], deep: COMBO_RGB[3] as [string, string] }
  ok(
    "MORE RECIPES: 세컨데이 리프레시 in FLAT's pink and lemon, 딥 컨디셔닝 in DULL's burgundy and lavender, 자라는 중 구간 케어 periwinkle with burgundy",
    rowLooks.length === 3 &&
      rowLooks.every((r) => {
        const [bg, color] = wantRow[r.id] ?? (COMBO_RGB[0] as [string, string])
        return r.bg === bg && r.color === color && (r.id in wantRow) === (r.mood !== '')
      }),
    JSON.stringify(rowLooks),
  )
  // 이번 주만 보기: back up to this week first, then the fold; the November day is outside the week, so it closes too and
  // MORE RECIPES rises by three weeks and the closed panel
  const panelH = await page.evaluate(() => Math.round(document.querySelector('[data-testid="day-reveal"]')!.getBoundingClientRect().height))
  const close1 = await monthToggle(page, 1600)
  const wk = await calWin(page)
  ok(
    `이번 주만 보기: THIS MONTH rises out first, THIS WEEK ${close1.lag} ms later (${close1.both} frames both); this week back at its y; MORE RECIPES rises by three weeks and the closed panel (${panelH} px), never back`,
    close1.lag >= 100 && close1.both === 0 && close1.head === 'THIS WEEK' && close1.row[1] === open1.row[0] && Math.abs(close1.more[0] - close1.more[1] - 3 * 94 - panelH) <= 1 && !close1.moreBack,
    JSON.stringify(close1),
  )
  ok(
    '이번 주만 보기: scrolled back to this week, folded to its one row (7–13), the others inert; a day outside it closes',
    wk.h === 88 && wk.top === weekWin.top && wk.first === '12/7,12/8,12/9,12/10,12/11,12/12,12/13' && wk.live.join() === String(weekWin.rows[0]) &&
      (await cells('cal')).length === 7 && !(await panel()).open && (await textOf(page, 'month-toggle')) === '이번달보기' && wk.sub === '이번 주 헤어 스케줄',
    JSON.stringify(wk),
  )
  // reduced motion: the headline swaps, the month opens and closes at once
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await settle()
  await tid(page, 'month-toggle').click()
  await sleep(60)
  const still = await page.evaluate(() =>
    Array.from(document.querySelectorAll('[data-testid="cal-head-en"] > span')).map((s) => {
      const c = getComputedStyle(s)
      return { o: c.opacity, t: c.transform, a: c.animationName }
    }),
  )
  const rOpen = await calWin(page)
  await wheelCal(page, 3000)
  await settle()
  await tid(page, 'month-toggle').click()
  await sleep(60)
  const rClosed = await calWin(page)
  ok(
    'reduced motion: the headline swaps at once, the month opens at once and closes at once, straight back to this week',
    still.every((l) => l.a === 'none' && (l.t === 'none' || l.t === 'matrix(1, 0, 0, 1, 0, 0)')) && still.map((l) => l.o).join() === '0,1' &&
      rOpen.h === 370 && rClosed.h === 88 && rClosed.top === weekWin.top,
    `${JSON.stringify(still)} ${JSON.stringify([rOpen.h, rClosed.h, rClosed.top])}`,
  )
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await wait()
  // December of the 레시피 calendar, for the one-calendar check below
  const month = (await cells('cal', true)).filter((d) => d.m === 12)

  // one calendar: the 오늘 week, the 레시피 month and the 케어 수첩 agree on every day
  await tap(page, 'tab-mycurl')
  await see(page, 'care-book')
  const book = await cells('book')
  const bad: string[] = []
  for (const m of month) {
    const b = book.find((x) => x.date === m.date)
    const want = m.state === 'done' ? 'sticker' : m.state
    if (!b || b.care !== m.care || b.mark !== want) bad.push(`book ${m.date}: ${b?.care}/${b?.mark} vs ${m.care}/${m.state}`)
    const w = week.find((x) => x.date === m.date)
    if (w && (w.care !== m.care || w.state !== m.state)) bad.push(`week ${m.date}: ${w.care}/${w.state} vs ${m.care}/${m.state}`)
    if (m.care && m.dot !== CARE_RGB[m.care]) bad.push(`month ${m.date}: dot ${m.dot}`)
  }
  ok('one calendar: the 오늘 week, the 레시피 month and the 케어 수첩 agree on all 31 days', book.length === 31 && bad.length === 0, bad.join('; '))
  const bookToday = await page.evaluate((t) => {
    const c = document.querySelector(`[data-testid="book-${t}"]`)!
    return { mark: c.getAttribute('data-mark'), underline: c.querySelectorAll('[data-testid="today-mark"]').length, text: (c.textContent ?? '').trim() }
  }, today)
  ok("케어 수첩: today is its care's plain circle with its date underlined, no 오늘 in it (owner, 12/05 round 7)", bookToday.mark === 'today' && bookToday.underline === 1 && !bookToday.text.includes('오늘'), JSON.stringify(bookToday))
  const done = month.filter((d) => d.state === 'done').map((d) => d.date)
  const stickers = book.filter((d) => d.mark === 'sticker').map((d) => d.date)
  const caption = Number(/스티커(\d+)장/.exec(await textOf(page, 'care-book-caption'))?.[1] ?? -1)
  ok("케어 수첩: the stickers are exactly the month's done days, and the caption counts them", done.join() === stickers.join() && caption === done.length, `${done} / ${stickers} / ${caption}`)
  const looks = await page.evaluate(() =>
    Array.from(document.querySelectorAll('[data-testid="care-book"] [data-mark="sticker"]')).map((cell) => {
      const s = cell.querySelector('[data-testid="sticker"]') as HTMLElement | null
      const r = s?.getBoundingClientRect()
      return {
        care: cell.getAttribute('data-care') ?? '',
        n: cell.querySelectorAll('[data-testid="sticker"]').length,
        // no icon or symbol: nothing drawn in the cell but the date's outline and the sticker
        icons: cell.querySelectorAll('svg:not([role="img"])').length,
        round: s ? parseFloat(getComputedStyle(s).borderTopLeftRadius) >= 28 : false,
        size: s ? Math.round(s.offsetWidth) : 0,
        bg: s ? getComputedStyle(s).backgroundColor : '',
        inside: s ? Array.from(s.children).every((c) => c.tagName === 'IMG') : false,
        w: r ? Math.round(r.width) : 0,
      }
    }),
  )
  ok(
    '케어 수첩: no icon stickers; every sticker a 56 px circle in its care colour (plain or a pattern)',
    looks.length === done.length && looks.every((l) => l.n === 1 && l.icons === 0 && l.round && l.size === 56 && l.inside && l.bg === CARE_RGB[l.care]),
    JSON.stringify(looks),
  )
  await tid(page, 'care-book').scrollIntoViewIfNeeded()
  await snap(page, dir, '25-carebook')
}

/** The keypad's sliders (owner, 12/05 round 8): 굵기, 숱 and 길이, as the visitor sees them. */
const sliderLooks = (page: Page) =>
  page.evaluate(() =>
    ['thickness', 'density', 'length'].map((id) => {
      const s = document.querySelector(`[data-testid="${id}-slider"]`) as HTMLElement
      const track = document.querySelector(`[data-testid="${id}-track"]`) as HTMLElement
      const knob = document.querySelector(`[data-testid="${id}-knob"]`) as HTMLElement | null
      const sb = s.getBoundingClientRect()
      const tb = track.getBoundingClientRect()
      const kb = knob?.getBoundingClientRect()
      const ks = knob ? getComputedStyle(knob) : null
      return {
        id,
        role: s.getAttribute('role'),
        aria: [s.getAttribute('aria-valuemin'), s.getAttribute('aria-valuemax'), s.getAttribute('aria-valuenow'), s.getAttribute('aria-valuetext')],
        value: s.getAttribute('data-value') ?? '',
        h: Math.round(sb.height),
        w: Math.round(sb.width),
        track: { bg: getComputedStyle(track).backgroundColor, h: Math.round(tb.height), mid: Math.round(tb.top + tb.height / 2 - sb.top) },
        knob:
          knob && kb && ks
            ? { d: Math.round(kb.width), x: Math.round(kb.left + kb.width / 2 - sb.left), mid: Math.round(kb.top + kb.height / 2 - sb.top), bg: ks.backgroundColor, ring: ks.borderTopWidth + '/' + ks.outlineStyle + '/' + ks.boxShadow, anim: ks.animationName }
            : null,
        stops: Array.from(s.querySelectorAll('button')).map((b) => {
          const r = b.getBoundingClientRect()
          return { id: b.getAttribute('data-testid') ?? '', l: Math.round(r.left - sb.left), h: Math.round(r.height) }
        }),
        labels: Array.from(document.querySelectorAll(`[data-testid^="${id}-"][data-testid$="-label"]`)).map((l) => ({
          text: (l.textContent ?? '').trim(),
          bold: Number(getComputedStyle(l).fontWeight) >= 600,
        })),
      }
    }),
  )

/** A finger on a slider at a share of its width, dragged to another share; `mid` runs before it lets go. */
async function dragSlider(page: Page, id: string, from: number, to: number, mid?: () => Promise<void>) {
  await settle()
  const b = (await tid(page, `${id}-slider`).boundingBox())!
  const y = b.y + b.height / 2
  await page.mouse.move(b.x + b.width * from, y)
  await page.mouse.down()
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(b.x + b.width * (from + ((to - from) * i) / 10), y)
    await sleep(16)
  }
  await mid?.()
  await page.mouse.up()
  await sleep(300)
}

// ---------- keypad ----------
async function enterKeypad(page: Page, dir: string | null, snapName: string) {
  await tap(page, 'open-keypad')
  await see(page, 'screen-keypad')
  // the 컬 keys (owner, 12/05 round 7): only their burgundy label until picked, then their own fixed pair of the five
  const keys = () =>
    page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-testid="screen-keypad"] [data-pair]')).map((e) => {
        const s = getComputedStyle(e)
        const b = e.getBoundingClientRect()
        return {
          id: e.getAttribute('data-testid') ?? '',
          pair: Number(e.getAttribute('data-pair')),
          on: e.hasAttribute('data-selected'),
          bg: s.backgroundColor,
          color: s.color,
          fade: s.transitionDuration,
          h: Math.round(b.height),
          y: Math.round(b.top),
        }
      }),
    )
  const k0 = await keys()
  ok(
    'keypad: before a pick every 컬 key is only its burgundy label (no fill), at least 88 px tall',
    k0.length === 4 && k0.every((k) => !k.on && k.bg === 'rgba(0, 0, 0, 0)' && k.color === BURGUNDY && k.h >= 88),
    JSON.stringify(k0.filter((k) => k.bg !== 'rgba(0, 0, 0, 0)' || k.h < 88)),
  )
  // 굵기, 숱, 길이: sliders (owner, 12/05 round 8), a pill track in lavender, periwinkle, pink; no knob before a pick
  const TRACK_BG = { thickness: 'rgb(227, 213, 249)', density: 'rgb(197, 210, 248)', length: 'rgb(214, 140, 179)' } as Record<string, string>
  const STOPS = { thickness: '1,2,3', density: '1,2,3', length: 'S 짧은 머리,L 긴 머리' } as Record<string, string>
  const s0 = await sliderLooks(page)
  ok(
    'keypad: 굵기, 숱 and 길이 are sliders, an 88 px touch row with a 44 px track in lavender, periwinkle and pink, no knob yet, the stops named under it',
    s0.every(
      (s) =>
        s.role === 'slider' && s.aria[0] === '1' && s.aria[1] === String(s.stops.length) && s.aria[2] === null && s.value === '' && s.knob === null &&
        s.h >= 88 && s.stops.every((b) => b.h >= 88) && s.track.bg === TRACK_BG[s.id] && s.track.h === 44 && Math.abs(s.track.mid - s.h / 2) <= 1 &&
        s.labels.map((l) => l.text).join() === STOPS[s.id] && s.labels.every((l) => !l.bold),
    ),
    JSON.stringify(s0),
  )
  const len0 = s0.find((s) => s.id === 'length')!
  ok(
    '길이: S 짧은 머리 on the left, L 긴 머리 on the right (the old keys had L first); the stops keep their names (length-S, length-L)',
    len0.stops.map((b) => b.id).join() === 'length-S,length-L' && len0.stops[0].l < len0.stops[1].l,
    JSON.stringify(len0.stops),
  )
  await tap(page, 'curl-?')
  await see(page, 'curl-Q')
  const rowOf = (id: string) => (/^curl-[QN]$/.test(id) ? 'hidden' : id.replace(/-.*/, ''))
  const all = await keys()
  const rows = new Map<string, typeof all>()
  for (const k of all) rows.set(rowOf(k.id), [...(rows.get(rowOf(k.id)) ?? []), k])
  const rowBad = [...rows].filter(([, ks]) => {
    const pairs = ks.map((k) => k.pair)
    const bgs = pairs.map((p) => COMBO_RGB[p][0])
    return new Set(pairs).size !== pairs.length || new Set(bgs).size !== bgs.length
  })
  ok('keypad: no two keys in a row share a pair (nor a background)', all.length === 6 && rowBad.length === 0, JSON.stringify(rowBad))
  const openRow = await page.evaluate(() => {
    const o = document.querySelector('[data-testid="keypad-open"]')!.getBoundingClientRect()
    return Array.from(document.querySelectorAll('[data-testid="screen-keypad"] button'))
      .filter((b) => b.getAttribute('data-testid') !== 'keypad-open' && Math.abs(b.getBoundingClientRect().top - o.top) < 4)
      .map((b) => getComputedStyle(b).backgroundColor)
  })
  ok('keypad: [열기] is the only burgundy in its row', openRow.every((c) => c !== BURGUNDY), openRow.join())
  await tap(page, 'curl-S')
  await sleep(300) // the 150 ms colour fade
  const picked = (await keys()).filter((k) => k.on)
  ok(
    'keypad: a picked 컬 key fills with its own pair (a 150 ms fade)',
    picked.map((k) => k.id).join() === 'curl-S' && picked.every((k) => k.bg === COMBO_RGB[k.pair][0] && k.color === COMBO_RGB[k.pair][1] && k.fade === '0.15s'),
    JSON.stringify(picked),
  )

  const one = async (id: string) => (await sliderLooks(page)).find((s) => s.id === id)!
  const stopX = (s: { w: number }, i: number, n: number) => 32 + (i / (n - 1)) * (s.w - 64)
  // 굵기: a tap anywhere on the track goes to the nearest stop (40 % across: 2), then the 1 stop
  await settle()
  const tb = (await tid(page, 'thickness-slider').boundingBox())!
  await page.mouse.click(tb.x + tb.width * 0.4, tb.y + tb.height / 2)
  await sleep(300)
  const t1 = await one('thickness')
  ok(
    '굵기: a tap 40 % across the track picks the nearest stop, 2; the knob appears there (scaling in), a burgundy circle 1.45 times the track, no outline; 2 turns bold',
    t1.value === '2' && t1.aria[2] === '2' && !!t1.knob && Math.abs(t1.knob.x - stopX(t1, 1, 3)) <= 1 && Math.abs(t1.knob.mid - t1.track.mid) <= 1 &&
      t1.knob.d === 64 && Math.abs(t1.knob.d / t1.track.h - 1.45) < 0.05 && t1.knob.bg === BURGUNDY && t1.knob.ring === '0px/none/none' && t1.knob.anim === 'knob-in' &&
      t1.labels.map((l) => l.bold).join() === 'false,true,false',
    JSON.stringify(t1),
  )
  await tap(page, 'thickness-1')
  await sleep(300)
  const t2 = await one('thickness')
  ok('굵기: the 1 stop (thickness-1) moves the knob to the left end', t2.value === '1' && Math.abs(t2.knob!.x - stopX(t2, 0, 3)) <= 1 && t2.aria[3] === '1 가는', JSON.stringify(t2))
  // 숱: dragged from near the left to 85 % across; while held the knob follows the finger, let go it lands on 3
  let held = null as Awaited<ReturnType<typeof one>> | null
  await dragSlider(page, 'density', 0.1, 0.85, async () => {
    held = await one('density')
  })
  const d1 = await one('density')
  ok(
    '숱: dragged, the knob follows the finger (between stops), and let go it snaps to the nearest stop, 3',
    !!held && !!held!.knob && Math.abs(held!.knob!.x - held!.w * 0.85) <= 2 && held!.value === '' && d1.value === '3' && Math.abs(d1.knob!.x - stopX(d1, 2, 3)) <= 1,
    `${JSON.stringify(held)} -> ${JSON.stringify(d1)}`,
  )
  // 길이: L, then the knob dragged back to 30 % across: it snaps to S
  await tap(page, 'length-L')
  await sleep(300)
  await dragSlider(page, 'length', 0.95, 0.3)
  const l1 = await one('length')
  ok('길이: L (right), then dragged to 30 % across it snaps to S (left); S 짧은 머리 bold', l1.value === 'S' && Math.abs(l1.knob!.x - stopX(l1, 0, 2)) <= 1 && l1.labels.map((l) => l.bold).join() === 'true,false', JSON.stringify(l1))
  const final = await sliderLooks(page)
  ok(
    'keypad sliders: aria-valuenow 1, 3, 1 with their words',
    final.map((s) => s.aria[2]).join() === '1,3,1' && final.map((s) => s.aria[3]).join('|') === '1 가는|3 많은|S 짧은 머리',
    JSON.stringify(final.map((s) => s.aria)),
  )
  const shown = ((await tid(page, 'keypad-code').textContent()) ?? '').trim()
  ok('keypad shows the S13-S code (the same code as from the old keys)', shown === describe('S13-S').code, shown)
  if (dir) await snap(page, dir, snapName)
  await tap(page, 'keypad-open')
}

async function idleShot(page: Page, dir: string) {
  await see(page, 'screen-idle')
  await sleep(1200)
  await snap(page, dir, '01-idle')
  // side by side, the same width, centred (owner, 12/05 round 7)
  const b = await page.evaluate(() =>
    ['open-keypad', 'sample'].map((id) => {
      const r = document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect()
      return { l: r.left, r: r.right, t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }
    }),
  )
  const mid = (b[0].l + b[1].r) / 2
  ok(
    'idle: [코드로 입력] and [라벨 없이 둘러보기] side by side, the same width, centred, 88 px or taller',
    b[0].t === b[1].t && b[0].w === b[1].w && b[0].r < b[1].l && Math.abs(mid - VIEWPORT.width / 2) < 2 && b.every((x) => x.h >= 88),
    JSON.stringify(b),
  )
  // the headline in the middle (a hair above it), the buttons down by the guidance line, one object gap over it (round
  // 8), the line right above the camera's live preview, the preview at the bottom right above the camera (12/06)
  const at = await page.evaluate(() => {
    const box = (sel: string) => document.querySelector(sel)!.getBoundingClientRect()
    const t = box('[data-testid="idle-title"]')
    const btn = box('[data-testid="idle-buttons"]')
    const hint = box('[data-testid="idle-hint"]')
    const cam = box('[data-testid="screen-camera"] video')
    return {
      title: Math.round(t.top + t.height / 2),
      buttons: [Math.round(btn.top), Math.round(btn.bottom)],
      hint: [Math.round(hint.top), Math.round(hint.bottom)],
      preview: [Math.round(cam.top), Math.round(cam.bottom)],
      wordmark: Math.round(box('[data-testid="wordmark"]').top),
      ink: Math.round(box('[data-testid="wordmark"] svg').bottom),
    }
  })
  const gap = at.hint[0] - at.buttons[1]
  const over = at.preview[0] - at.hint[1]
  // halfway between the wordmark's ink and the buttons' top, wherever the preview puts the buttons (owner, 12/06)
  const halfway = (at.ink + at.buttons[0]) / 2
  ok(
    `idle: the headline halfway between the wordmark and the buttons (${at.title - halfway} px off); the buttons just above the guidance line (${gap} px between their boxes), the line just above the camera preview (${over} px), the preview at the bottom; the wordmark on top`,
    Math.abs(at.title - halfway) <= 2 &&
      gap >= 16 &&
      gap <= 32 &&
      over >= 12 &&
      over <= 32 &&
      at.preview[1] === VIEWPORT.height - IDLE_PREVIEW.bottom &&
      at.buttons[0] > at.title + 200 &&
      at.wordmark < 120,
    JSON.stringify(at),
  )
  ok('idle: with nothing in view the guidance line shows the base prompt', (await tid(page, 'idle-hint').getAttribute('data-cue')) === 'base' && ((await tid(page, 'idle-hint').textContent()) ?? '').trim() === CUE_TEXT.base)
}


// ---------- browsers ----------
const camArgs = (video: string) => ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${video}`]
const ctxOpts = { viewport: VIEWPORT, deviceScaleFactor: 2, hasTouch: true } as const

async function withChromium<T>(video: string, fn: (ctx: BrowserContext) => Promise<T>): Promise<T> {
  const browser: Browser = await chromium.launch({ args: camArgs(video) })
  openBrowsers.add(browser)
  try {
    const ctx = await browser.newContext({ ...ctxOpts, permissions: ['camera'] })
    return await fn(ctx)
  } finally {
    openBrowsers.delete(browser)
    await browser.close()
  }
}

async function guarded(name: string, fn: () => Promise<void>) {
  // IPAD_CHECK_ONLY=<part of a name>: only those walk-throughs (to rerun one)
  if (process.env.IPAD_CHECK_ONLY && !name.includes(process.env.IPAD_CHECK_ONLY)) return
  group = name
  console.log(`\n== ${name}`)
  try {
    await fn()
  } catch (e) {
    ok('walk-through completed without a thrown error', false, String((e as Error).message ?? e).split('\n')[0])
  }
}

// A: the fake camera shows the C22-L label. Scan -> label -> ... -> goodbye -> idle -> cooldown -> re-scan.
async function flowScan(videos: { withQr: string }) {
  const dir = path.join(OUT, 'chromium-scan')
  await withChromium(videos.withQr, async (ctx) => {
    const page = await ctx.newPage()
    await page.clock.install({ time: WALK_DAY })
    await open(page, 'scan')
    // The camera starts, the QR code is read, the label opens by itself (no tap).
    ok('findKey reads the printed QR text', findKey(QR_TEXT) === SCAN_KEY)
    await see(page, 'screen-label', 30000)
    ok('scanning the QR opens the label with no tap', true)
    await snap(page, dir, '01-scan-opened-label')
    await walkVisit(page, { dir, key: SCAN_KEY, full: true, tag: 'scan', owned: true, motion: true })
    await snap(page, dir, '14-idle-after-goodbye')
    const stayed = await page.waitForSelector('[data-testid="screen-label"]', { timeout: 5000 }).then(
      () => false,
      () => true,
    )
    ok('same-label cooldown: the QR still in view does not reopen the label for 5 s', stayed)
    await see(page, 'screen-label', 20000)
    ok('after the cooldown the QR reopens the label (camera still alive)', true)
  })
}

// A2: the printed label at camera size (12/06). It opens its visit; in the staff panel a read is shown but never
// dispatched, with the diagnostics and the decoder's thumbnail; closing the panel lets the next read start the visit.
async function flowLabel(videos: { label: string }) {
  const dir = path.join(OUT, 'chromium-label')
  await withChromium(videos.label, async (ctx) => {
    const page = await ctx.newPage()
    await page.clock.install({ time: WALK_DAY })
    await open(page, 'label')
    await see(page, 'screen-label', 30000)
    ok('the printed label at camera size (QR 9.8 mm, 8 px a module, blurred) opens its visit with no tap', ((await tid(page, 'screen-label').first().textContent()) ?? '').includes(describe(SCAN_KEY).sentence))
    // back to idle by the idle timeout; the same label is then quiet for 10 s, time enough to open the panel
    await page.clock.fastForward((DEFAULTS.idleSeconds + 1) * 1000)
    await see(page, 'screen-idle')
    // (12/06: a read decoded between the timeout and its render used to land on idle and reopen the visit at once)
    ok('the idle timeout with the label still at the camera: idle stays (2 s), the visit does not reopen at once', (await visitWithin(page, 2000)) === null)
    await holdWordmark(page)
    await see(page, 'screen-staff')
    await sleep(2500) // reads while the panel is open, and a thumbnail refresh
    const diag = ((await tid(page, 'staff-diag').textContent()) ?? '').replace(/\s+/g, ' ')
    ok('staff panel: the last read value and its parse', diag.includes(`마지막 읽은 값 https://curlown.example/r/${SCAN_KEY}`) && diag.includes(`해석 ${SCAN_KEY}`), diag.slice(0, 160))
    ok('staff panel: a read while it is open is shown, not dispatched', diag.includes(`판단 ${SCAN_KEY} 안 보냄 · 직원 패널이 열려 있어요`), diag.slice(diag.indexOf('판단'), diag.indexOf('판단') + 60))
    ok('staff panel: decodes per second, ms per decode and frames', /해독 [\d.]+회\/초 · [\d.]+ ms\/회/.test(diag) && /받은 프레임 [1-9]\d*/.test(diag), diag.slice(0, 120))
    ok('staff panel: what happened while it was closed (a visit started)', /닫혀 있던 \d+초 동안: 해독 [1-9]\d*회/.test(diag) && diag.includes('방문 시작 1회 · 마지막 해독'), diag.slice(diag.indexOf('닫혀'), diag.indexOf('닫혀') + 140))
    const thumb = await tid(page, 'staff-roi').evaluate((c) => {
      const cv = c as HTMLCanvasElement
      const d = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data
      let lit = 0
      let green = 0
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] + d[i + 1] + d[i + 2] > 60) lit++
        if (d[i + 1] > 150 && d[i] < 80 && d[i + 2] < 140) green++
      }
      return { lit: lit / (d.length / 4), green }
    })
    ok("staff panel: the thumbnail shows the decoder's picture with the read QR outlined in green", thumb.lit > 0.3 && thumb.green > 50, JSON.stringify(thumb))
    ok('staff panel: the hint says where to hold the label', ((await tid(page, 'staff-hint').textContent()) ?? '').includes('5–8 cm'))
    await snap(page, dir, '01-staff-diagnostics')
    await tap(page, 'staff-close')
    await see(page, 'screen-label', 20000)
    ok('with the panel closed again, the same label opens its visit (after the 10 s cooldown)', true)
  })
}

// A3 (12/06): idle's live camera preview and its guidance line, and the same label shown again after 처음으로, with a
// camera the walk controls: a canvas stream (720x1280 like the upside-down iPad) showing the owner's label C21-S with
// its QR at a chosen size in px a module, a thumb over the QR (seen, never read), or nothing.
const GUIDE_KEY = 'C21-S'
type Scene = { show: boolean; ppm?: number; occ?: number }
const SCENES: Record<'none' | 'closer' | 'wait' | 'farther' | 'read' | 'cutOff', Scene> = {
  none: { show: false },
  closer: { show: true, ppm: 3.5, occ: 0.25 }, // the spike's real misses were 1.9–3.7
  wait: { show: true, ppm: 9, occ: 0.25 }, // in range (the spike read 8.6–14.9), but a thumb on it
  farther: { show: true, ppm: 18, occ: 0.25 },
  read: { show: true, ppm: 10, occ: 0 },
  cutOff: { show: true, ppm: 30, occ: 0 }, // too close to be found at all: the QR runs off the frame
}
/** Runs in the page before the app: getUserMedia gives the canvas stream; window.__feed is the scene. */
function FEED() {
  const w = window as unknown as { __feed: Scene; __feedLabel: string; __feedReal?: unknown }
  w.__feed = { show: false }
  const QC = [447.7 + 131.7 / 2, 711.3 + 131.7 / 2] // the QR's centre on the 632x1015 label (scripts/labels)
  const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
  navigator.mediaDevices.getUserMedia = async () => {
    // the browser's own fake camera too (unused), so the page is capturing, as on the iPad
    if (!w.__feedReal) w.__feedReal = await real({ video: true, audio: false }).catch((e) => String(e))
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image()
      i.onload = () => res(i)
      i.onerror = rej
      i.src = w.__feedLabel
    })
    const cv = document.createElement('canvas')
    cv.width = 720
    cv.height = 1280
    const g = cv.getContext('2d')!
    const draw = () => {
      const f = w.__feed
      g.fillStyle = 'rgb(190,170,150)'
      g.fillRect(0, 0, 720, 1280)
      if (f.show && f.ppm) {
        const k = f.ppm / 4 // the label art has 4 px a module
        g.drawImage(img, 360 - QC[0] * k, 640 - QC[1] * k, 632 * k, 1015 * k)
        if (f.occ) {
          const side = 29 * f.ppm
          g.fillStyle = 'rgb(215,170,140)'
          g.fillRect(360 - (f.occ * side) / 2, 640 - side * 0.3, f.occ * side, side * 0.6)
        }
      }
      for (let i = 0; i < 40; i++) {
        g.fillStyle = `rgb(${(Math.random() * 255) | 0},${(Math.random() * 255) | 0},${(Math.random() * 255) | 0})`
        g.fillRect(Math.random() * 720, Math.random() * 1280, 2, 2)
      }
    }
    draw()
    setInterval(draw, 66)
    return cv.captureStream(15)
  }
}
const showScene = (page: Page, sc: Scene) => page.evaluate((x) => void ((window as unknown as { __feed: Scene }).__feed = x), sc)
const cueNow = (page: Page) => tid(page, 'idle-hint').getAttribute('data-cue', { timeout: 1000 }).catch(() => null)
async function waitCue(page: Page, want: Cue, ms = 4000): Promise<boolean> {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if ((await cueNow(page)) === want) return true
    await sleep(50)
  }
  return false
}
/** A visit's label screen, not the last one fading out over idle (App.tsx, Leaving). */
const onVisit = () => Array.from(document.querySelectorAll('[data-testid="screen-label"]')).some((e) => !e.closest('[data-testid="leaving"]'))
async function visitWithin(page: Page, ms: number): Promise<number | null> {
  const t0 = Date.now()
  return page.waitForFunction(onVisit, null, { timeout: ms, polling: 30 }).then(
    () => Date.now() - t0,
    () => null,
  )
}

async function flowGuide() {
  const dir = path.join(OUT, 'chromium-guide')
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] })
  openBrowsers.add(browser)
  try {
    const ctx = await browser.newContext({ ...ctxOpts, permissions: ['camera'] })
    await ctx.route('**/__feed/label.png', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, `public/labels/${GUIDE_KEY}.png`)), contentType: 'image/png' }))
    await ctx.addInitScript(`window.__feedLabel = ${JSON.stringify(new URL('__feed/label.png', BASE).href)}`)
    await ctx.addInitScript(FEED)
    // when the line said "코드를 읽고 있어요." and when the visit opened (the page's own clock)
    await ctx.addInitScript(() => {
      const w = window as unknown as { __marks: { reading?: number; visit?: number } }
      w.__marks = {}
      new MutationObserver(() => {
        const m = w.__marks
        if (m.reading === undefined && document.querySelector('[data-testid="idle-hint"][data-cue="reading"]')) m.reading = performance.now()
        if (m.reading !== undefined && m.visit === undefined && document.querySelector('[data-testid="screen-label"]')) m.visit = performance.now()
      }).observe(document, { subtree: true, childList: true, attributes: true })
    })
    const page = await ctx.newPage()
    await page.clock.install({ time: WALK_DAY })
    await open(page, 'guide')
    await see(page, 'screen-idle')
    await page.waitForFunction(() => document.querySelector<HTMLVideoElement>('[data-testid="screen-camera"] video')!.videoWidth === 720, null, { timeout: 15000 })
    await sleep(1200)
    ok('guide: nothing in view, the line shows the base prompt', (await cueNow(page)) === 'base')
    await snap(page, dir, '01-idle-preview')

    const what = { closer: 'seen at 3.5 px a module', wait: 'in range at 9 px, a thumb on it', farther: 'seen at 18 px a module' } as const
    for (const [n, cue] of [
      ['02', 'closer'],
      ['03', 'wait'],
      ['04', 'farther'],
    ] as const) {
      await showScene(page, SCENES.none)
      await waitCue(page, 'base', 4000)
      await showScene(page, SCENES[cue])
      ok(`guide: the label ${what[cue]}: "${CUE_TEXT[cue]}"`, await waitCue(page, cue), String(await cueNow(page)))
      await sleep(300)
      await snap(page, dir, `${n}-${cue}`)
    }
    // pushed on past the frame's edges, the QR is not found at all: the line keeps asking to move it back
    await showScene(page, SCENES.cutOff)
    await sleep(1600)
    ok(`guide: from too close to cut off by the frame, the line still says "${CUE_TEXT.farther}"`, (await cueNow(page)) === 'farther', String(await cueNow(page)))

    // the read: "코드를 읽고 있어요." at once, the visit READ_DELAY_MS later
    await showScene(page, SCENES.none)
    await waitCue(page, 'base', 4000)
    await showScene(page, SCENES.read)
    ok('guide: the label in range and read: the visit opens with no tap', (await visitWithin(page, 5000)) !== null)
    const marks = await page.evaluate(() => (window as unknown as { __marks: { reading?: number; visit?: number } }).__marks)
    const held = marks.reading !== undefined && marks.visit !== undefined ? marks.visit - marks.reading : null
    ok(
      `guide: "${CUE_TEXT.reading}" shows first, the visit opens about ${READ_DELAY_MS} ms later`,
      held !== null && held >= READ_DELAY_MS - 20 && held <= READ_DELAY_MS + 250,
      `${held === null ? '-' : Math.round(held)} ms`,
    )

    // the owner's "또 다시 인식해보려고 하니까 잘 안됨": back to idle with the label still held up, it does not restart...
    await goHome(page)
    await see(page, 'screen-idle')
    ok(`guide: back on idle with the same label still held up: "${CUE_TEXT.again}"`, await waitCue(page, 'again', 3000), String(await cueNow(page)))
    ok('guide: ...and no visit while it stays (3 s)', (await visitWithin(page, 3000)) === null)
    await snap(page, dir, '06-again')
    // ...taken away 2 s and shown again, it opens at once (it used to wait out a flat 10 s)
    await showScene(page, SCENES.none)
    await sleep(2000)
    ok('guide: the line goes back to the base prompt once the label is away', (await cueNow(page)) === 'base', String(await cueNow(page)))
    await showScene(page, SCENES.read)
    const again = await visitWithin(page, 10_000)
    ok('guide: taken away 2 s and shown again, the same label opens its visit at once (< 1.5 s)', again !== null && again < 1500, `${again} ms`)
    // put away during the visit, shown 1 s after idle: at once too
    await showScene(page, SCENES.none)
    await goHome(page)
    await see(page, 'screen-idle')
    await sleep(1000)
    await showScene(page, SCENES.read)
    const after = await visitWithin(page, 10_000)
    ok('guide: put away before 처음으로 and shown 1 s after idle, it opens at once (< 1.5 s)', after !== null && after < 1500, `${after} ms`)
    await showScene(page, SCENES.none)
    await goHome(page)
    await see(page, 'screen-idle')

    // the reading line, still: the clock paused between the read and its visit
    await sleep(1500)
    await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 500))
    await scan(page, GUIDE_KEY)
    await sleep(300)
    ok(`guide: a read shows "${CUE_TEXT.reading}"`, (await cueNow(page)) === 'reading', String(await cueNow(page)))
    await snap(page, dir, '05-reading')
    await page.clock.resume()
    ok('guide: ...and its visit opens', (await visitWithin(page, 5000)) !== null)
    await goHome(page)
    await see(page, 'screen-idle')

    // staff: the preview's mirror and turn switches, for an iPad that shows it otherwise
    await sleep(600)
    await holdWordmark(page)
    await see(page, 'screen-staff')
    await sleep(1200)
    const tf = () => page.evaluate(() => getComputedStyle(document.querySelector('[data-testid="screen-camera"] video')!).transform)
    const mirrored = await tf()
    await tap(page, 'preview-mirror')
    const plain = await tf()
    await tap(page, 'preview-turn')
    const turned = await tf()
    ok(
      'staff: [미리보기 거울] and [미리보기 돌리기] change the preview (a mirror by default; off: as the camera gives it; turned: 180°)',
      mirrored === 'matrix(-1, 0, 0, 1, 0, 0)' && plain === 'none' && turned === 'matrix(-1, 0, 0, -1, 0, 0)',
      [mirrored, plain, turned].join(' | '),
    )
    const diag = ((await tid(page, 'staff-diag').textContent()) ?? '').replace(/\s+/g, ' ')
    const at = diag.indexOf('라벨 QR 크기')
    ok('staff panel: the guidance readout (the last label QR, its px a module, what the line said)', /라벨 QR 크기 [\d.]+ px\/칸 \(알맞음 7–13\)/.test(diag) && diag.includes('안내 "'), diag.slice(at, at + 120))
    // the switches as staff see them after scrolling down to them (the preview stays put over the scrolled sheet)...
    await page.screenshot({ path: path.join(dir, '08-staff-switches-scrolled.png') })
    // ...and the sheet back at the top, where the preview covers nothing
    await page.evaluate(() => document.querySelectorAll('[data-testid="screen-staff"], [data-testid="screen-staff"] *').forEach((e) => void (e.scrollTop = 0)))
    await sleep(200)
    await snap(page, dir, '07-staff-preview-switches')
    await tap(page, 'preview-turn')
    await tap(page, 'preview-mirror')
    ok('staff: both switches back, the preview is a mirror again', (await tf()) === mirrored)
    await tap(page, 'staff-close')
  } finally {
    openBrowsers.delete(browser)
    await browser.close()
  }
}

// B: no QR in view. Keypad S13-S, the staff panel, idle timeout, then [라벨 없이 둘러보기].
async function flowKeypad(videos: { noQr: string }) {
  const dir = path.join(OUT, 'chromium')
  await withChromium(videos.noQr, async (ctx) => {
    const page = await ctx.newPage()
    await page.clock.install({ time: WALK_DAY })
    await open(page, 'keypad')
    await idleShot(page, dir)
    await zoomGuards(page)

    // staff panel: 3 s hold, [설정 초기화], idle time 30 s
    await holdWordmark(page)
    await see(page, 'screen-staff')
    ok('a 3 s hold on the wordmark opens the staff panel', true)
    await snap(page, dir, '15-staff')
    const savedNow = () => page.evaluate(() => JSON.parse(localStorage.getItem('curlown.ipad.settings') ?? '{}'))
    await tap(page, 'zoom-plus')
    await tap(page, 'roi-0.6')
    await tap(page, 'idle-120')
    await tap(page, 'flip')
    await tap(page, 'preview')
    await tap(page, 'preview-mirror')
    await tap(page, 'preview-turn')
    await tap(page, 'settings-reset')
    const reset = await savedNow()
    const want = { ...DEFAULTS, flip: true, preview: true, previewMirror: false, previewTurn: true }
    ok(
      `[설정 초기화] saves zoom ${DEFAULTS.zoom}, area ${DEFAULTS.roi} and idle ${DEFAULTS.idleSeconds}, and keeps 화면 뒤집기, 카메라 보이기 and the preview's mirror and turn`,
      JSON.stringify(reset) === JSON.stringify(want),
      JSON.stringify(reset),
    )
    ok(
      '[설정 초기화] shows the defaults, with 화면 뒤집기, 카메라 보이기 and the preview switches as they were',
      (await tid(page, `roi-${DEFAULTS.roi}`).evaluate((e) => e.className.includes('bg-burgundy'))) &&
        ((await tid(page, 'flip').textContent()) ?? '').trim() === '뒤집힘' &&
        ((await tid(page, 'preview').textContent()) ?? '').trim() === '보임' &&
        ((await tid(page, 'preview-mirror').textContent()) ?? '').trim() === '거울 아님' &&
        ((await tid(page, 'preview-turn').textContent()) ?? '').trim() === '180° 돌림',
    )
    await tap(page, 'flip') // back to 그대로 for the rest of the walk
    await tap(page, 'preview') // and the camera hidden again
    await tap(page, 'preview-mirror') // the preview a mirror again
    await tap(page, 'preview-turn') // and not turned
    await tap(page, 'idle-30')
    const saved = await savedNow()
    ok('idle time 30 is saved in curlown.ipad.settings', saved.idleSeconds === 30, JSON.stringify(saved))
    await page.clock.fastForward(31_000)
    await tid(page, 'screen-staff').waitFor({ state: 'detached', timeout: 5000 }).then(
      () => ok('the staff panel closes by itself after min(60, idle seconds) = 30 s', true),
      () => ok('the staff panel closes by itself after min(60, idle seconds) = 30 s', false),
    )

    // idle timeout: a visit with no touch returns to idle after 30 s, without asking even when 처음으로's popup is up
    await tap(page, 'sample')
    await see(page, 'screen-label')
    await tap(page, 'home')
    await see(page, 'home-prompt', 5000)
    await page.clock.fastForward(20_000)
    ok('still on the label, 처음으로 still asking, after 20 s with a 30 s idle time', (await visible(page, 'screen-label')) && (await visible(page, 'home-prompt')))
    await page.clock.fastForward(11_000)
    await see(page, 'screen-idle', 6000).then(
      () => ok('no touch for 31 s returns to idle, the popup unanswered', true),
      () => ok('no touch for 31 s returns to idle, the popup unanswered', false),
    )
    await snap(page, dir, '16-idle-after-timeout')

    // keypad S13-S, the visit, the goodbye; then the sample
    await enterKeypad(page, dir, '00-keypad')
    await walkVisit(page, { dir, key: 'S13-S', full: true, tag: 'keypad' })
    await tap(page, 'sample')
    await see(page, 'screen-label')
    await sleep(1500)
    ok('[라벨 없이 둘러보기] opens the sample label', (await said(page, 'label-code')) === describe(SCAN_KEY).code)
    await snap(page, dir, '17-sample-label')
    await newLabelPrompt(page, dir)
    await ghostTaps(page, dir)
    await goHome(page)
    await see(page, 'screen-idle', 6000)
  })
}

/** A scan injected at the camera's gate (CameraLayer's window.__curlownScan): the path a decoded QR takes. */
const scan = (page: Page, key: string) => page.evaluate((k) => (window as unknown as { __curlownScan(k: string): void }).__curlownScan(k), key)
const labelCode = async (page: Page) => (await said(page, 'label-code'))

/**
 * The new-label popup (owner, 12/05 evening). Starts on the sample label (C22-L) with the page clock installed; ends
 * on a fresh W21-L label with no stamps (what ghostTaps needs).
 * - another label mid-visit asks first; [아니요] keeps the visit;
 * - that label stays quiet while it is still at the camera, and asks again once it has been away for 15 s;
 * - a third label replaces the question; [네] starts over with it;
 * - a new label while 처음으로's popup is up replaces that popup too (12/05 round 4).
 */
async function newLabelPrompt(page: Page, dir: string) {
  const sample = await labelCode(page)
  const gone = () => tid(page, 'new-label-prompt').waitFor({ state: 'detached', timeout: 5000 })
  const promptCode = async () => (await said(page, 'prompt-code'))

  await scan(page, 'S13-S')
  await see(page, 'new-label-prompt', 5000)
  ok('another label mid-visit opens the popup, with its code', (await promptCode()) === describe('S13-S').code, await promptCode())
  await popupLook(page, 'new-label-prompt', 'prompt-yes', 'prompt-no')
  ok('the popup asks "새로운 라벨이 감지되었어요. 처음부터 보여드릴까요?"', ((await tid(page, 'new-label-prompt').textContent()) ?? '').replace(/\s+/g, '').includes('새로운라벨이감지되었어요.처음부터보여드릴까요?'))
  await snap(page, dir, '19-new-label-prompt')
  await tap(page, 'prompt-no')
  await gone()
  ok('[아니요] closes the popup and keeps the visit', (await visible(page, 'screen-label')) && (await labelCode(page)) === sample)

  await scan(page, 'S13-S')
  await sleep(1200)
  ok('the declined label still at the camera does not ask again', !(await visible(page, 'new-label-prompt')))
  await page.clock.fastForward(16_000)
  await scan(page, 'S13-S')
  await see(page, 'new-label-prompt', 5000).then(
    () => ok('after 15 s away the declined label asks again', true),
    () => ok('after 15 s away the declined label asks again', false),
  )
  await scan(page, 'W21-L')
  await sleep(300)
  ok('a third label replaces the question', (await promptCode()) === describe('W21-L').code, await promptCode())
  await tap(page, 'prompt-yes')
  await gone()
  await see(page, 'screen-label')
  ok('[네] starts over with the new label', (await labelCode(page)) === describe('W21-L').code, await labelCode(page))
  await sleep(1500)
  await snap(page, dir, '20-label-after-yes')

  // the new-label popup wins over 처음으로's (owner, 12/05 round 4)
  await tap(page, 'home')
  await see(page, 'home-prompt', 5000)
  await scan(page, 'Q31-S')
  await see(page, 'new-label-prompt', 5000)
  ok('a new label while 처음으로 asks: its popup replaces the question', !(await visible(page, 'home-prompt')))
  await tap(page, 'prompt-no')
  await gone()
  ok(
    '…and after its [아니요] the visit goes on with neither popup',
    (await visible(page, 'screen-label')) && !(await visible(page, 'home-prompt')) && (await labelCode(page)) === describe('W21-L').code,
  )
}

/** Where a tap at the centre of `id` lands once the view has changed: the testid of the button there, if any. */
async function centre(page: Page, id: string) {
  const b = (await tid(page, id).first().boundingBox())!
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}
const buttonAt = (page: Page, p: { x: number; y: number }) =>
  page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('button')?.getAttribute('data-testid') ?? null, p)

/**
 * Double taps (F3). Starts on a label with no stamps.
 * - [건너뛰기] is a layout check, not a guard test: the recipe's buttons sit on the nav's band, under [건너뛰기]'s row
 *   (round 9, the 첫레시피 file), so its spot holds no button on the recipe and a double tap there stops on the recipe
 *   whether or not the guard is on. It fails if a button moves back under it.
 * - A double tap on a floating stamp letter (round 17, in place of the picker sheet, whose last option sat over [다
 *   골랐어요]): the first tap sends the letter flying and while it flies the letters and slots take no tap, so the
 *   second lands on nothing. It must store the stamp once and stay on the label. The letters now float clear of every
 *   label button (the summary notes what is under the second tap), so this no longer exercises the ghost-tap guard
 *   itself on the label; tests/ipadTapGuard.test.ts does.
 */
async function ghostTaps(page: Page, dir: string) {
  await settle()
  const skip = await centre(page, 'label-done')
  await tid(page, 'label-done').dblclick()
  await see(page, 'screen-recipe')
  await sleep(GUARD_MS + 100)
  const underSkip = await buttonAt(page, skip)
  ok(
    "layout: [건너뛰기]'s spot holds no button on the recipe, so a double tap there stops on the recipe",
    underSkip === null && (await visible(page, 'screen-recipe')) && !(await visible(page, 'screen-steps')),
    underSkip ? `the second tap lands on ${underSkip}` : '',
  )
  await snap(page, dir, '18-after-double-tap-skip')
  await goHome(page)
  await see(page, 'screen-idle', 6000)

  await tap(page, 'sample')
  await see(page, 'screen-label')
  const title = STAMP_QUESTIONS.BAL.title
  await tap(page, `stamp-${title}`)
  await see(page, 'stamp-float')
  await settle()
  const last = await centre(page, 'float-D')
  await tid(page, 'float-D').dblclick()
  await tid(page, 'stamp-float').waitFor({ state: 'detached', timeout: 5000 })
  await sleep(GUARD_MS + 100)
  notes.push(`double tap: the second tap on a floating letter (D) lands on ${(await buttonAt(page, last)) ?? 'no button'} of the label once the letters go`)
  ok(
    'double tap: a double tap on a floating letter stores it once and stays on the label',
    (await visible(page, 'screen-label')) && !(await visible(page, 'screen-recipe')) && (await said(page, `stamp-letter-${title}`)) === 'D',
  )
}

// Offline: load once, go offline, reload.
async function flowOffline(videos: { noQr: string }) {
  const dir = path.join(OUT, 'chromium-offline')
  await withChromium(videos.noQr, async (ctx) => {
    const page = await ctx.newPage()
    await open(page, 'offline')
    await see(page, 'screen-idle')
    const swReady = await page.evaluate(
      (ms) => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise<boolean>((r) => setTimeout(() => r(false), ms))]),
      SW_READY_MS,
    )
    ok(`the service worker is ready within ${SW_READY_MS / 1000} s`, swReady)
    if (!swReady) throw new Error('service worker never became ready')
    const cached = await page.evaluate(async () => (await caches.keys()).length)
    ok('the service worker saved the app on the first load', cached > 0, `${cached} cache(s)`)
    await ctx.setOffline(true)
    const blocked = await page.evaluate(() => fetch('/curlown/__nope__?x=' + Date.now()).then(() => false, () => true))
    ok('offline really blocks the network: an uncached URL fails to load', blocked)
    await page.reload()
    await see(page, 'screen-idle', 15000)
    ok('offline reload renders the idle screen', true)
    baseline.set(page, await page.evaluate(() => ({ history: history.length, url: location.href })))
    // the staff panel says the app is ready for the Wi-Fi to be off (F9)
    await holdWordmark(page)
    await see(page, 'screen-staff')
    await page.waitForFunction(() => !document.querySelector('[data-testid="staff-status"]')?.textContent?.includes('확인 중'), null, { timeout: 5000 }).catch(() => {})
    const status = (await tid(page, 'staff-status').textContent()) ?? ''
    ok('offline, the staff panel shows 오프라인 준비: 됨', status.includes('오프라인 준비: 됨'), status.slice(status.indexOf('오프라인')))
    await snap(page, dir, '00-offline-staff')
    await tap(page, 'staff-close')
    await tid(page, 'screen-staff').waitFor({ state: 'detached', timeout: 5000 })
    // a keypad visit must still work offline
    await tap(page, 'sample')
    await see(page, 'screen-label')
    ok('the label opens offline', true)
    await snap(page, dir, '01-offline-label')
    await ctx.setOffline(false)
  })
}

/**
 * The show's dates (owner, 12/06 round 9): today follows the device's date, so on the final review (8 Dec, 18:00), each
 * exhibition day (9–14 Dec) and the day after (15 Dec) the 오늘 hero says that date, THIS WEEK is the week with it in it
 * (14 Dec starts the next one, 14–20), the 레시피 week agrees and the 케어 수첩 shows December with that day marked.
 */
const SHOW_DAYS: [Date, string][] = [
  [new Date(2026, 11, 8, 18, 0), '12-08-1800'],
  [new Date(2026, 11, 9, 10, 0), '12-09'],
  [new Date(2026, 11, 10, 10, 0), '12-10'],
  [new Date(2026, 11, 11, 10, 0), '12-11'],
  [new Date(2026, 11, 12, 10, 0), '12-12'],
  [new Date(2026, 11, 13, 10, 0), '12-13'],
  [new Date(2026, 11, 14, 10, 0), '12-14'],
]
/** The days whose 레시피 week and 케어 수첩 are shot too. */
const SHOW_FULL = ['12-08-1800', '12-09', '12-14']
async function flowShowDays(videos: { noQr: string }) {
  const dir = path.join(OUT, 'show-days')
  // one browser, a context (so a clock) per day
  await withChromium(videos.noQr, async (first) => {
    await first.close()
    const browser = first.browser()!
    for (const [day, name] of SHOW_DAYS) {
      const ctx = await browser.newContext({ ...ctxOpts, permissions: ['camera'] })
      try {
        const page = await ctx.newPage()
        await page.clock.install({ time: day })
        await open(page, `show ${name}`)
        await see(page, 'screen-idle')
        await tap(page, 'sample')
        await see(page, 'screen-label')
        await tap(page, 'label-done')
        await see(page, 'screen-recipe')
        await tap(page, 'recipe-done')
        await see(page, 'week')
        await sleep(500)
        const d = day.getDate()
        const mon = d - ((day.getDay() + 6) % 7)
        const weekWant = Array.from({ length: 7 }, (_, i) => mon + i).join()
        const sentence = await textOf(page, 'today-sentence')
        const want = `오늘은2026년12월${d}일${'일월화수목금토'[day.getDay()]}요일,워시데이입니다.`
        const week = await page.evaluate(() =>
          Array.from(document.querySelectorAll('[data-testid="week"] [data-d]')).map((e) => ({ d: Number(e.getAttribute('data-d')), care: e.getAttribute('data-care'), today: e.hasAttribute('data-today') })),
        )
        ok(
          `${name}: the 오늘 hero says ${d} December, a wash day; THIS WEEK is ${mon}–${mon + 6} with ${d} today and its wash dot`,
          sentence === want && week.map((w) => w.d).join() === weekWant && week.filter((w) => w.today).map((w) => `${w.d} ${w.care}`).join() === `${d} wash`,
          `${sentence} ${JSON.stringify(week)}`,
        )
        await snap(page, dir, `${name}-today`)
        if (!SHOW_FULL.includes(name)) continue
        await tap(page, 'tab-recipes')
        await see(page, 'cal-calendar')
        await sleep(500)
        const cal = await page.evaluate(() =>
          Array.from(document.querySelectorAll('[data-testid="cal-window"] [data-row]:not([inert]) [data-d]')).map((e) => `${e.getAttribute('data-d')}${e.getAttribute('data-care') ? ':' + e.getAttribute('data-care') : ''}`),
        )
        const weekCares = week.map((w) => `${w.d}${w.care ? ':' + w.care : ''}`)
        ok(`${name}: the 레시피 week is the same week, the same cares`, cal.join() === weekCares.join(), `${cal} / ${weekCares}`)
        await snap(page, dir, `${name}-recipes`)
        await tap(page, 'tab-mycurl')
        await see(page, 'care-book')
        await tid(page, 'care-book').scrollIntoViewIfNeeded()
        await sleep(400)
        const book = await page.evaluate((d) => {
          const head = document.querySelector('[data-testid="care-book"]')!.previousElementSibling!.textContent ?? ''
          const today = document.querySelector(`[data-testid="book-${d}"]`)!
          return {
            head: head.replace(/\s+/g, ''),
            today: today.getAttribute('data-mark'),
            underline: today.querySelectorAll('[data-testid="today-mark"]').length,
            stickers: document.querySelectorAll('[data-testid="care-book"] [data-mark="sticker"]').length,
            caption: (document.querySelector('[data-testid="care-book-caption"]')?.textContent ?? '').replace(/\s+/g, ''),
          }
        }, d)
        ok(
          `${name}: the 케어 수첩 is December's (12월 케어 수첩), ${d} today's wash with its date underlined, the caption counts the stickers`,
          book.head === '12월케어수첩' && book.today === 'today' && book.underline === 1 && book.caption.endsWith(`12월스티커${book.stickers}장`),
          JSON.stringify(book),
        )
        await snap(page, dir, `${name}-mycurl`)
      } finally {
        await ctx.close()
      }
    }
  })
}

// WebKit: Safari-only rendering risks (mask with feComponentTransfer, SVG pattern seams). No fake camera there, so keypad only.
async function flowWebkit() {
  const dir = path.join(OUT, 'webkit')
  const browser = await webkit.launch()
  openBrowsers.add(browser)
  try {
    const ctx = await browser.newContext(ctxOpts)
    const page = await ctx.newPage()
    await page.clock.install({ time: WALK_DAY })
    await open(page, 'webkit')
    await idleShot(page, dir)
    await zoomGuards(page)
    await enterKeypad(page, null, '')
    await walkVisit(page, { dir, key: 'S13-S', full: false, tag: 'webkit' })
    await strandInk(browser)
    await tap(page, 'sample')
    await see(page, 'screen-label')
    await sleep(1500)
    ok('WebKit: the sample opens the label', (await said(page, 'label-code')) === describe(SCAN_KEY).code)
    await snap(page, dir, '17-sample-label')
  } finally {
    openBrowsers.delete(browser)
    await browser.close()
  }
}

// Side by side: chromium | webkit for the screens the art review worried about.
const COMPARE = ['01-idle', '02-label-strand-end', '06-recipe-mid', '07-steps', '11-tab-mycurl']
function compare() {
  const dir = path.join(OUT, 'compare')
  fs.mkdirSync(dir, { recursive: true })
  for (const n of COMPARE) {
    const a = path.join(OUT, 'chromium', `${n}.png`)
    const b = path.join(OUT, 'webkit', `${n}.png`)
    if (!fs.existsSync(a) || !fs.existsSync(b)) {
      ok(`compare: ${n} exists in both browsers`, false, 'missing screenshot')
      continue
    }
    execFileSync(FFMPEG, ['-y', '-v', 'error', '-i', a, '-i', b, '-filter_complex', 'hstack=inputs=2', path.join(dir, `${n}.png`)])
  }
}

// ---------- main ----------
let finishing = false
async function finish(): Promise<never> {
  if (finishing) return new Promise<never>(() => {}) // the first finish() owns the summary and the exit
  finishing = true
  killServer() // first: nothing below may leave the preview server running
  setTimeout(() => process.exit(1), 10_000).unref() // hard fallback if anything below hangs
  await Promise.race([closeBrowsers(), sleep(5000)])
  const failed = results.filter((r) => !r.pass)
  const lines = [
    `ipad:check ${results.length - failed.length}/${results.length} assertions passed`,
    ...failed.map((r) => `FAIL [${r.group}] ${r.name}${r.detail ? ` (${r.detail})` : ''}`),
    ...notes.map((n) => `note: ${n}`),
    `screenshots: ${path.relative(ROOT, OUT)}`,
  ]
  fs.mkdirSync(OUT, { recursive: true })
  fs.writeFileSync(path.join(OUT, 'summary.txt'), lines.join('\n') + '\n')
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ results, notes }, null, 2))
  console.log('\n' + lines.join('\n'))
  process.exit(failed.length ? 1 : 0)
}

async function main() {
  fs.rmSync(OUT, { recursive: true, force: true })
  fs.mkdirSync(OUT, { recursive: true })
  const videos = await buildVideos()
  await startServer()
  group = 'build'
  distFonts()
  await guarded('Chromium: scan -> flow', () => flowScan(videos))
  await guarded('Chromium: the printed label at camera size, staff diagnostics', () => flowLabel(videos))
  await guarded("Chromium: idle's camera preview, its guidance line, the same label again", flowGuide)
  await guarded('Chromium: keypad, staff, idle timeout', () => flowKeypad(videos))
  await guarded('Chromium: offline', () => flowOffline(videos))
  await guarded('WebKit: keypad flow', flowWebkit)
  await guarded('Chromium and WebKit: the pen, frame by frame', flowPen)
  await guarded('Chromium and WebKit: the stamp pages', flowStamps)
  await guarded('Chromium and WebKit: the floating stamp letters', flowFloat)
  await guarded("Chromium: the show's dates", () => flowShowDays(videos))
  group = 'compare'
  compare()
  group = 'page'
  ok('no uncaught page errors', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '))
  await finish()
}

// Whatever happens (Ctrl-C, kill, a throw, a hang), the browsers are closed, the preview server is killed and the exit code is 1.
process.on('exit', killServer) // an unhandled rejection anywhere must not orphan the detached server
for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sig, () => {
    group = 'run'
    ok(`interrupted by ${sig}`, false)
    void finish()
  })
}
setTimeout(() => {
  group = 'run'
  ok(`finished within the ${WATCHDOG_MS / 1000} s watchdog`, false, 'hung')
  void finish()
}, WATCHDOG_MS).unref()

main().catch((e) => {
  console.error(e)
  group = 'run'
  ok('check ran without a fatal error', false, String((e as Error).message ?? e).split('\n')[0])
  void finish()
})
