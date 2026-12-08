import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scoreDiagnosis } from '../src/diagnosis/score.ts'
import { variants } from '../src/content/sample.ts'
import { boardLabel, cardSubtitle, treatmentCaption } from '../src/content/copy.ts'

// The variants table in the plan is the contract for scoring.
test('기본 scores to C23, balanced sage, low damage, no banner', () => {
  const card = scoreDiagnosis(variants.basic.answers)
  assert.equal(card.code, 'C23')
  assert.deepEqual(card.tags, [])
  assert.equal(card.balance, 'balanced')
  assert.equal(card.porosity, 'low')
  assert.equal(card.color, '#A8B49B')
  assert.equal(card.damage, 'low')
  assert.equal(card.scalpAlert, false)
  assert.equal(card.hair, 'curly')
})

test('자라는 중 scores to ?23 with the growing tag, moisture sky, medium damage', () => {
  const card = scoreDiagnosis(variants.growing.answers)
  assert.equal(card.code, '?23')
  assert.deepEqual(card.tags, ['growing'])
  assert.equal(card.balance, 'moisture')
  assert.equal(card.porosity, 'medium')
  assert.equal(card.color, '#BDD2DF')
  assert.equal(card.damage, 'medium')
  assert.equal(card.scalpAlert, false)
  assert.equal(card.hair, 'curly')
})

test('펌 컬 scores to C23 임시, protein pink, high porosity, medium damage', () => {
  const card = scoreDiagnosis(variants.perm.answers)
  assert.equal(card.code, 'C23')
  assert.deepEqual(card.tags, ['temporary'])
  assert.equal(card.balance, 'protein')
  assert.equal(card.porosity, 'high')
  assert.equal(card.color, '#E1D2D3')
  assert.equal(card.damage, 'medium')
  assert.equal(card.scalpAlert, false)
})

test('전문가 안내 scores to C23, both lacking lilac, high damage, scalp banner', () => {
  const card = scoreDiagnosis(variants.expert.answers)
  assert.equal(card.code, 'C23')
  assert.deepEqual(card.tags, [])
  assert.equal(card.balance, 'both')
  assert.equal(card.porosity, 'low')
  assert.equal(card.color, '#C4B1C6')
  assert.equal(card.damage, 'high')
  assert.equal(card.scalpAlert, true)
})

test('subtitles match the plan: 머리 replaces the curl word only for 자라는 중', () => {
  assert.equal(cardSubtitle(scoreDiagnosis(variants.basic.answers)), '중간 굵기에 숱이 많은 곱슬')
  assert.equal(cardSubtitle(scoreDiagnosis(variants.growing.answers)), '중간 굵기에 숱이 많은 머리')
  assert.equal(cardSubtitle(scoreDiagnosis(variants.perm.answers)), '중간 굵기에 숱이 많은 곱슬')
  assert.equal(cardSubtitle(scoreDiagnosis(variants.expert.answers)), '중간 굵기에 숱이 많은 곱슬')
})

test('board labels match the plan for all four variants', () => {
  assert.equal(boardLabel('basic', scoreDiagnosis(variants.basic.answers)), '기본 · C23 · 균형')
  assert.equal(boardLabel('growing', scoreDiagnosis(variants.growing.answers)), '자라는 중 · ?23 · 수분 부족')
  assert.equal(boardLabel('perm', scoreDiagnosis(variants.perm.answers)), '펌 컬 · C23 임시 · 단백질 부족')
  assert.equal(boardLabel('expert', scoreDiagnosis(variants.expert.answers)), '전문가 안내 · C23 · 둘 다 부족')
})

test('pattern 잘 모르겠어요 without growing gives ? and the middle hair type', () => {
  const card = scoreDiagnosis({ ...variants.basic.answers, pattern: 'unknown' })
  assert.equal(card.curl, '?')
  assert.equal(card.hair, 'curly')
})

test('growing wins over a remaining perm: tag is 자라는 중, never 임시', () => {
  const card = scoreDiagnosis({ ...variants.growing.answers, treatments: ['straight', 'perm'] })
  assert.deepEqual(card.tags, ['growing'])
})

test('treatment caption names the period and what remains', () => {
  assert.equal(treatmentCaption(scoreDiagnosis(variants.basic.answers)), null)
  assert.equal(treatmentCaption(scoreDiagnosis(variants.growing.answers)), '시술 후 6개월 이상 · 펴진 부분이 남아 있어요')
  assert.equal(treatmentCaption(scoreDiagnosis(variants.perm.answers)), '시술 후 1–6개월 · 펌한 부분이 남아 있어요')
  assert.equal(treatmentCaption(scoreDiagnosis(variants.expert.answers)), '시술 후 1개월 이내 · 탈색한 부분이 남아 있어요')
  const multi = scoreDiagnosis({ ...variants.perm.answers, treatments: ['perm', 'bleach'] })
  assert.equal(treatmentCaption(multi), '시술 후 1–6개월 · 시술한 부분이 남아 있어요')
  const cut = scoreDiagnosis({ ...variants.perm.answers, treatmentRemains: 'no' })
  assert.equal(treatmentCaption(cut), '시술 후 1–6개월 · 시술한 부분은 거의 잘라 냈어요')
})

test('goals never count toward damage', () => {
  const a = scoreDiagnosis({ ...variants.basic.answers, goals: ['repair', 'chop'] })
  assert.equal(a.damage, 'low')
})
