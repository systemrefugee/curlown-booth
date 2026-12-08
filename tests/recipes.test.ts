import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { RECIPES, recipeById, recipesFor, recommendedRecipe, TOOLS } from '../src/content/recipes.ts'
import { PRODUCT_TYPES } from '../src/content/products.ts'
import { recipeTag } from '../src/content/copy.ts'
import { scoreDiagnosis } from '../src/diagnosis/score.ts'
import { variants } from '../src/content/sample.ts'

const basic = scoreDiagnosis(variants.basic.answers)
const growing = scoreDiagnosis(variants.growing.answers)
const perm = scoreDiagnosis(variants.perm.answers)
const expert = scoreDiagnosis(variants.expert.answers)

test('the library holds the four requested recipes', () => {
  const titles = RECIPES.map((r) => r.title)
  for (const t of ['기본 워시데이', '세컨데이 리프레시', '주 1회 딥 컨디셔닝', '자라는 중 구간 케어']) {
    assert.ok(titles.includes(t), t)
  }
})

test('every filter category has at least one recipe', () => {
  for (const c of ['washday', 'refresh', 'intensive', 'seasonal'] as const) {
    assert.ok(RECIPES.some((r) => r.category === c), c)
  }
})

test('every recipe is complete: difficulty 1–3, steps, known ingredient types and tools, positive timers', () => {
  for (const r of RECIPES) {
    assert.ok([1, 2, 3].includes(r.difficulty), `${r.id} difficulty`)
    assert.ok(r.steps.length >= 3, `${r.id} steps`)
    assert.ok(r.ingredients.length >= 2, `${r.id} ingredients`)
    for (const i of r.ingredients) {
      assert.ok(PRODUCT_TYPES.includes(i.type), `${r.id} ingredient ${i.type}`)
      assert.ok(i.amount.length > 0, `${r.id} amount`)
    }
    for (const t of r.tools) assert.ok(t in TOOLS, `${r.id} tool ${t}`)
    for (const s of r.steps) if (s.minutes !== undefined) assert.ok(s.minutes > 0, `${r.id} timer`)
    assert.ok(r.tip.length > 0, `${r.id} tip`)
  }
})

test('the requested tip and warning appear', () => {
  assert.ok(RECIPES.some((r) => r.tip === '겨울엔 리브인 양을 조금 늘려요'))
  assert.ok(RECIPES.some((r) => r.caution?.includes('펴진 구간과 뿌리 경계는 당기지 않아요')))
})

test('the type tag reads code · balance · porosity 맞춤', () => {
  assert.equal(recipeTag(basic), 'C23 · 균형 · 저다공성 맞춤')
  assert.equal(recipeTag(perm), 'C23 · 단백질 부족 · 고다공성 맞춤')
  assert.equal(recipeTag(growing), '?23 · 수분 부족 · 중다공성 맞춤')
})

test('recommendation: growing out gets the transition recipe, otherwise by balance', () => {
  assert.equal(recommendedRecipe(growing).title, '자라는 중 구간 케어')
  assert.equal(recommendedRecipe(basic).title, '기본 워시데이')
  assert.equal(recommendedRecipe(expert).title, '주 1회 딥 컨디셔닝')
})

test('recipesFor puts the recommendation first and filters by category', () => {
  const all = recipesFor(growing, 'all')
  assert.equal(all.length, RECIPES.length)
  assert.equal(all[0].title, '자라는 중 구간 케어')
  const refresh = recipesFor(basic, 'refresh')
  assert.ok(refresh.length > 0 && refresh.every((r) => r.category === 'refresh'))
})

test('recipeById finds each recipe', () => {
  for (const r of RECIPES) assert.equal(recipeById(r.id), r)
})

test('recipe and product copy follows the voice rules (no !, 완벽, 보장, 100%)', () => {
  for (const f of ['src/content/recipes.ts', 'src/content/products.ts']) {
    const text = readFileSync(f, 'utf8')
    const strings = text.match(/'[^'\n]*'|`[^`\n]*`/g) ?? []
    for (const s of strings) assert.doesNotMatch(s, /!|완벽|보장|100%/, `${f}: ${s}`)
  }
})
