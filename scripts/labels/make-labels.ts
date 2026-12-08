// Builds the 90 booth labels from the designer's master.
//
//   npm run labels:master   (once, or when the master changes)
//   npm run labels          → public/labels/<key>.png, digits.png + digits.json (+ scripts/labels/out/_sheet.png for review)
//
// Fixed parts, silhouettes and curl lines are the master's own pixels (scripts/labels/master/ref_*.png).
// Only the words that change per type are set here, in Chrome, at the master's sizes, baselines and
// letter-spacing (src/booth/print/labelLayout.ts). Every label is thresholded at LABEL_THRESHOLD (settings.ts).
import fs from 'node:fs'
import path from 'node:path'
import { chromium, type Page } from 'playwright'
import { PNG } from 'pngjs'
import QRCode from 'qrcode'
import { allLabelKeys, describe, parseKey } from '../../src/booth/result.ts'
import { threshold } from '../../src/booth/print/bitmap.ts'
import { LABEL_THRESHOLD } from '../../src/booth/print/settings.ts'
import { LAYOUT, codeStartX, qrModuleRects, qrPlacement, sentenceSize, triadLayout, valueFits } from '../../src/booth/print/labelLayout.ts'
import { assertFontsInstalled } from './fonts.ts'

const ROOT = path.resolve(import.meta.dirname, '../..')
const MASTER = path.join(ROOT, 'scripts/labels/master')
const OUT = path.join(ROOT, 'public/labels')
const QR_BASE = 'https://curlown.example/r/' // placeholder until the result page is hosted
const { width: W, height: H } = LAYOUT.canvas
const SS = 4 // render at 4× and average down
const LATIN = LAYOUT.fonts.latin
const KOREAN = LAYOUT.fonts.korean

const uri = (file: string) => `data:image/png;base64,${fs.readFileSync(path.join(MASTER, file)).toString('base64')}`
const REF = Object.fromEntries([1, 2, 3, 4, 5, 6].map((p) => [p, uri(`ref_${p}.png`)]))
const LINE_Q = uri('line_Q.png')
const SILHOUETTE_PAGE: Record<string, number> = { 'W-L': 1, 'C-L': 2, 'S-L': 3, 'W-S': 4, 'C-S': 5, 'S-S': 6 }
const LINE_PAGE: Record<string, number> = { W: 1, C: 2, S: 3 }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const style = (family: string, weight: number, size: number, ls: number) =>
  `font-family:${family};font-weight:${weight};font-size:${size}px;letter-spacing:${ls}px;font-kerning:normal`

/** A rectangle of a master artboard, shown at its own position. */
function crop(page: number, [x0, y0, x1, y1]: number[]) {
  return `<svg x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}"><image href="${REF[page]}" width="${W}" height="${H}" style="image-rendering:pixelated"/></svg>`
}

async function measure(page: Page, items: { text: string; css: string }[]): Promise<number[]> {
  return page.evaluate((items) => {
    const t = document.getElementById('m') as unknown as SVGTextElement
    return items.map(({ text, css }) => {
      t.setAttribute('style', css)
      t.textContent = text
      return t.getComputedTextLength()
    })
  }, items)
}

function qrRects(text: string) {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'M' })
  const n = qr.modules.size
  return qrModuleRects((r, c) => Boolean(qr.modules.get(r, c)), n, qrPlacement(n))
    .map((q) => `<rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}"/>`)
    .join('')
}

async function labelSvg(page: Page, key: string): Promise<string> {
  const d = describe(key)
  const { curl } = parseKey(key)
  const L = LAYOUT
  const triadCss = style(LATIN, 400, L.triad.size, L.triad.letterSpacing)
  const codeCss = style(LATIN, 500, L.code.size, L.code.letterSpacing)
  const sentCss = style(KOREAN, 400, L.sentence.size, 0)
  const valueCss = style(KOREAN, 400, L.values.size, 0)
  const [w1, w2, w3, codeW, sentW, ...valueW] = await measure(page, [
    ...d.triad.map((text) => ({ text, css: triadCss })),
    { text: d.code, css: codeCss },
    { text: d.sentence, css: sentCss },
    { text: d.recipe.product, css: valueCss },
    { text: d.recipe.amount, css: valueCss },
    { text: d.recipe.method[0], css: valueCss },
    { text: d.recipe.method[1], css: valueCss },
  ])
  const xs = [L.values.x, L.values.x, L.values.x, L.values.method2X]
  valueW.forEach((w, i) => {
    if (!valueFits(xs[i], w)) throw new Error(`${key}: recipe line ${i + 1} runs into the rule (${(xs[i] + w).toFixed(1)} > ${L.values.maxRight})`)
  })
  const { words, bars } = triadLayout([w1, w2, w3])
  const sSize = sentenceSize(sentW)
  const sWidth = (sentW * sSize) / L.sentence.size

  const silhouette = SILHOUETTE_PAGE[d.silhouette]
    ? crop(SILHOUETTE_PAGE[d.silhouette], [L.silhouette.x0, L.silhouette.y0, L.silhouette.x1, L.silhouette.y1])
    : `<rect x="80" y="215" width="190" height="190" fill="none" stroke="#000" stroke-width="2" stroke-dasharray="7 5"/>` +
      `<text x="175" y="318" text-anchor="middle" style="${style(KOREAN, 400, 20, 0)}">실루엣 준비 중</text>`
  const line = LINE_PAGE[curl]
    ? crop(LINE_PAGE[curl], [L.curlLine.x0, L.curlLine.y0, L.curlLine.x1, L.curlLine.y1])
    : curl === 'Q'
      ? `<image href="${LINE_Q}" x="307.6" y="383.5" width="260" height="${(260 * 281) / 5995}"/>`
      : `<rect x="307.6" y="387.5" width="260" height="4"/>`

  const text = (x: number, y: number, css: string, s: string) => `<text x="${x.toFixed(2)}" y="${y}" style="${css}">${esc(s)}</text>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="#fff"/>
  <image href="${REF[1]}" width="${W}" height="${H}" style="image-rendering:pixelated"/>
  ${L.blank.map(([x0, y0, x1, y1]) => `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="#fff"/>`).join('')}
  ${silhouette}
  ${line}
  ${bars.map((x) => `<rect x="${x + L.triad.bar.dx}" y="${L.triad.bar.y}" width="${L.triad.bar.width}" height="${L.triad.bar.height}"/>`).join('')}
  ${qrRects(QR_BASE + key)}
  ${d.triad.map((s, i) => text(words[i], L.triad.baseline, triadCss, s)).join('')}
  ${text(codeStartX(codeW), L.code.baseline, codeCss, d.code)}
  ${text(L.sentence.center - sWidth / 2, L.sentence.baseline, style(KOREAN, 400, sSize, 0), d.sentence)}
  ${text(L.recipeTitle.x, L.recipeTitle.baseline, style(LATIN, 400, L.recipeTitle.size, L.recipeTitle.letterSpacing), `RECIPE FOR ${d.code}`)}
  ${[d.recipe.product, d.recipe.amount, d.recipe.method[0], d.recipe.method[1]].map((s, i) => text(xs[i], L.values.baselines[i], valueCss, s)).join('')}
</svg>`
}

async function shoot(page: Page, svg: string, clip = { x: 0, y: 0, width: W, height: H }) {
  await page.setContent(`<html><body style="margin:0;background:#fff">${svg}</body></html>`)
  await page.evaluate(() => document.fonts.ready)
  return page.screenshot({ clip })
}

/** Average SS×SS blocks: plain coverage anti-aliasing like an Illustrator export, without Chrome's text contrast. */
function downsample(png: PNG, f: number): { width: number; height: number; data: Uint8ClampedArray } {
  const w = Math.floor(png.width / f), h = Math.floor(png.height / f)
  const data = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const acc = [0, 0, 0, 0]
      for (let dy = 0; dy < f; dy++)
        for (let dx = 0; dx < f; dx++) {
          const i = ((y * f + dy) * png.width + x * f + dx) * 4
          for (let c = 0; c < 4; c++) acc[c] += png.data[i + c]
        }
      data.set(acc.map((v) => v / (f * f)), (y * w + x) * 4)
    }
  return { width: w, height: h, data }
}

function writeThresholded(buf: Buffer, file: string) {
  const bw = threshold(downsample(PNG.sync.read(buf), SS), LABEL_THRESHOLD)
  const out = new PNG({ width: bw.width, height: bw.height })
  out.data = Buffer.from(bw.data)
  fs.writeFileSync(file, PNG.sync.write(out))
}

async function digits(page: Page) {
  const N = LAYOUT.number
  const css = style(LATIN, 400, N.size, N.letterSpacing)
  const advances = await measure(page, [...'0123456789'].map((text) => ({ text, css })))
  const cellW = 24, cellH = 30, base = 23
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cellW * 10}" height="${cellH}"><rect width="100%" height="100%" fill="#fff"/>${[...'0123456789'].map((c, i) => `<text x="${i * cellW}" y="${base}" style="${css}">${c}</text>`).join('')}</svg>`
  writeThresholded(await shoot(page, svg, { x: 0, y: 0, width: cellW * 10, height: cellH }), path.join(OUT, 'digits.png'))
  fs.writeFileSync(path.join(OUT, 'digits.json'), JSON.stringify({ cellW, cellH, baseline: base, advances }, null, 2) + '\n')
}

async function sheet(page: Page, keys: string[]) {
  const cols = 10, w = 158, h = 254
  const html = `<div style="display:grid;grid-template-columns:repeat(${cols},${w}px);gap:6px;padding:6px;background:#ddd;width:${cols * (w + 6) + 6}px">${keys
    .map((k) => `<img src="data:image/png;base64,${fs.readFileSync(path.join(OUT, `${k}.png`)).toString('base64')}" style="width:${w}px;height:${h}px;background:#fff">`)
    .join('')}</div>`
  await page.setViewportSize({ width: cols * (w + 6) + 12, height: Math.ceil(keys.length / cols) * (h + 6) + 12 })
  await page.setContent(`<html><body style="margin:0">${html}</body></html>`)
  fs.mkdirSync(path.join(ROOT, 'scripts/labels/out'), { recursive: true })
  fs.writeFileSync(path.join(ROOT, 'scripts/labels/out/_sheet.png'), await page.screenshot({ fullPage: true }))
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true })
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: SS })
  await page.setContent('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><text id="m" x="0" y="5"></text></svg>')
  await assertFontsInstalled(page, ["'Styrene A Trial'", "'Pyeojin Gothic'"])
  const keys = allLabelKeys()
  for (const key of keys) {
    const svg = await labelSvg(page, key)
    writeThresholded(await shoot(page, svg), path.join(OUT, `${key}.png`))
    await page.setContent('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><text id="m" x="0" y="5"></text></svg>')
  }
  await digits(page)
  await sheet(page, keys)
  await browser.close()
  console.log(`wrote ${keys.length} labels and digits to ${path.relative(ROOT, OUT)}; review sheet in scripts/labels/out/_sheet.png`)
}

await main()
