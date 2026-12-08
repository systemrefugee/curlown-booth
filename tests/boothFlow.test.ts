import { test } from 'node:test'
import assert from 'node:assert/strict'
import { boothReducer, initialBooth, IDLE_MS, type BoothAction, type BoothState, type Screen } from '../src/booth/flow.ts'
import { labelKey } from '../src/booth/result.ts'

type Step = 'START' | 'BACK' | 'PRINT' | ['ANSWER', string | number]
function run(steps: Step[], start: BoothState = initialBooth(0)): BoothState {
  return steps.reduce<BoothState>((s, step) => {
    const a: BoothAction = Array.isArray(step) ? { type: 'ANSWER', value: step[1], now: 0 } : { type: step, now: 0 }
    return boothReducer(s, a)
  }, start)
}
const at = (screen: Screen, lastTouch: number): BoothState => ({ ...initialBooth(lastTouch), screen })

test('four answers lead to the result with W13-L', () => {
  const s = run(['START', ['ANSWER', 'W'], ['ANSWER', 1], ['ANSWER', 3], ['ANSWER', 'L']])
  assert.equal(s.screen, 'result')
  assert.equal(labelKey(s.answers), 'W13-L')
})

test('straight maps to N and unknown to Q', () => {
  assert.equal(run(['START', ['ANSWER', 'straight']]).answers.curl, 'N')
  assert.equal(run(['START', ['ANSWER', 'unknown']]).answers.curl, 'Q')
})

test('BACK steps one screen back and from the first question to idle', () => {
  assert.equal(run(['START', ['ANSWER', 'C'], 'BACK']).screen, 'curl')
  assert.equal(run(['START', 'BACK']).screen, 'idle')
})

test('idle 2 min resets the quiz and the result, but not printing (30 s was too short)', () => {
  assert.equal(IDLE_MS, 120000)
  assert.equal(boothReducer(at('thickness', 0), { type: 'TICK', now: 30000 }).screen, 'thickness')
  assert.equal(boothReducer(at('result', 0), { type: 'TICK', now: IDLE_MS }).screen, 'idle')
  assert.equal(boothReducer(at('thickness', 0), { type: 'TICK', now: IDLE_MS }).screen, 'idle')
  assert.equal(boothReducer(at('result', 0), { type: 'TICK', now: IDLE_MS - 1 }).screen, 'result')
  assert.equal(boothReducer(at('printing', 0), { type: 'TICK', now: 89999 }).screen, 'printing', 'idle never resets printing; only the 90 s ceiling does')
})

test('a reset clears the answers', () => {
  const s = run(['START', ['ANSWER', 'W'], ['ANSWER', 1]])
  assert.deepEqual(boothReducer(s, { type: 'TICK', now: IDLE_MS }).answers, initialBooth(0).answers)
})

test('PRINT goes to printing only from the result', () => {
  assert.equal(boothReducer(at('result', 0), { type: 'PRINT', now: 0 }).screen, 'printing')
  assert.equal(boothReducer(at('curl', 0), { type: 'PRINT', now: 0 }).screen, 'curl')
})

test('PRINTED: printed or dry shows done, an error keeps the result with the error', () => {
  const bitmap = { width: 1, height: 1, data: new Uint8ClampedArray(4) }
  assert.equal(boothReducer(at('printing', 0), { type: 'PRINTED', result: { kind: 'dry', bitmap }, now: 0 }).screen, 'done')
  const err = boothReducer(at('printing', 0), { type: 'PRINTED', result: { kind: 'error', reason: 'not-connected' }, now: 0 })
  assert.equal(err.screen, 'result')
  assert.equal(err.result?.kind, 'error')
})

test('a printing screen that never hears back gives up after the ceiling', async () => {
  const { PRINTING_CEILING_MS } = await import('../src/booth/flow.ts')
  const s = boothReducer(at('printing', 0), { type: 'TICK', now: PRINTING_CEILING_MS })
  assert.equal(s.screen, 'result')
  assert.deepEqual(s.result, { kind: 'error', reason: 'timeout' })
})
