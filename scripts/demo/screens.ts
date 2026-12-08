// Captures every main screen of the prototype as a 2x PNG, plus a contact sheet.
//
//   npm run dev                          (the app on http://127.0.0.1:5199)
//   npm run screens [outDir] [url]       → screens/ by default
//
// Same walk as the presentation recorder, without the pacing: a 393×852
// viewport is full-bleed, so each page shot is exactly the phone screen.
import { mkdirSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { chromium, type Page } from 'playwright'
import ffmpegPath from 'ffmpeg-static'

const OUT = process.argv[2] ?? 'screens'
const TARGET = process.argv[3] ?? 'http://127.0.0.1:5199/'
const VIEW = { width: 393, height: 852 }
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

let page: Page
const shots: string[] = []

async function shot(name: string, settle = 700) {
  await sleep(settle)
  const file = `${OUT}/${String(shots.length + 1).padStart(2, '0')}-${name}.png`
  await page.screenshot({ path: file })
  shots.push(file)
  console.log(file)
}

const nav = (name: string) => page.getByRole('navigation').getByRole('button', { name, exact: true })
const button = (name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).first()
const option = (text: string) => page.getByRole('dialog').locator('label').filter({ hasText: text }).first()
async function answer(...labels: string[]) {
  for (const label of labels) await option(label).click()
}
async function scrollMain(to: number) {
  await page.evaluate((to) => {
    const el = document.querySelector('main')
    if (el) el.scrollTop = to
  }, to)
}

async function walk() {
  await page.goto(TARGET)
  await sleep(400)
  await shot('splash', 300)
  await button('다음').waitFor({ timeout: 8000 })
  await shot('onboarding-1')
  await button('다음').click()
  await shot('onboarding-2')
  await button('다음').click()
  await shot('onboarding-3')
  await button('컬로운 시작하기').click()

  await page.getByRole('heading', { name: '내 컬 레시피는 아직 백지예요' }).waitFor()
  await shot('home-before')
  await button('진단 시작하기').click()
  await shot('diagnosis-intro')
  await button('진단 시작').click()
  await page.getByRole('heading', { name: '어떤 시술을 해 봤어요?' }).waitFor()
  await shot('q-treatment')
  await answer('없음')
  await button('다음').click()
  await shot('q-pattern')
  await answer('곱슬(C)')
  await button('다음').click()
  await shot('q-thickness')
  await answer('보통')
  await button('다음').click()
  await answer('많다')
  await button('다음').click()
  await shot('q-goal')
  for (const labels of [['컬 정의'], ['중성'], ['잘 모르겠어요'], ['부드러워요', '탄탄해요']]) {
    await answer(...labels)
    await button('다음').click()
    await sleep(300)
  }
  await page.getByRole('heading', { name: '적신 머리가 마르는 데 얼마나 걸려요?' }).waitFor()
  await answer('오래')
  await button('결과 보기').click()
  await page.getByRole('heading', { name: '컬을 읽는 중이에요' }).waitFor()
  await shot('loading', 400)
  await page.getByRole('heading', { name: '내 컬 카드가 나왔어요' }).waitFor({ timeout: 8000 })
  await shot('result-long', 1200)
  await page.getByRole('radio', { name: '짧은 머리' }).click()
  await shot('result-short', 900)
  await page.getByRole('radio', { name: '긴 머리' }).click()

  await button('내 레시피 보기').click()
  await shot('recipes')
  await button(/기본 워시데이/).click()
  await page.getByRole('button', { name: '일정에 추가' }).waitFor()
  await shot('recipe-detail')
  await scrollMain(640)
  await shot('recipe-detail-steps')
  await scrollMain(0)
  await button('일정에 추가').click()
  await page.getByRole('dialog', { name: '루틴 설정' }).waitFor()
  await shot('routine-sheet')
  await button('추천대로 채우기').click()
  await sleep(600)

  await nav('내 컬').click()
  await page.getByRole('heading', { name: '케어 일정' }).waitFor()
  await shot('my-curl')
  await page.getByRole('heading', { name: '케어 일정' }).scrollIntoViewIfNeeded()
  await shot('care-week')
  await button('스티커 수첩').click()
  await shot('care-month')

  await nav('읽을거리').click()
  await shot('reading')
  await button('읽어 보기').click()
  await shot('article')

  await nav('내 컬').click()
  await button('재료함 열기').click()
  await page.getByRole('heading', { name: '내 재료함' }).waitFor()
  await shot('products')
  await button('제품 정보 보기').click()
  await shot('product-sheet')
  await page.getByRole('dialog').getByRole('button', { name: '닫기' }).click()

  await nav('오늘').click()
  await page.getByRole('heading', { name: '이번 주 케어' }).waitFor()
  await shot('home-after')
  await page.getByRole('heading', { name: '이번 주 케어' }).scrollIntoViewIfNeeded()
  await shot('home-after-care')
}

rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ channel: 'chromium' })
const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 2, reducedMotion: 'reduce' })
page = await context.newPage()
try {
  await walk()
} finally {
  await browser.close()
}

// Contact sheet: six phones per row.
const cols = 6
const layout = shots.map((_, i) => {
  const x = i % cols === 0 ? '0' : Array.from({ length: i % cols }, (_, k) => `w${k}`).join('+')
  const y = i < cols ? '0' : Array.from({ length: Math.floor(i / cols) }, (_, k) => `h${k * cols}`).join('+')
  return `${x}_${y}`
})
execFileSync(ffmpegPath as unknown as string, [
  '-hide_banner', '-loglevel', 'error', '-y',
  ...shots.flatMap((f) => ['-i', f]),
  '-filter_complex',
  `${shots.map((_, i) => `[${i}]scale=262:568[s${i}]`).join(';')};${shots.map((_, i) => `[s${i}]`).join('')}xstack=inputs=${shots.length}:layout=${layout.join('|')}:fill=white`,
  `${OUT}/contact-sheet.png`,
])
console.log(`${shots.length} screens → ${OUT}/contact-sheet.png`)
