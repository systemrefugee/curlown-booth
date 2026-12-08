import { test } from 'node:test'
import assert from 'node:assert/strict'
import { GUARD_MS, createTapGuard, installTapGuard } from '../src/ipad/tapGuard.ts'

test('nothing is blocked before the first change', () => {
  const g = createTapGuard()
  assert.equal(g.blocks(0), false)
  assert.equal(g.blocks(1e9), false)
})

test('taps are dropped for 400 ms after a change, then pass again', () => {
  assert.equal(GUARD_MS, 400)
  const g = createTapGuard()
  g.changed(1000)
  assert.equal(g.blocks(1000), true) // the second tap of a double tap, a few ms later
  assert.equal(g.blocks(1120), true)
  assert.equal(g.blocks(1399), true)
  assert.equal(g.blocks(1400), false)
  assert.equal(g.blocks(5000), false)
})

test('a change inside the window extends it; an older change never shortens it', () => {
  const g = createTapGuard(400)
  g.changed(1000)
  g.changed(1300) // the picker closed, then the screen changed
  assert.equal(g.blocks(1650), true)
  assert.equal(g.blocks(1700), false)
  g.changed(900) // out of order
  assert.equal(g.blocks(1650), true)
  assert.equal(g.blocks(1700), false)
})

test('the window length can be set', () => {
  const g = createTapGuard(50)
  g.changed(0)
  assert.equal(g.blocks(49), true)
  assert.equal(g.blocks(50), false)
})

// The installed guard: a dropped event is cancelled and never reaches the target's own listener.
const fire = (t: EventTarget, type: string) => {
  let reached = false
  const own = () => {
    reached = true
  }
  t.addEventListener(type, own)
  const e = new Event(type, { cancelable: true })
  t.dispatchEvent(e)
  t.removeEventListener(type, own)
  return { dropped: e.defaultPrevented && !reached, reached }
}

test('installed, it drops clicks inside the window and lets them through after', () => {
  let now = 1000
  const g = createTapGuard()
  const t = new EventTarget()
  installTapGuard(t, g, () => now)
  g.changed(1000)
  now = 1100
  assert.deepEqual(fire(t, 'click'), { dropped: true, reached: false })
  now = 1400
  assert.deepEqual(fire(t, 'click'), { dropped: false, reached: true })
})

test('pointer events always pass, even inside the window (the 3 s staff hold needs its pointerup)', () => {
  const g = createTapGuard()
  const t = new EventTarget()
  installTapGuard(t, g, () => 1100)
  g.changed(1000)
  assert.equal(g.blocks(1100), true)
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'pointerleave'])
    assert.deepEqual(fire(t, type), { dropped: false, reached: true }, type)
})

test('uninstalled, nothing is dropped', () => {
  const g = createTapGuard()
  const t = new EventTarget()
  const off = installTapGuard(t, g, () => 1100)
  g.changed(1000)
  off()
  assert.deepEqual(fire(t, 'click'), { dropped: false, reached: true })
})
