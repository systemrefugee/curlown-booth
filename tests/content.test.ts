import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ARTICLES, articleById, articlesFor, COVER_ID } from '../src/content/articles.ts'
import {
  CATEGORIES,
  candidates,
  filterProducts,
  ingredientTarget,
  noFilters,
  PRODUCTS,
  productsFor,
} from '../src/content/products.ts'
import { recipeById, RECIPES } from '../src/content/recipes.ts'
import { scoreDiagnosis } from '../src/diagnosis/score.ts'
import { variants, VARIANT_IDS } from '../src/content/sample.ts'

const results = VARIANT_IDS.map((id) => scoreDiagnosis(variants[id].answers))
const [basic, growing] = results

test('the requested headlines are in the magazine', () => {
  const titles = ARTICLES.map((a) => a.title)
  for (const t of ['스몰 찹 vs 빅 찹, 언제 자를까', '설페이트프리가 다 순한 건 아니에요', '자라는 중인 머리를 대하는 법', '빗은 언제 쓰나요']) {
    assert.ok(titles.includes(t), t)
  }
})

test('every category chip has articles, and the cover exists', () => {
  for (const c of ['intro', 'transition', 'ingredients', 'styling', 'tools'] as const) {
    assert.ok(ARTICLES.some((a) => a.category === c), c)
  }
  assert.ok(articleById(COVER_ID))
})

test('every article has a body with a pull quote and a related recipe that exists', () => {
  for (const a of ARTICLES) {
    assert.ok(a.body.filter((b) => b.kind === 'p').length >= 3, `${a.id} paragraphs`)
    assert.ok(a.body.some((b) => b.kind === 'quote'), `${a.id} quote`)
    assert.ok(recipeById(a.recipeId), `${a.id} recipe`)
  }
})

test('내 타입에게 narrows the list to articles tagged for the result', () => {
  const mine = articlesFor(growing, 'all', true).map((a) => a.title)
  assert.ok(mine.includes('자라는 중인 머리를 대하는 법'))
  assert.ok(mine.length < ARTICLES.length)
  assert.ok(!articlesFor(basic, 'all', true).some((a) => a.title === '자라는 중인 머리를 대하는 법'))
  assert.equal(articlesFor(basic, 'all', false).length, ARTICLES.length - 1) // all but the cover
  assert.ok(articlesFor(basic, 'tools', false).every((a) => a.category === 'tools'))
})

test('every category offers at least two candidates for every result type', () => {
  for (const c of results) {
    for (const cat of CATEGORIES) assert.ok(candidates(c, cat).length >= 2, `${c.code} ${c.balance} ${cat}`)
  }
})

test('products carry the card facts and never a rank, price, or rating', () => {
  for (const p of PRODUCTS) {
    assert.ok(p.brand && p.name && p.texture && p.weight && p.price, p.id)
    assert.ok(p.facts.length >= 1, `${p.id} facts`)
    assert.ok(['낮음', '보통', '높음'].includes(p.confidence), `${p.id} confidence`)
    assert.ok(!('rank' in p) && !('rating' in p) && !('won' in p), `${p.id} no rank/rating/price`)
  }
})

test('filters narrow by silicone, texture, weight, and price band', () => {
  const list = candidates(basic, 'styler')
  assert.ok(filterProducts(list, { ...noFilters, siliconeFree: true }).every((p) => p.silicone === 'none'))
  assert.ok(filterProducts(list, { ...noFilters, texture: '젤' }).every((p) => p.texture === '젤'))
  assert.ok(filterProducts(list, { ...noFilters, weight: '가벼움' }).every((p) => p.weight === '가벼움'))
  assert.ok(filterProducts(list, { ...noFilters, price: '낮음' }).every((p) => p.price === '낮음'))
})

test('every recipe ingredient opens a non-empty shortlist for every result', () => {
  for (const c of results) {
    for (const r of RECIPES) {
      for (const i of r.ingredients) {
        const t = ingredientTarget(i.type)
        assert.ok(filterProducts(candidates(c, t.category), { ...noFilters, texture: t.texture }).length >= 1, `${c.balance} ${i.type}`)
      }
    }
  }
})

test('home shows three fitting products from different categories', () => {
  for (const c of results) {
    const picks = productsFor(c)
    assert.equal(picks.length, 3)
    assert.equal(new Set(picks.map((p) => p.category)).size, 3)
  }
})

test('article and product copy follows the voice rules', () => {
  for (const f of ['src/content/articles.ts', 'src/content/products.ts']) {
    const strings = readFileSync(f, 'utf8').match(/'[^'\n]*'|`[^`\n]*`/g) ?? []
    for (const s of strings) assert.doesNotMatch(s, /!|완벽|보장|100%/, `${f}: ${s}`)
  }
})
