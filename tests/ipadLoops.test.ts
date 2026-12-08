// The progress strand rests on whole loops (owner, 12/06 round 11): the loop-end table, the steps' loops, the glide.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { STRANDS, type StrandName } from '../src/ipad/art.generated.ts'
import { drawState } from '../src/ipad/strand/look.ts'
import { BLEED_HOOK } from '../src/ipad/ui/bleed.ts'
import { hermite, LOOP_EPS, loopGlideMs, loopShare, nearestLoop, STRAND_LOOPS, stepLoops, visibleLoops } from '../src/ipad/ui/loops.ts'

const NAMES = Object.keys(STRANDS) as StrandName[]
const maxX = (d: string) => {
  const n = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number)
  return Math.max(...n.filter((_, i) => i % 2 === 0))
}

test('the loop-end table: every strand rests on all its loops but the last, which runs into the hook off screen', () => {
  const want: Record<StrandName, [number, number]> = { a: [17, 16], wavy: [9, 8], curly: [14, 13], spiral: [25, 24] }
  for (const name of NAMES) {
    const s = STRANDS[name]
    assert.deepEqual([STRAND_LOOPS[name].total, STRAND_LOOPS[name].visible], want[name], name)
    assert.equal(visibleLoops(s), STRAND_LOOPS[name].visible)
    const edge = s.bar.x1 - BLEED_HOOK
    // the visible loops end inside the row; the next one doesn't
    for (let k = 0; k < STRAND_LOOPS[name].visible; k++) assert.ok(maxX(s.loops[k].d) <= edge, `${name} loop ${k + 1} inside`)
    assert.ok(maxX(s.loops[STRAND_LOOPS[name].visible].d) > edge, `${name} last loop past the edge`)
  }
})

test('a whole number of loops draws exactly that many loops closed, the pen gone', () => {
  for (const name of NAMES) {
    const s = STRANDS[name]
    const total = STRAND_LOOPS[name].total
    for (let k = 1; k <= total; k++) {
      // CurlStrand draws progress × loops loops' worth
      const st = drawState(s, loopShare(k, total) * total)
      assert.equal(st.done, k, `${name} ${k}`)
      assert.equal(st.drawing, null, `${name} ${k}`)
      assert.equal(st.front, s.loops[k - 1].x1, `${name} ${k}`)
    }
    assert.equal(loopShare(total, total), 1)
    assert.equal(loopShare(0, total), LOOP_EPS / total)
  }
})

test('the steps rest on loop ends: rising, at least one loop a step, the last on the last visible loop', () => {
  for (const name of NAMES) {
    const visible = STRAND_LOOPS[name].visible
    for (let n = 1; n <= 8; n++) {
      const ends = Array.from({ length: n }, (_, i) => stepLoops(i, n, visible))
      for (const e of ends) assert.ok(Number.isInteger(e) && e >= 1 && e <= visible, `${name} n=${n}: ${ends}`)
      for (let i = 1; i < n; i++) assert.ok(ends[i] > ends[i - 1], `${name} n=${n}: ${ends}`)
      assert.equal(ends[n - 1], visible, `${name} n=${n}`)
    }
  }
  // the owner's sample (C, curly) over 5 steps; the long-a strand over 6
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => stepLoops(i, 5, 13)), [3, 5, 8, 10, 13])
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((i) => stepLoops(i, 6, 16)), [3, 5, 8, 11, 13, 16])
  // fewer loops than steps: neighbours share a loop, never going back
  assert.deepEqual([0, 1, 2, 3].map((i) => stepLoops(i, 4, 2)), [1, 1, 2, 2])
  assert.equal(stepLoops(-1, 5, 13), 3)
  assert.equal(stepLoops(9, 5, 13), 13)
})

test('the Recipe strand settles on the nearest whole loop on screen', () => {
  assert.equal(nearestLoop(4.81, 13), 5)
  assert.equal(nearestLoop(4.4, 13), 4)
  assert.equal(nearestLoop(13.4, 13), 13)
  assert.equal(nearestLoop(-0.2, 13), 0)
})

test('the glide: ease-in-out from rest, 500–700 ms, lands at rest; a new target keeps the speed', () => {
  assert.equal(loopGlideMs(1), 500)
  assert.equal(loopGlideMs(-2), 567)
  assert.equal(loopGlideMs(5), 700)
  const ms = 600
  assert.deepEqual(hermite(3, 0, 5, ms, 0), { p: 3, v: 0 })
  const end = hermite(3, 0, 5, ms, ms)
  assert.ok(Math.abs(end.p - 5) < 1e-12 && Math.abs(end.v) < 1e-12)
  // symmetric ease-in-out: half way at half time, fastest there
  assert.ok(Math.abs(hermite(3, 0, 5, ms, ms / 2).p - 4) < 1e-12)
  let last = 3
  for (let t = 10; t <= ms; t += 10) {
    const { p } = hermite(3, 0, 5, ms, t)
    assert.ok(p >= last, 'never goes back')
    last = p
  }
  // retargeted mid-glide: starts where it was, at the speed it had
  const mid = hermite(3, 0, 5, ms, 200)
  const next = hermite(mid.p, mid.v, 8, loopGlideMs(8 - mid.p), 0)
  assert.ok(Math.abs(next.p - mid.p) < 1e-12 && Math.abs(next.v - mid.v) < 1e-12)
})
