import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lockOrientation } from '../src/booth/orientation.ts'

test('a lock the browser grants gives true', async () => {
  const locked: string[] = []
  const screenOrientation = { lock: async (type: string) => { locked.push(type) } }
  assert.equal(await lockOrientation('any', screenOrientation), true)
  assert.deepEqual(locked, ['any'])
})

test('a browser that refuses the lock (a plain tab) gives false', async () => {
  const refusing = { lock: async () => { throw new DOMException('not installed', 'NotSupportedError') } }
  assert.equal(await lockOrientation('portrait', refusing), false)
})

test('a browser without the lock (Safari) gives false', async () => {
  const lockless = { lock: () => { throw new TypeError('lock is not a function') } }
  assert.equal(await lockOrientation('portrait', lockless), false)
})
