// Records the prototype as a presentation video: the phone screen only, at 2x.
//
//   npm run dev                    (the app on http://127.0.0.1:5199)
//   npm run demo-video [url]       → demo-video/
//
// A 393×852 viewport is full-bleed in the app, so the page is exactly the phone
// screen. Frames come from CDP captureScreenshot with a 2x clip (786×1704):
// Chromium's screencast and Playwright's recordVideo both deliver 1x frames.
// Each frame keeps its capture time; ffmpeg resamples them to a steady 30fps.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { chromium, type CDPSession, type Locator, type Page } from 'playwright'
import ffmpegPath from 'ffmpeg-static'

const TARGET = process.argv[2] ?? 'http://127.0.0.1:5199/'
const OUT = 'demo-video'
const FRAMES = `${process.env.CLAUDE_JOB_DIR ? `${process.env.CLAUDE_JOB_DIR}/tmp` : tmpdir()}/curlown-demo-frames`
const VIEW = { width: 393, height: 852 }
const SCALE = 2
const FPS = 30

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const now = () => performance.now() / 1000

/** Captures 2x frames in a loop. Paused time is cut out of the timeline. */
class Recorder {
  frames: { file: string; t: number }[] = []
  marks: { name: string; t: number }[] = []
  private offset = 0
  private pausedAt = 0
  private paused = false
  private running = true
  private done: Promise<void> | null = null
  private cdp: CDPSession
  constructor(cdp: CDPSession) {
    this.cdp = cdp
  }

  time() {
    return (this.paused ? this.pausedAt : now()) - this.offset
  }
  start() {
    this.offset = now()
    this.done = this.loop()
  }
  private async loop() {
    const clip = { x: 0, y: 0, ...VIEW, scale: SCALE }
    while (this.running) {
      if (this.paused) {
        await sleep(15)
        continue
      }
      const t = this.time()
      const { data } = await this.cdp.send('Page.captureScreenshot', { format: 'png', clip, optimizeForSpeed: true })
      if (this.paused || !this.running) continue
      const file = `${FRAMES}/f${String(this.frames.length).padStart(6, '0')}.png`
      writeFileSync(file, Buffer.from(data, 'base64'))
      this.frames.push({ file, t })
    }
  }
  pause() {
    this.pausedAt = now()
    this.paused = true
  }
  resume() {
    this.offset += now() - this.pausedAt
    this.paused = false
  }
  mark(name: string) {
    this.marks.push({ name, t: this.time() })
  }
  async stop() {
    const end = this.time()
    this.running = false
    await this.done
    return end
  }
}

/**
 * A sky tap ring on every press, and no scrollbars. Runs in the page before its
 * own scripts, when the document has no <html> yet: the style waits for the DOM.
 */
function pageSetup() {
  document.addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style')
    style.textContent = '*::-webkit-scrollbar{display:none!important}*{scrollbar-width:none!important}'
    document.head.append(style)
  })
  document.addEventListener(
    'pointerdown',
    (e) => {
      const ring = document.createElement('div')
      ring.style.cssText = `position:fixed;left:${e.clientX - 22}px;top:${e.clientY - 22}px;width:44px;height:44px;border-radius:50%;background:rgba(175,199,217,0.5);pointer-events:none;z-index:2147483647;transform:scale(0.6);transition:transform 260ms ease-out,opacity 320ms ease-out`
      document.documentElement.append(ring)
      requestAnimationFrame(() => requestAnimationFrame(() => (ring.style.transform = 'scale(1)')))
      setTimeout(() => (ring.style.opacity = '0'), 380)
      setTimeout(() => ring.remove(), 800)
    },
    true,
  )
}

async function run() {
  rmSync(FRAMES, { recursive: true, force: true })
  mkdirSync(FRAMES, { recursive: true })
  const browser = await chromium.launch({ channel: 'chromium', args: ['--hide-scrollbars'] })
  const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: SCALE })
  await context.addInitScript(pageSetup)
  const page = await context.newPage()
  const rec = new Recorder(await context.newCDPSession(page))
  await sequence(page, rec)
  const end = await rec.stop()
  await browser.close()
  return { rec, end }
}

// ——— human-paced actions ———

let page: Page
const hold = (ms: number) => sleep(ms)

/** Moves to the element's center, pauses like a person, presses. */
async function tap(target: Locator, before = 380) {
  await target.waitFor({ state: 'visible' })
  const box = (await target.boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y, { steps: 6 })
  await sleep(before)
  // A real finger rests a moment, so the ring shows on the button before the screen changes.
  await page.mouse.down()
  await sleep(150)
  await page.mouse.up()
}

/** Eases the app's scroll container (main) by `by` px over `ms`. */
async function scroll(by: number, ms: number) {
  await page.evaluate(
    ([by, ms]) =>
      new Promise<void>((resolve) => {
        const el = document.querySelector('main')!
        const from = el.scrollTop
        const to = Math.max(0, Math.min(el.scrollHeight - el.clientHeight, from + by))
        const t0 = performance.now()
        const step = (t: number) => {
          const k = Math.min(1, (t - t0) / ms)
          const e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2
          el.scrollTop = from + (to - from) * e
          if (k < 1) requestAnimationFrame(step)
          else resolve()
        }
        requestAnimationFrame(step)
      }),
    [by, ms] as const,
  )
}

/** Scrolls main so `target` sits `top` px below the top of the screen. */
async function scrollTo(target: Locator, top: number, ms: number) {
  const box = (await target.boundingBox())!
  await scroll(box.y - top, ms)
}

const nav = (name: string) => page.getByRole('navigation').getByRole('button', { name, exact: true })
/** String names match exactly ('진단 시작' is not '진단 시작하기'); regexes match loosely. */
const button = (name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).first()
const option = (text: string) => page.getByRole('dialog').locator('label').filter({ hasText: text }).first()

async function answer(...labels: string[]) {
  for (const label of labels) await tap(option(label), 320)
}

async function sequence(p: Page, rec: Recorder) {
  page = p
  await page.goto(TARGET)
  await page.getByText('your own curl recipe.').waitFor()
  rec.start()

  // 1. Splash, then three onboarding screens.
  rec.mark('01-splash-onboarding')
  await button('다음').waitFor({ timeout: 8000 })
  await hold(1750)
  await tap(button('다음'))
  await hold(1750)
  await tap(button('다음'))
  await hold(1750)
  await tap(button('컬로운 시작하기'))

  // 2. Home before diagnosis, then 진단 시작.
  await page.getByRole('heading', { name: '내 컬 레시피는 아직 백지예요' }).waitFor()
  rec.mark('02-home-start')
  await hold(1900)
  await tap(button('진단 시작하기'))
  await hold(1600)

  // 3. Diagnosis: four questions on camera, the middle ones off camera, then the
  // last question and the loading screen. Like the later sections, the clip opens
  // on the screen before, with the tap that enters it.
  rec.mark('03-diagnosis')
  await tap(button('진단 시작'))
  await page.getByRole('heading', { name: '어떤 시술을 해 봤어요?' }).waitFor()
  for (const [labels, heading] of [
    [['없음'], '마른 머리의 컬은 어떤 모양이에요?'],
    [['곱슬(C)'], '머리카락 굵기는 어때요?'],
    [['보통'], '숱은 얼마나 돼요?'],
    [['많다'], '컬로운에서 어떤 걸 해 보고 싶어요?'],
  ] as const) {
    await hold(450)
    await answer(...labels)
    await hold(280)
    await tap(button('다음'), 220)
    await page.getByRole('heading', { name: heading }).waitFor()
  }
  await hold(700)
  rec.pause()
  for (const labels of [['컬 정의'], ['중성'], ['잘 모르겠어요'], ['부드러워요', '탄탄해요']]) {
    for (const label of labels) await option(label).click()
    await button('다음').click()
    await sleep(450)
  }
  await page.getByRole('heading', { name: '적신 머리가 마르는 데 얼마나 걸려요?' }).waitFor()
  await sleep(400)
  rec.resume()
  await hold(650)
  await answer('오래')
  await hold(280)
  await tap(button('결과 보기'), 220)
  await page.getByRole('heading', { name: '컬을 읽는 중이에요' }).waitFor()
  await hold(1600)

  // 4. Result card C·2·3, length toggle once each way. Opens on the end of the
  // loading screen so the card's rise plays inside the clip.
  rec.mark('04-result-card')
  await page.getByRole('heading', { name: '내 컬 카드가 나왔어요' }).waitFor({ timeout: 8000 })
  await hold(2000)
  await tap(page.getByRole('radio', { name: '짧은 머리' }))
  await hold(1500)
  await tap(page.getByRole('radio', { name: '긴 머리' }))
  await hold(1400)

  // 5. 내 레시피 보기 → recipe detail → 일정에 추가 → 추천대로 채우기.
  rec.mark('05-recipe-schedule')
  await tap(button('내 레시피 보기'))
  await hold(1200)
  await tap(button(/기본 워시데이/))
  await page.getByRole('button', { name: '일정에 추가' }).waitFor()
  await hold(1100)
  await scroll(640, 1500)
  await hold(600)
  await scroll(-640, 1000)
  await hold(300)
  await tap(button('일정에 추가'))
  await page.getByRole('dialog', { name: '루틴 설정' }).waitFor()
  await hold(1500)
  await tap(button('추천대로 채우기'))
  await hold(1100)

  // 6. 내 컬 → weekly care schedule → 월간.
  rec.mark('06-my-schedule')
  await tap(nav('내 컬'))
  await page.getByRole('heading', { name: '케어 일정' }).waitFor()
  await hold(900)
  await scrollTo(page.getByRole('heading', { name: '케어 일정' }), 110, 1100)
  await hold(1300)
  await tap(button('스티커 수첩'))
  await hold(2000)

  // 7. 읽을거리: scroll the grid, open the featured article, read a little.
  rec.mark('07-reading')
  await tap(nav('읽을거리'))
  await hold(1000)
  await scroll(900, 1800)
  await hold(400)
  await scroll(-900, 1000)
  await hold(250)
  await tap(button('읽어 보기'))
  await hold(1200)
  await scroll(560, 1500)
  await hold(900)

  // 8. 내 재료함 (from 내 컬): switch category, open one product.
  rec.mark('08-products')
  await tap(nav('내 컬'))
  await hold(400)
  await scrollTo(button('재료함 열기'), 200, 900)
  await tap(button('재료함 열기'))
  await hold(1100)
  await tap(page.getByRole('button', { name: '컨디셔너', exact: true }))
  await hold(1200)
  await tap(button('제품 정보 보기'))
  await hold(2000)

  // 9. Home after diagnosis, holding on 이번 주 케어.
  await tap(page.getByRole('dialog').getByRole('button', { name: '닫기' }))
  await hold(600)
  rec.mark('09-home-after')
  await tap(nav('오늘'))
  await page.getByRole('heading', { name: '이번 주 케어' }).waitFor()
  await hold(1000)
  await scrollTo(page.getByRole('heading', { name: '이번 주 케어' }), 120, 1200)
  await hold(2400)
}

// ——— encoding ———

const ENCODE = [
  '-vf', `fps=${FPS},scale=out_color_matrix=bt709:out_range=tv,format=yuv420p`,
  '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-r', String(FPS),
  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
  '-movflags', '+faststart', '-an',
]

/** Encodes the frames shown between `from` and `to` (timeline seconds) into an MP4. */
function encode(frames: { file: string; t: number }[], from: number, to: number, out: string) {
  const inRange = frames.filter((f, i) => (frames[i + 1]?.t ?? to) > from && f.t < to)
  const lines = ['ffconcat version 1.0']
  inRange.forEach((f, i) => {
    const start = Math.max(f.t, from)
    const end = Math.min(inRange[i + 1]?.t ?? to, to)
    lines.push(`file '${f.file}'`, `duration ${(end - start).toFixed(4)}`)
  })
  lines.push(`file '${inRange.at(-1)!.file}'`)
  const list = `${FRAMES}/${out.replace(/\W+/g, '_')}.txt`
  writeFileSync(list, lines.join('\n'))
  execFileSync(ffmpegPath as unknown as string, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, ...ENCODE, out])
}

function firstFrame(video: string, png: string) {
  execFileSync(ffmpegPath as unknown as string, ['-hide_banner', '-loglevel', 'error', '-y', '-i', video, '-frames:v', '1', png])
}

const { rec, end } = await run()
mkdirSync(`${OUT}/clips`, { recursive: true })
mkdirSync(`${OUT}/first-frames`, { recursive: true })
const full = `${OUT}/curlown-demo.mp4`
encode(rec.frames, 0, end, full)
firstFrame(full, `${OUT}/first-frames/00-full.png`)
rec.marks.forEach((m, i) => {
  const to = rec.marks[i + 1]?.t ?? end
  const clip = `${OUT}/clips/${m.name}.mp4`
  encode(rec.frames, m.t, to, clip)
  firstFrame(clip, `${OUT}/first-frames/${m.name}.png`)
})
// Every video's first frame side by side, for a quick look.
const firsts = ['00-full', ...rec.marks.map((m) => m.name)].map((n) => `${OUT}/first-frames/${n}.png`)
const half = Math.ceil(firsts.length / 2)
const layout = firsts.map((_, i) => `${i % half === 0 ? '0' : Array.from({ length: i % half }, (_, k) => `w${k}`).join('+')}_${i < half ? '0' : 'h0'}`)
execFileSync(ffmpegPath as unknown as string, [
  '-hide_banner', '-loglevel', 'error', '-y',
  ...firsts.flatMap((f) => ['-i', f]),
  '-filter_complex', `${firsts.map((_, i) => `[${i}]scale=262:568[s${i}]`).join(';')};${firsts.map((_, i) => `[s${i}]`).join('')}xstack=inputs=${firsts.length}:layout=${layout.join('|')}:fill=gray`,
  `${OUT}/first-frames/contact-sheet.png`,
])

const gaps = rec.frames.slice(1).map((f, i) => f.t - rec.frames[i].t)
console.log(`full: ${end.toFixed(1)}s, ${rec.frames.length} frames (${(rec.frames.length / end).toFixed(1)} captured/s, longest gap ${(Math.max(...gaps) * 1000).toFixed(0)}ms)`)
for (const [i, m] of rec.marks.entries()) console.log(`${m.name}: ${m.t.toFixed(1)}–${(rec.marks[i + 1]?.t ?? end).toFixed(1)}s`)
const slow = gaps.flatMap((g, i) => (g > 0.07 ? [`${rec.frames[i].t.toFixed(2)}s +${(g * 1000).toFixed(0)}ms`] : []))
console.log(`capture gaps over 70ms: ${slow.length ? slow.join(', ') : 'none'}`)
rmSync(FRAMES, { recursive: true, force: true })
