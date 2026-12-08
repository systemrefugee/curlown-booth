import { test } from 'node:test'
import assert from 'node:assert/strict'
import { squirclePath } from '../src/ipad/ui/squircle.ts'

/** End points and control points of every segment (arc flags and radii skipped). */
function points(d: string): [number, number][] {
  const t = d.split(' ')
  const out: [number, number][] = []
  let i = 0
  while (i < t.length) {
    const c = t[i++]
    if (c === 'Z') break
    const n = { M: 2, L: 2, C: 6, A: 7 }[c]
    assert.ok(n, `unknown command ${c}`)
    const nums = t.slice(i, i + n).map(Number)
    i += n
    for (const v of nums) assert.ok(Number.isFinite(v))
    if (c === 'C') for (let k = 0; k < 6; k += 2) out.push([nums[k], nums[k + 1]])
    else out.push([nums[n - 2], nums[n - 1]])
  }
  return out
}

test('starts where the straight edge begins and closes', () => {
  assert.match(squirclePath(200, 100, 20), /^M 32 0 /)
  assert.match(squirclePath(200, 100, 20), / Z$/)
  assert.match(squirclePath(40, 40, 30), /^M 20 0 /) // radius and smoothing capped at half the short side
})

test('every point stays inside the box', () => {
  for (const [w, h, r] of [[200, 100, 20], [88, 88, 44]]) {
    for (const [x, y] of points(squirclePath(w, h, r))) {
      assert.ok(x >= -1e-6 && x <= w + 1e-6 && y >= -1e-6 && y <= h + 1e-6, `${x},${y} outside ${w}x${h}`)
    }
  }
})

test('smoothing 0 is a plain rounded rectangle', () => {
  assert.match(squirclePath(100, 100, 10, 0), /^M 10 0 /)
})

test('numbers are rounded to two decimals', () => {
  assert.doesNotMatch(squirclePath(333, 177, 23), /\d\.\d{3}/)
  assert.doesNotMatch(squirclePath(333, 177, 23), /-0(?![.\d])/)
})
