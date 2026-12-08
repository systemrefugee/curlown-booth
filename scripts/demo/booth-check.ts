// Dry-run walk through the booth page in Chromium, at the Galaxy Tab S8's width (800 CSS px; 1180 tall under Chrome's
// bar). Never connects to or prints on a printer.
//
//   npx vite --port 5291 --strictPort      (or npm run dev, then pass its URL)
//   npm run booth:check [url]              → screens/booth-*.png
//
// Checks the iPad look (12/07): circle answers in the combos with the label's words, [처음으로] asking first, the result
// as the iPad's label screen. W → FINE → DENSE → LONG gives W13; 출력하기 in dry run shows a 632 × 1015 bitmap whose
// corner is white (offset applied), with the per-print number stamped; the print switch is off.
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { ACTIVE_PROFILE, PROFILES } from '../../src/booth/print/settings.ts'

const URL = process.argv[2] ?? 'http://localhost:5291/booth.html'
const fail = (msg: string) => { console.error(`booth check FAILED: ${msg}`); process.exit(1) }

mkdirSync('screens', { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 800, height: 1180 } })
page.on('pageerror', (e) => fail(`page error: ${e.message}`))
await page.goto(URL)

if (!(await page.getByText('소요시간 30초').isVisible())) fail('idle: 소요시간 30초 missing')
if (!(await page.getByTestId('idle-title').isVisible())) fail('idle: headline missing')
await page.getByTestId('start').click()
await page.getByTestId('screen-curl').waitFor()
const curl = await page.locator('[data-testid^="choice-"]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-testid')}:${e.getAttribute('data-combo')}`))
if (curl.join() !== 'choice-W:0,choice-C:1,choice-S:2,choice-straight:3,choice-unknown:0') fail(`curl choices ${curl}`)
if (!(await page.getByRole('button', { name: /WAVY.*물결/ }).isVisible())) fail('the curl circle does not carry WAVY over 물결')
if (await page.getByTestId('back').count()) fail('이전 on the first question')
if (!(await page.getByTestId('home').isVisible())) fail('처음으로 missing on the questions')
await page.getByTestId('home').click()
await page.getByTestId('home-prompt').waitFor()
await page.getByTestId('home-no').click()
if (!(await page.getByTestId('screen-curl').isVisible())) fail('아니요 left the question')
await page.screenshot({ path: 'screens/booth-curl.png' })

const answer = async (choice: string, next: string) => {
  await page.getByTestId(choice).click()
  await page.getByTestId(next).waitFor()
  await page.waitForTimeout(400)
}
await answer('choice-W', 'screen-thickness')
if (!(await page.getByTestId('back').isVisible())) fail('이전 missing on the second question')
await answer('choice-1', 'screen-density')
await answer('choice-3', 'screen-length')
const lengths = await page.locator('[data-testid^="choice-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')))
if (lengths.join() !== 'choice-S,choice-L') fail(`length order ${lengths}`)
await answer('choice-L', 'screen-result')

const code = await page.getByTestId('label-code').getAttribute('aria-label')
if (code !== 'W13') fail(`result code is ${code}`)
if ((await page.getByTestId('label-triad').getAttribute('aria-label')) !== 'WAVY · FINE · DENSE') fail('result triad')
if ((await page.getByTestId('label-head').getAttribute('aria-label')) !== 'MY C-TYPE IS…') fail('result heading missing')
await page.waitForFunction(() => { const s = document.querySelector('[data-testid="screen-result"] [data-testid="curl-strand"]'); return s?.getAttribute('data-strand') === 'wavy' && s.getAttribute('data-loops') === '9' }, null, { timeout: 5000 })
  .catch(() => fail('the result strand is not the whole wavy strand'))
await page.screenshot({ path: 'screens/booth-result.png' })

await page.getByTestId('print').click()
await page.getByTestId('dry-run').waitFor()
const offset = PROFILES[ACTIVE_PROFILE].offset
const info = await page.evaluate((offset) => {
  const c = document.querySelector('canvas[data-testid="dry-bitmap"]') as HTMLCanvasElement
  const ctx = c.getContext('2d')!
  const corner = Array.from(ctx.getImageData(0, 0, 1, 1).data)
  // number digits: master x 518.6–579.5, y ≈ 55–73, shifted by the profile offset
  const digits = ctx.getImageData(516 + offset.x, 53 + offset.y, 66, 22).data
  let ink = 0
  for (let i = 0; i < digits.length; i += 4) if (digits[i] === 0) ink++
  return { w: c.width, h: c.height, corner, ink }
}, offset)
if (info.w !== 632 || info.h !== 1015) fail(`bitmap is ${info.w} × ${info.h}`)
if (info.corner.join() !== '255,255,255,255') fail(`corner pixel ${info.corner}`)
if (info.ink < 40) fail(`number not stamped (${info.ink} ink pixels)`)
await page.screenshot({ path: 'screens/booth-dry.png', fullPage: true })

// the visit is over: [처음으로] goes straight back, without asking
await page.getByTestId('home').click()
await page.getByTestId('screen-idle').waitFor()
if (await page.getByTestId('home-prompt').count()) fail('처음으로 asked after printing')

const mark = page.getByTestId('wordmark')
const box = (await mark.boundingBox())!
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
await page.mouse.down()
await page.waitForTimeout(3200)
await page.mouse.up()
await page.getByRole('dialog', { name: '직원 화면' }).waitFor()
if (await page.getByTestId('screen-curl').count()) fail('the staff hold started the quiz')
if ((await page.getByTestId('print-enabled').getAttribute('aria-checked')) !== 'false') fail('print switch is on')
const usb = page.getByTestId('transport-usb')
const bt = page.getByTestId('transport-bluetooth')
if ((await usb.getAttribute('data-selected')) !== 'true') fail('USB is not the default connection')
if (!(await bt.isVisible())) fail('Bluetooth choice missing')
let btNote = 'Bluetooth not offered by this browser'
if (!(await bt.evaluate((e) => e.className.includes('pointer-events-none')))) {
  await bt.click()
  if ((await bt.getAttribute('data-selected')) !== 'true') fail('Bluetooth did not switch on')
  if (!(await page.getByTestId('connect').getByText(/프린터 연결 \(블루투스/).isVisible())) fail('connect button does not say Bluetooth')
  await usb.click()
  if ((await usb.getAttribute('data-selected')) !== 'true') fail('could not switch back to USB')
  btNote = 'USB ↔ Bluetooth switch works'
}
console.log(btNote)
await page.screenshot({ path: 'screens/booth-staff.png', fullPage: true })

await browser.close()
console.log(`booth check passed (bitmap ${info.w}×${info.h}, number ink ${info.ink} px, print switch off)`)
