import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createJobProgress } from '../src/booth/print/progress.ts'

const clock = () => {
  let t = 0
  return { now: () => t, at: (ms: number) => { t = ms } }
}

test('each stage weighs what it took last time', () => {
  const job = createJobProgress({ send: 6000, paper: 2000 }, clock().now)
  assert.equal(job.report({ stage: 'send', fraction: 0.5 }), 0.375)
  assert.equal(job.report({ stage: 'paper', fraction: 0 }), 0.75)
  assert.equal(job.report({ stage: 'paper', fraction: 1 }), 1)
})

test('the bar never goes back', () => {
  const job = createJobProgress({ send: 1000, paper: 1000 }, clock().now)
  assert.equal(job.report({ stage: 'paper', fraction: 0.5 }), 0.75)
  assert.equal(job.report({ stage: 'paper', fraction: 0.2 }), 0.75)
})

test('measures this job: send until the paper starts, paper until its last report', () => {
  const c = clock()
  const job = createJobProgress({ send: 1, paper: 1 }, c.now)
  c.at(100)
  job.report({ stage: 'send', fraction: 0 })
  c.at(5000)
  job.report({ stage: 'send', fraction: 1 })
  c.at(6100)
  job.report({ stage: 'paper', fraction: 0 })
  c.at(7600)
  job.report({ stage: 'paper', fraction: 1 })
  assert.deepEqual(job.stageMs(), { send: 6000, paper: 1500 })
})

test('no measurement unless both stages reported', () => {
  const job = createJobProgress({ send: 1, paper: 1 }, clock().now)
  assert.equal(job.stageMs(), undefined)
  job.report({ stage: 'send', fraction: 1 })
  assert.equal(job.stageMs(), undefined)
})
