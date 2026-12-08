import { test, mock } from 'node:test'
import assert from 'node:assert/strict'
import { pressTimer } from '../src/ipad/press.ts'

function make() {
  mock.timers.enable({ apis: ['setTimeout'] })
  let fired = 0
  const p = pressTimer({ ms: 3000, slop: 24, onFire: () => { fired++ }, setTimeout, clearTimeout })
  return { p, fired: () => fired }
}

test('fires after a 3 s hold', (t) => {
  t.after(() => mock.timers.reset())
  const { p, fired } = make()
  p.down(10, 10)
  mock.timers.tick(2999)
  assert.equal(fired(), 0)
  mock.timers.tick(1)
  assert.equal(fired(), 1)
})

test('lifting early cancels', (t) => {
  t.after(() => mock.timers.reset())
  const { p, fired } = make()
  p.down(10, 10)
  mock.timers.tick(1500)
  p.up()
  mock.timers.tick(5000)
  assert.equal(fired(), 0)
})

test('drifting within the slop keeps it; moving farther cancels', (t) => {
  t.after(() => mock.timers.reset())
  const a = make()
  a.p.down(100, 100)
  a.p.move(110, 115)
  mock.timers.tick(3000)
  assert.equal(a.fired(), 1)
  mock.timers.reset()
  const b = make()
  b.p.down(100, 100)
  b.p.move(100, 130)
  mock.timers.tick(5000)
  assert.equal(b.fired(), 0)
})

test('timer functions are called bare, not as methods (browsers throw on a method call)', (t) => {
  t.after(() => mock.timers.reset())
  mock.timers.enable({ apis: ['setTimeout'] })
  let fired = 0
  const strict = {
    setTimeout: function (this: unknown, fn: () => void, ms?: number) {
      if (this !== undefined) throw new TypeError('Illegal invocation')
      return setTimeout(fn, ms)
    } as typeof setTimeout,
    clearTimeout: function (this: unknown, id?: Parameters<typeof clearTimeout>[0]) {
      if (this !== undefined) throw new TypeError('Illegal invocation')
      return clearTimeout(id)
    } as typeof clearTimeout,
  }
  const p = pressTimer({ ms: 3000, slop: 24, onFire: () => { fired++ }, ...strict })
  p.down(0, 0)
  p.up()
  p.down(0, 0)
  mock.timers.tick(3000)
  assert.equal(fired, 1)
})
