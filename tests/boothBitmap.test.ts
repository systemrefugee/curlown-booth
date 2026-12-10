import { test } from 'node:test'
import assert from 'node:assert/strict'
import { prepare, shiftInner, threshold, type Bitmap } from '../src/booth/print/bitmap.ts'
import { PRINT, PROFILES, ACTIVE_PROFILE, LABEL_THRESHOLD, labelTypeInUse } from '../src/booth/print/settings.ts'

/** One row of RGBA pixels. */
function px(pixels: number[][]): Bitmap {
  return { width: pixels.length, height: 1, data: new Uint8ClampedArray(pixels.flat()) }
}
/** White w×h image with black pixels at the given [x, y] cells. */
function grid(w: number, h: number, black: [number, number][]): Bitmap {
  const data = new Uint8ClampedArray(w * h * 4).fill(255)
  for (const [x, y] of black) data.set([0, 0, 0, 255], (y * w + x) * 4)
  return { width: w, height: h, data }
}
const rgba = (b: Bitmap, i: number) => Array.from(b.data.slice(i * 4, i * 4 + 4))
function blackCells(b: Bitmap): [number, number][] {
  const out: [number, number][] = []
  for (let y = 0; y < b.height; y++)
    for (let x = 0; x < b.width; x++) if (b.data[(y * b.width + x) * 4] === 0) out.push([x, y])
  return out
}

test('settings are the designer screenshot values, offset y -10: between the first print (-20, too high) and the second (0, too low)', () => {
  assert.deepEqual(PRINT, { printTask: 'D110M_V4', density: 3, speed: 0, labelType: 2, totalPages: 1, threshold: 110, direction: 'top' })
  assert.equal(ACTIVE_PROFILE, '54x86')
  assert.deepEqual(PROFILES['54x86'], { id: '54x86', width: 632, height: 1015, offset: { x: -30, y: -10 } })
  assert.equal(LABEL_THRESHOLD, 110, 'back to 110: at 85 the small caption under the QR nearly vanished (second print)')
})

test('threshold boundary at 110 on luminance', () => {
  const out = threshold(px([[109, 109, 109, 255], [110, 110, 110, 255]]), 110)
  assert.deepEqual(rgba(out, 0), [0, 0, 0, 255])
  assert.deepEqual(rgba(out, 1), [255, 255, 255, 255])
})

test('luminance weights 0.299 / 0.587 / 0.114', () => {
  // pure green 187 → 109.8 (black); pure red 255 → 76.2 (black); pure blue 255 → 29 (black); grey-ish 200,90,90 → 120.6 (white)
  const out = threshold(px([[0, 187, 0, 255], [200, 90, 90, 255]]), 110)
  assert.deepEqual(rgba(out, 0), [0, 0, 0, 255])
  assert.deepEqual(rgba(out, 1), [255, 255, 255, 255])
})

test('transparent pixels become white', () => {
  assert.deepEqual(rgba(threshold(px([[0, 0, 0, 0]]), 110), 0), [255, 255, 255, 255])
})

test('half-transparent black is flattened onto white before the threshold', () => {
  // 0 over white at alpha 0.5 → 127.5 → white at 110
  assert.deepEqual(rgba(threshold(px([[0, 0, 0, 128]]), 110), 0), [255, 255, 255, 255])
})

test('shiftInner -1,-1 drops left column and top row, fills right and bottom with white', () => {
  const out = shiftInner(grid(3, 2, [[1, 1]]), -1, -1)
  assert.equal(out.width, 3)
  assert.equal(out.height, 2)
  assert.deepEqual(blackCells(out), [[0, 0]])
})

test('shiftInner drops pixels pushed out of the canvas', () => {
  assert.deepEqual(blackCells(shiftInner(grid(3, 2, [[0, 0]]), -1, 0)), [])
})

test('prepare thresholds then applies the 54x86 inner offset', () => {
  const out = prepare(grid(632, 1015, [[30, 10]]), PROFILES['54x86'])
  assert.deepEqual(blackCells(out), [[0, 0]])
})

test("the roll's RFID label type wins over the designer's", () => {
  assert.deepEqual(labelTypeInUse(1, PRINT.labelType), { labelType: 1, fromRoll: true })
  assert.deepEqual(labelTypeInUse(undefined, PRINT.labelType), { labelType: 2, fromRoll: false })
})
