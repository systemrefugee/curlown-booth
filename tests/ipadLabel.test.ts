import { test } from 'node:test'
import assert from 'node:assert/strict'
import { floatSpots, hasAnyStamp, pageStep, readProgress } from '../src/ipad/screens/labelLogic.ts'

test("the floating letters (round 17): a shallow arc over the slot, kept inside the card's edges", () => {
  const o = { cx: 512, top: 760, left: 56, right: 968, size: 144, gap: 22, above: 26, lift: 22 }
  // centred over the slot, 166 apart, the ends level, the middle higher
  const three = floatSpots({ ...o, n: 3 })
  assert.deepEqual(three.map((s) => s.x), [346, 512, 678])
  assert.deepEqual(three.map((s) => s.y), [662, 640, 662])
  const two = floatSpots({ ...o, n: 2 })
  assert.deepEqual(two.map((s) => s.x), [429, 595])
  assert.deepEqual(two.map((s) => s.y), [662, 662])
  // a slot near the left edge: the row moves right to stay inside, in the same order and spacing
  const four = floatSpots({ ...o, n: 4, cx: 228 })
  assert.equal(four[0].x - 72, 56)
  assert.deepEqual(four.map((s) => s.x - four[0].x), [0, 166, 332, 498])
  assert.ok(four[1].y < four[0].y && four[1].y === four[2].y && four[0].y === four[3].y)
  // and near the right edge, to the left
  const right = floatSpots({ ...o, n: 4, cx: 796 })
  assert.equal(right[3].x + 72, 968)
})

test('hasAnyStamp drives the skip / done button', () => {
  assert.equal(hasAnyStamp({}), false)
  assert.equal(hasAnyStamp({ HP: 'X' }), true)
})

test('step paging stays in range', () => {
  assert.equal(pageStep(0, -1, 5), 0)
  assert.equal(pageStep(0, 1, 5), 1)
  assert.equal(pageStep(4, 1, 5), 4)
  assert.equal(pageStep(4, -1, 5), 3)
})

test("readProgress: short content is complete, top is 0, bottom is 1", () => {
  assert.equal(readProgress(0, 500, 800), 1)
  assert.equal(readProgress(0, 800, 800), 1)
  assert.equal(readProgress(0, 1600, 800), 0)
  assert.equal(readProgress(400, 1600, 800), 0.5)
  assert.equal(readProgress(800, 1600, 800), 1)
  assert.equal(readProgress(900, 1600, 800), 1)
})
