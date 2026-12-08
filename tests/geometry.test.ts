import { test } from 'node:test'
import assert from 'node:assert/strict'
import { progressSplit, trochoid, underlineEnd } from '../src/ui/curlGeometry.ts'
import { MOTIFS } from '../src/ui/motifPaths.ts'
import { QUESTIONS } from '../src/content/quiz.ts'

test('trochoid spans pad to width − pad and samples 24 points per loop', () => {
  const pts = trochoid({ width: 345, pad: 8, cy: 14, loops: 9, radius: () => 9 })
  assert.equal(pts.length, 9 * 24 + 1)
  assert.equal(pts[0].x, 8)
  assert.ok(Math.abs(pts[pts.length - 1].x - 337) < 1e-9)
  assert.equal(pts[0].y, 14 - 9)
})

test('a prolate trochoid (radius > step) doubles back to form loops', () => {
  const pts = trochoid({ width: 345, pad: 8, cy: 14, loops: 9, radius: () => 9 })
  assert.ok(pts.some((p, i) => i > 0 && p.x < pts[i - 1].x))
})

const PROGRESS = { width: 345, pad: 8, cy: 14, loops: 9, radius: 9 }

test('progress 0 is a straight line with nothing completed', () => {
  const { done, rest } = progressSplit({ ...PROGRESS, progress: 0 })
  assert.equal(done.length, 1)
  assert.ok(rest.every((p) => Math.abs(p.y - 14) < 1e-9))
})

test('progress 1 is the fully curled stroke, end to end', () => {
  const { done, rest } = progressSplit({ ...PROGRESS, progress: 1 })
  assert.equal(rest.length, 1)
  assert.ok(Math.abs(done[0].y - (14 - 9)) < 1e-9)
  assert.ok(Math.abs(done[done.length - 1].y - (14 - 9)) < 1e-9)
  assert.ok(done.some((p, i) => i > 0 && p.x < done[i - 1].x))
})

test('midway, the line is curled behind its head and still straight ahead of it', () => {
  const { done, rest, head } = progressSplit({ ...PROGRESS, progress: 0.5 })
  assert.ok(Math.abs(done[0].y - (14 - 9)) < 1e-9)
  assert.ok(Math.abs(rest[rest.length - 1].y - 14) < 1e-9)
  assert.deepEqual(head, done[done.length - 1])
})

test('underline ends are fixed curls that meet the stretching middle on one baseline', () => {
  const left = underlineEnd('left')
  const right = underlineEnd('right')
  assert.deepEqual(left.join, { x: left.width, y: left.baseline })
  assert.deepEqual(right.join, { x: 0, y: right.baseline })
  assert.equal(left.baseline, right.baseline)
  assert.ok(left.ball.x < left.width / 2 && right.ball.x > right.width / 2)
})

test('progress 0 puts the head at the start and leaves no completed strand', () => {
  const { done, head } = progressSplit({ width: 345, pad: 8, cy: 14, loops: 3, radius: 9, progress: 0 })
  assert.equal(done.length, 1)
  assert.equal(head.x, 8)
})

test('every motif the quiz references has drawable shapes', () => {
  for (const q of Object.values(QUESTIONS)) {
    if (q.kind === 'signals') continue
    for (const o of q.options) {
      assert.ok(MOTIFS[o.motif]?.length > 0, `${q.id}: ${o.motif}`)
      for (const shape of MOTIFS[o.motif]) assert.match(shape.d, /^M/, `${o.motif} path`)
    }
  }
})

