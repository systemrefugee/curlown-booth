import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blockZoom } from '../src/ipad/kiosk.ts'

const fire = (t: EventTarget, type: string, touches?: number) => {
  const e = new Event(type, { cancelable: true })
  if (touches !== undefined) Object.defineProperty(e, 'touches', { value: { length: touches } })
  t.dispatchEvent(e)
  return e.defaultPrevented
}

test("Safari's pinch gestures are cancelled", () => {
  const t = new EventTarget()
  blockZoom(t as unknown as Document)
  assert.equal(fire(t, 'gesturestart'), true)
  assert.equal(fire(t, 'gesturechange'), true)
})

test('touches and taps are left alone: no touchmove listener (it would put scrolling on the main thread)', () => {
  const t = new EventTarget()
  blockZoom(t as unknown as Document)
  assert.equal(fire(t, 'touchmove', 2), false)
  assert.equal(fire(t, 'touchmove', 1), false)
  assert.equal(fire(t, 'touchstart', 1), false)
  assert.equal(fire(t, 'click'), false)
})
