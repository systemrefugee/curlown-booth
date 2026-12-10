import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createJobProgress } from '../src/booth/print/progress.ts'

const clock = () => {
  let t = 0
  return { now: () => t, at: (ms: number) => { t = ms } }
}

test('each stage weighs what it took last time', () => {
  const job = createJobProgress({ calibrate: 2000, send: 6000, paper: 2000 }, clock().now)
  job.report({ stage: 'calibrate', fraction: 1 })
  assert.equal(job.shareDone(), 0.2)
  job.report({ stage: 'send', fraction: 0.5 })
  assert.equal(job.shareDone(), 0.5)
  job.report({ stage: 'paper', fraction: 0 })
  assert.equal(job.shareDone(), 0.8)
  job.report({ stage: 'paper', fraction: 1 })
  assert.equal(job.shareDone(), 1)
})

test('nothing reported yet: 0', () => {
  assert.equal(createJobProgress({ calibrate: 1, send: 1, paper: 1 }, clock().now).shareDone(), 0)
})

test('calibration fills with time against last time, held below its end until it ends', () => {
  const c = clock()
  const job = createJobProgress({ calibrate: 1000, send: 500, paper: 500 }, c.now)
  job.report({ stage: 'calibrate', fraction: 0 })
  c.at(500)
  assert.equal(job.shareDone(), 0.25)
  c.at(5000)
  assert.equal(job.shareDone(), 0.45)
  job.report({ stage: 'calibrate', fraction: 1 })
  assert.equal(job.shareDone(), 0.5)
})

test('the bar never goes back', () => {
  const job = createJobProgress({ calibrate: 0, send: 1000, paper: 1000 }, clock().now)
  job.report({ stage: 'paper', fraction: 0.5 })
  assert.equal(job.shareDone(), 0.75)
  job.report({ stage: 'paper', fraction: 0.2 })
  assert.equal(job.shareDone(), 0.75)
})

test('measures this job: each stage until the next starts, paper until its last report', () => {
  const c = clock()
  const job = createJobProgress({ calibrate: 1, send: 1, paper: 1 }, c.now)
  c.at(100)
  job.report({ stage: 'calibrate', fraction: 0 })
  c.at(3100)
  job.report({ stage: 'calibrate', fraction: 1 })
  c.at(3200)
  job.report({ stage: 'send', fraction: 0 })
  c.at(9200)
  job.report({ stage: 'paper', fraction: 0 })
  c.at(10700)
  job.report({ stage: 'paper', fraction: 1 })
  assert.deepEqual(job.stageMs(), { calibrate: 3100, send: 6000, paper: 1500 })
})

test('no measurement unless every stage reported', () => {
  const job = createJobProgress({ calibrate: 1, send: 1, paper: 1 }, clock().now)
  assert.equal(job.stageMs(), undefined)
  job.report({ stage: 'send', fraction: 1 })
  job.report({ stage: 'paper', fraction: 1 })
  assert.equal(job.stageMs(), undefined)
})
