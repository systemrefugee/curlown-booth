// Layout rules measured from the designer's master (BI정리/label-design-261118-2.ai).
// Expected numbers are the master's own glyph origins; tolerances are the master's hand nudges.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { codeStartX, sentenceSize, triadLayout, valueFits, LAYOUT } from '../src/booth/print/labelLayout.ts'

const near = (a: number, b: number, tol: number, what: string) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a.toFixed(2)} vs ${b} (±${tol})`)

test('triad words land on the master (W13 artboard)', () => {
  const { words, bars } = triadLayout([80.56, 64.97, 95.0])
  ;[103.44, 277.13, 435.23].forEach((x, i) => near(words[i], x, 0.2, `word ${i}`))
  ;[53.42, 227.11, 383.55, 571.67].forEach((x, i) => near(bars[i], x, 1.0, `bar ${i}`))
})

test('triad words land on the master (C22 and S22 artboards)', () => {
  const c = triadLayout([91.27, 114.64, 156.27])
  ;[82.57, 227.05, 394.86].forEach((x, i) => near(c.words[i], x, 1.0, `C word ${i}`))
  ;[52.5, 196.97, 363.16, 572.6].forEach((x, i) => near(c.bars[i], x, 1.0, `C bar ${i}`))
  const s = triadLayout([101.38, 114.64, 156.27])
  ;[80.49, 232.07, 396.92].forEach((x, i) => near(s.words[i], x, 1.0, `S word ${i}`))
})

test('code is centred on the master axis', () => {
  near(codeStartX(276.38), 302.6, 0.3, 'W13')
  near(codeStartX(255.33), 312.24, 1.0, 'C22')
  near(codeStartX(249.81), 316.04, 0.3, 'S22')
})

test('sentence keeps 23.27 and shrinks like the master when too wide', () => {
  assert.equal(sentenceSize(264.7), 23.27)
  near(sentenceSize(304.93), 23.0, 0.02, 'S22 sentence size')
})

test('recipe values must stop before the vertical rule', () => {
  assert.equal(valueFits(LAYOUT.values.x, 290.0), true)
  assert.equal(valueFits(LAYOUT.values.x, 300.0), false)
})

test('QR modules sit on whole dots inside the master box', async () => {
  const { qrPlacement } = await import('../src/booth/print/labelLayout.ts')
  const q = qrPlacement(29)
  assert.deepEqual(q, { x: 456, y: 719, module: 4 })
  assert.ok(Number.isInteger(q.x) && Number.isInteger(q.y))
})

test('QR black modules give up one dot where they meet white (the printer spreads ink ~0.4 dot per edge)', async () => {
  const { qrModuleRects } = await import('../src/booth/print/labelLayout.ts')
  // 3×3 code: a lone module at (0,0); a 2-wide run at row 2, columns 0–1; (1,1) black above (2,1)
  const black = new Set(['0,0', '2,0', '2,1', '1,1'])
  const rects = qrModuleRects((r, c) => black.has(`${r},${c}`), 3, { x: 100, y: 200, module: 4 })
  const at = (x: number, y: number) => rects.find((q) => q.x === x && q.y === y)
  assert.deepEqual(at(100, 200), { x: 100, y: 200, w: 3, h: 3 }, 'lone module: 3×3')
  assert.deepEqual(at(100, 208), { x: 100, y: 208, w: 4, h: 3 }, 'left of a black module: full width')
  assert.deepEqual(at(104, 208), { x: 104, y: 208, w: 3, h: 3 }, 'end of the run: trimmed')
  assert.deepEqual(at(104, 204), { x: 104, y: 204, w: 3, h: 4 }, 'above a black module: full height')
  assert.equal(rects.length, 4)
})
