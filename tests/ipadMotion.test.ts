import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Health, decodeEvery, lumaDiff, meanLuma, MOTION_THRESHOLD } from '../src/ipad/camera/motion.ts'

const px = (n: number, v: number) => new Uint8ClampedArray(Array.from({ length: n }, () => [v, v, v, 255]).flat())

function fill(h: Health, to: number, mean: (t: number) => number, diff: (t: number) => number) {
  for (let t = 0; t <= to; t += 200) h.push(t, mean(t), diff(t))
  return h
}

test('decode fast for 3 s after motion, then once a second', () => {
  assert.equal(decodeEvery(10_000, 7_000), 120)
  assert.equal(decodeEvery(10_001, 7_000), 1000)
  assert.equal(MOTION_THRESHOLD, 6)
})

test('lumaDiff and meanLuma', () => {
  assert.equal(lumaDiff(px(4, 90), px(4, 90)), 0)
  assert.equal(lumaDiff(px(4, 0), px(4, 255)), 255)
  assert.ok(Math.abs(meanLuma(px(4, 128)) - 128) < 0.01)
})

test('Health restarts only after a full window of frozen or missing frames', () => {
  assert.equal(fill(new Health(), 3000, () => 100, () => 5).shouldRestart(3000), false)

  const frozen = fill(new Health(), 3000, () => 100, () => 0)
  assert.equal(frozen.shouldRestart(3000), true)

  // a dark venue or a covered lens is a live camera: black frames that still change do not restart
  assert.equal(fill(new Health(), 3000, () => 2, () => 4).shouldRestart(3000), false)
  // identical black frames (a dead pipeline) do
  assert.equal(fill(new Health(), 3000, () => 2, () => 0).shouldRestart(3000), true)

  // one live frame inside the window
  assert.equal(fill(new Health(), 3000, () => 100, (t) => (t === 1600 ? 3 : 0)).shouldRestart(3000), false)

  frozen.reset(3000)
  assert.equal(frozen.shouldRestart(3000), false)

  // under 3 s of data
  assert.equal(fill(new Health(), 2000, () => 0, () => 0).shouldRestart(2000), false)
})
