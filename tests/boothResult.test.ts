import { test } from 'node:test'
import assert from 'node:assert/strict'
import { allLabelKeys, describe, labelKey, labelUrl } from '../src/booth/result.ts'

test('labelKey needs all four answers', () => {
  assert.equal(labelKey({ curl: 'W', thickness: 1, density: 3, length: null }), null)
  assert.equal(labelKey({ curl: 'W', thickness: 1, density: 3, length: 'L' }), 'W13-L')
})

test('90 distinct keys in W, C, S, Q, N order', () => {
  const keys = allLabelKeys()
  assert.equal(keys.length, 90)
  assert.equal(new Set(keys).size, 90)
  assert.equal(keys[0], 'W11-L')
  assert.equal(keys[1], 'W11-S')
  assert.equal(keys.at(-1), 'N33-S')
})

test('W13-L matches the designer master copy', () => {
  const d = describe('W13-L')
  assert.equal(d.code, 'W13')
  assert.deepEqual(d.triad, ['WAVY', 'FINE', 'DENSE'])
  assert.equal(d.sentence, '가는 모발에 숱이 많은 웨이브')
  assert.equal(d.silhouette, 'W-L')
  assert.deepEqual(d.recipe, {
    product: '무스, 가벼운 젤',
    amount: '넉넉히, 네 구역으로 나눠서',
    method: ['젖은 머리에 쓸어내리듯 바르고,', '아래에서 위로 쥐어올리기'],
  })
})

test('C22 and S22 sentences match the master', () => {
  assert.equal(describe('C22-S').sentence, '중간 모발에 숱이 적당한 곱슬')
  assert.equal(describe('S22-L').sentence, '중간 모발에 숱이 적당한 강한곱슬')
  assert.deepEqual(describe('S22-L').triad, ['SPIRAL', 'MEDIUM', 'MODERATE'])
})

test('unknown and straight show ? and short one-line words', () => {
  assert.equal(describe('Q22-S').code, '?22')
  assert.equal(describe('N22-L').code, '?22')
  assert.equal(describe('Q31-L').sentence, '굵은 모발에 숱이 적은 모르는 컬')
  assert.deepEqual(describe('S11-L').recipe.method, ['수분 크림을 넉넉히 바르고,', '손가락으로 한 가닥씩 감기'])
  assert.equal(describe('N22-L').sentence, '중간 모발에 숱이 적당한 숨은 컬')
  assert.deepEqual(describe('N22-L').triad, ['STRAIGHT', 'MEDIUM', 'MODERATE'])
  assert.deepEqual(describe('Q22-L').triad, ['UNKNOWN', 'MEDIUM', 'MODERATE'])
  assert.equal(describe('N22-S').silhouette, 'N-S')
})

test('every key has a two-line method and non-empty product and amount', () => {
  for (const k of allLabelKeys()) {
    const r = describe(k).recipe
    assert.equal(r.method.length, 2, k)
    assert.ok(r.product && r.amount && r.method[0] && r.method[1], k)
  }
})

test('labelUrl encodes the key', () => {
  assert.equal(labelUrl('W13-L'), '/labels/W13-L.png')
})
