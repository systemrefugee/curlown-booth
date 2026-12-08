import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buttonMetrics } from '../src/ui/buttonMetrics.ts'

// From Pattern_261101: label 36% of the height, ends padded 44% of the height.
test('standard 52px button: 23px end padding, 19px label, as in the artwork', () => {
  assert.deepEqual(buttonMetrics(52), { height: 52, padX: 23, fontSize: 19 })
})

test('small 40px button keeps the same ratios', () => {
  assert.deepEqual(buttonMetrics(40), { height: 40, padX: 18, fontSize: 14 })
})

test('the 64px 요리 모드 button keeps the same ratios', () => {
  assert.deepEqual(buttonMetrics(64), { height: 64, padX: 28, fontSize: 23 })
})
