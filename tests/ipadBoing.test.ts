import { test } from 'node:test'
import assert from 'node:assert/strict'
import { boingCover, boingCovers, boingShape } from '../src/ipad/screens/tabs/boing.ts'

// the tabs' own box (1024 × 1366 less the status bar), a mood circle and 오늘's [레시피 시작 ›] as they are laid out
const W = 1024
const H = 1295
const circle = { x: 271, y: 470, w: 178, h: 178, r: 89 }
const bar = { x: 762, y: 150, w: 214, h: 72, r: 36 }

test("a mood circle's shape is the circle it was (round 13), its cover just past the farthest corner", () => {
  assert.equal(boingShape(circle, W, H, 1), 'circle(89px at 360px 559px)')
  assert.equal(boingShape(circle, W, H, 0.9), `circle(${89 * 0.9}px at 360px 559px)`)
  const s = boingCover(circle, W, H)
  const far = Math.hypot(W - 360, H - 559)
  // round 13 grew it to ceil(farthest) + 2 px
  assert.ok(Math.abs(89 * s - (far + 2)) < 0.01, `${89 * s} vs ${far + 2}`)
})

test("[레시피 시작 ›]'s shape is its own rounded bar, centred where it was, its corners scaling with it", () => {
  assert.equal(boingShape(bar, W, H, 1), `inset(150px ${W - 976}px ${H - 222}px 762px round 36px)`)
  const big = boingShape(bar, W, H, 2)
  // twice the size about the same centre (869, 186): 428 × 144, corners 72
  assert.equal(big, `inset(114px ${W - 1083}px ${H - 258}px 655px round 72px)`)
})

test('the cover scale covers every corner of the screen, and no less does', () => {
  for (const b of [circle, bar, { ...bar, x: 20, y: 1100 }]) {
    const s = boingCover(b, W, H)
    for (const [x, y] of [
      [0, 0],
      [W, 0],
      [0, H],
      [W, H],
    ])
      assert.ok(boingCovers(b, s, x, y, 2), `${JSON.stringify(b)} covers ${x},${y} at ${s}`)
    const less = s * 0.995
    assert.ok(
      [
        [0, 0],
        [W, 0],
        [0, H],
        [W, H],
      ].some(([x, y]) => !boingCovers(b, less, x, y, 2)),
      `${JSON.stringify(b)} at ${less} is not yet over the screen`,
    )
  }
})

test("a box's corner is round: its corner point is outside, a point on its edge inside", () => {
  // at scale 1: the box's own corner (762, 150) lies outside the rounded corner, its top edge's middle inside
  assert.equal(boingCovers(bar, 1, 762, 150), false)
  assert.equal(boingCovers(bar, 1, 869, 150.5), true)
  assert.equal(boingCovers(bar, 1, 762 + 36 - 36 * Math.SQRT1_2 + 1, 150 + 36 - 36 * Math.SQRT1_2 + 1), true)
})
