// Compares the generated labels for the six designed types with the designer's outlined master.
// A pixel counts as different only if the other image has no ink of the same kind within 2 px (the master's
// own hand nudges between artboards are up to 1.6 px); the strict pixel difference is printed alongside.
//
//   npm run labels:check
//
// Both sides are thresholded at LABEL_THRESHOLD (what the printer gets). The number digits and the QR box are
// masked (generated labels leave digits blank and put a real QR in the box). For each text region it
// reports how many ink pixels differ, relative to the master's ink there, and writes an overlay
// (master-only ink red, generated-only ink blue) to scripts/labels/out/check_<key>.png.
import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { threshold, type Bitmap } from '../../src/booth/print/bitmap.ts'
import { LABEL_THRESHOLD } from '../../src/booth/print/settings.ts'

const ROOT = path.resolve(import.meta.dirname, '../..')
const MASTER = path.join(ROOT, 'scripts/labels/master')
const LABELS = path.join(ROOT, 'public/labels')
const OUT = path.join(ROOT, 'scripts/labels/out')
const PAGES: [number, string][] = [[1, 'W13-L'], [2, 'C22-L'], [3, 'S22-L'], [4, 'W13-S'], [5, 'C22-S'], [6, 'S22-S']]
const REGIONS: Record<string, [number, number, number, number]> = {
  triad: [40, 128, 592, 162],
  code: [287, 200, 600, 310],
  sentence: [270, 325, 600, 362],
  silhouette: [55, 195, 286, 425],
  curlLine: [300, 368, 575, 410],
  recipeTitle: [45, 706, 300, 736],
  values: [106, 745, 406, 882],
  static: [0, 0, 632, 1015], // everything outside the masks below
}
const MASKS: [number, number, number, number][] = [[514, 50, 592, 80], [446, 709, 581, 845]]
const LIMIT = 0.02 // share of ink with no counterpart within RADIUS px
const RADIUS = 2
// The master's recipe values are W13's wording on every artboard, so they are compared on W13 only.
const SKIP: Record<string, string[]> = { 'C22-L': ['values'], 'S22-L': ['values'], 'C22-S': ['values'], 'S22-S': ['values'] }

function load(file: string): Bitmap {
  const png = PNG.sync.read(fs.readFileSync(file))
  return threshold({ width: png.width, height: png.height, data: new Uint8ClampedArray(png.data) }, LABEL_THRESHOLD)
}
const inside = (x: number, y: number, r: [number, number, number, number]) => x >= r[0] && x < r[2] && y >= r[1] && y < r[3]

let failed = false
fs.mkdirSync(OUT, { recursive: true })
for (const [page, key] of PAGES) {
  const labelFile = path.join(LABELS, `${key}.png`)
  if (!fs.existsSync(labelFile)) {
    console.log(`${key}: missing ${path.relative(ROOT, labelFile)}`)
    failed = true
    continue
  }
  const ref = load(path.join(MASTER, `ref_${page}.png`))
  const gen = load(labelFile)
  const overlay = new PNG({ width: ref.width, height: ref.height })
  const stats: Record<string, { diff: number; ink: number; loose: number }> = {}
  for (const k of Object.keys(REGIONS)) stats[k] = { diff: 0, ink: 0, loose: 0 }
  const near = (img: Bitmap, x: number, y: number, ink: boolean) => {
    for (let dy = -RADIUS; dy <= RADIUS; dy++)
      for (let dx = -RADIUS; dx <= RADIUS; dx++) {
        const xx = x + dx, yy = y + dy
        if (xx < 0 || yy < 0 || xx >= img.width || yy >= img.height) continue
        if ((img.data[(yy * img.width + xx) * 4] === 0) === ink) return true
      }
    return false
  }
  for (let y = 0; y < ref.height; y++)
    for (let x = 0; x < ref.width; x++) {
      const i = (y * ref.width + x) * 4
      const masked = MASKS.some((m) => inside(x, y, m))
      const a = ref.data[i] === 0, b = gen.data[i] === 0
      overlay.data.set(masked ? [235, 235, 235, 255] : a && b ? [0, 0, 0, 255] : a ? [220, 30, 30, 255] : b ? [30, 90, 230, 255] : [255, 255, 255, 255], i)
      if (masked) continue
      let named = false
      for (const [k, r] of Object.entries(REGIONS)) {
        if (k === 'static' || !inside(x, y, r)) continue
        named = true
        if (SKIP[key]?.includes(k)) continue
        if (a) stats[k].ink++
        if (a !== b) {
          stats[k].diff++
          if (!near(a ? gen : ref, x, y, true)) stats[k].loose++
        }
      }
      if (!named) {
        if (a) stats.static.ink++
        if (a !== b) { stats.static.diff++; if (!near(a ? gen : ref, x, y, true)) stats.static.loose++ }
      }
    }
  fs.writeFileSync(path.join(OUT, `check_${key}.png`), PNG.sync.write(overlay))
  const line = Object.entries(stats).map(([k, s]) => {
    if (SKIP[key]?.includes(k)) return `${k} skipped`
    const share = s.ink ? s.loose / s.ink : s.loose ? 1 : 0
    if (share > LIMIT) failed = true
    return `${k} ${(share * 100).toFixed(1)}% (strict ${s.ink ? ((s.diff / s.ink) * 100).toFixed(0) : 0}%)`
  })
  console.log(`${key}: ${line.join(' · ')}`)
}
console.log(failed ? 'label check FAILED' : 'label check passed')
process.exit(failed ? 1 : 0)
