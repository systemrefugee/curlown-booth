import { test } from 'node:test'
import assert from 'node:assert/strict'
import { emptyAnswers, isComplete, progressOf, screensFor, sectionOf } from '../src/diagnosis/flow.ts'

const ALL = [
  'treatment',
  'treatmentWhen',
  'treatmentRemains',
  'pattern',
  'thickness',
  'density',
  'goals',
  'scalp',
  'wetTest',
  'signals',
  'porosity',
]

test('screensFor lists all 11 screens when a treatment was chosen', () => {
  assert.deepEqual(screensFor({ ...emptyAnswers(), treatments: ['perm'] }), ALL)
})

test('screensFor drops both follow-ups when 없음 is chosen, leaving 9 screens', () => {
  const screens = screensFor({ ...emptyAnswers(), treatments: ['none'] })
  assert.equal(screens.length, 9)
  assert.ok(!screens.includes('treatmentWhen'))
  assert.ok(!screens.includes('treatmentRemains'))
})

test('sectionOf maps the treatment screens to 1 and the rest to 2–9', () => {
  assert.deepEqual(ALL.map((s) => sectionOf(s as never)), [1, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9])
})

test('progressOf advances by thirds through section 1, then by whole sections', () => {
  assert.equal(progressOf('treatment'), 0)
  assert.equal(progressOf('treatmentWhen'), 1 / 27)
  assert.equal(progressOf('treatmentRemains'), 2 / 27)
  assert.equal(progressOf('pattern'), 1 / 9)
  assert.equal(progressOf('porosity'), 8 / 9)
})

test('multi-select screens need at least one choice', () => {
  assert.equal(isComplete('treatment', emptyAnswers()), false)
  assert.equal(isComplete('treatment', { ...emptyAnswers(), treatments: ['none'] }), true)
  assert.equal(isComplete('goals', emptyAnswers()), false)
  assert.equal(isComplete('goals', { ...emptyAnswers(), goals: ['volume'] }), true)
})

test('scalp needs a type; the warning flags are optional', () => {
  assert.equal(isComplete('scalp', { ...emptyAnswers(), scalpFlags: ['odor'] }), false)
  assert.equal(isComplete('scalp', { ...emptyAnswers(), scalpType: 'dry' }), true)
})

test('signals needs both scales answered', () => {
  assert.equal(isComplete('signals', { ...emptyAnswers(), moisture: 1 }), false)
  assert.equal(isComplete('signals', { ...emptyAnswers(), moisture: 0, protein: 0 }), true)
})

test('single-choice screens need a non-null value', () => {
  assert.equal(isComplete('thickness', emptyAnswers()), false)
  assert.equal(isComplete('thickness', { ...emptyAnswers(), thickness: 1 }), true)
  assert.equal(isComplete('porosity', { ...emptyAnswers(), porosity: 'slow' }), true)
})
