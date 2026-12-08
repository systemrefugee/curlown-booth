import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RestartPolicy, withTimeout } from '../src/ipad/camera/restart.ts'
import { isDeadSample } from '../src/ipad/camera/motion.ts'

test('backoff goes 2, 5, 10, then 30 s and stays there', () => {
  const p = new RestartPolicy()
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(() => p.nextDelay()), [2000, 5000, 10000, 30000, 30000, 30000])
})

test('backoff resets only after 30 s of good samples in a row', () => {
  const p = new RestartPolicy()
  p.nextDelay()
  p.nextDelay()
  for (let t = 0; t < 29_000; t += 200) p.observe(t, true)
  assert.equal(p.attempt, 2)
  p.observe(29_000, false) // a bad sample starts the count over
  for (let t = 30_000; t <= 59_000; t += 200) p.observe(t, true)
  assert.equal(p.attempt, 2)
  p.observe(60_000, true)
  assert.equal(p.attempt, 0)
  assert.equal(p.nextDelay(), 2000)
})

test('a restart that comes back black keeps climbing the backoff', () => {
  const p = new RestartPolicy()
  const waits: number[] = []
  for (let i = 0; i < 4; i++) {
    p.streamRestarted()
    for (let t = 0; t < 3000; t += 200) p.observe(t, false)
    waits.push(p.nextDelay())
  }
  assert.deepEqual(waits, [2000, 5000, 10000, 30000])
})

test('withTimeout rejects a hung promise and passes through a settled one', async () => {
  await assert.rejects(withTimeout(new Promise(() => {}), 20), /timeout/)
  assert.equal(await withTimeout(Promise.resolve(7), 20), 7)
  await assert.rejects(withTimeout(Promise.reject(new Error('x')), 20), /x/)
})

test('isDeadSample: only frozen (or missing) frames are dead; dark but changing is alive', () => {
  assert.equal(isDeadSample(5, 3), false)
  assert.equal(isDeadSample(5, 0), true)
  assert.equal(isDeadSample(100, 0), true)
  assert.equal(isDeadSample(100, 2), false)
})
