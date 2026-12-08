import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isDone, remainingMs, startTimer, stopTimer } from '../src/recipes/timers.ts'

test('a started timer counts down from its duration', () => {
  const timers = startTimer({}, 'washday:1', 3 * 60_000, 1_000)
  assert.equal(remainingMs(timers, 'washday:1', 1_000), 180_000)
  assert.equal(remainingMs(timers, 'washday:1', 61_000), 120_000)
})

test('remaining time never goes below zero, and then the timer is done', () => {
  const timers = startTimer({}, 'k', 1_000, 0)
  assert.equal(remainingMs(timers, 'k', 5_000), 0)
  assert.equal(isDone(timers, 'k', 5_000), true)
  assert.equal(isDone(timers, 'k', 500), false)
})

test('an unknown timer has nothing remaining and is not done', () => {
  assert.equal(remainingMs({}, 'nope', 0), null)
  assert.equal(isDone({}, 'nope', 0), false)
})

test('stopping removes only that timer', () => {
  let timers = startTimer({}, 'a', 1_000, 0)
  timers = startTimer(timers, 'b', 2_000, 0)
  timers = stopTimer(timers, 'a')
  assert.equal(remainingMs(timers, 'a', 0), null)
  assert.equal(remainingMs(timers, 'b', 0), 2_000)
})
