import { test } from 'node:test'
import assert from 'node:assert/strict'
import { describe } from '../src/booth/result.ts'
import { RECIPES } from '../src/content/recipes.ts'
import { ARTICLES } from '../src/content/articles.ts'
import { buildRecipe, otherRecipes } from '../src/ipad/content/recipe.ts'
import { PRODUCTS, rankPicks } from '../src/ipad/content/products.ts'
import { MOODS } from '../src/ipad/content/today.ts'
import { LIBRARY_STEPS, STEP_EN, stepTitle } from '../src/ipad/content/stepNames.ts'
import { allLabelKeys } from '../src/booth/result.ts'
import { ARTICLE_PHOTOS, articleList, articlePhoto, galleryColumns, todaysArticle } from '../src/ipad/content/reading.ts'
import { BIG_TITLE, choyangLines, GALLERY_ORDER, HERO, READING_LOOK } from '../src/ipad/content/readingLook.ts'
import { CHOYANG_GLYPHS, CHOYANG_LINES } from '../src/ipad/art/choyang.generated.ts'
import { BLUR_RANGE, REDUCED_AT, SCROLL_MIN, scrollShare } from '../src/ipad/screens/tabs/articleScroll.ts'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const OIL = '오일·버터로 끝을 감싸 마무리해요.'

test("the Steps pager's titles: every step it can show has a Korean name and an English word (round 10)", () => {
  // the visitor's own recipe: its titles, for every label
  const own = new Set(allLabelKeys().flatMap((k) => buildRecipe(k, {}, null).steps.map((s) => s.title)))
  assert.deepEqual([...own].sort(), ['리브인', '말리기', '세정', '스타일링', '컨디셔너'].sort())
  for (const t of own) assert.ok(stepTitle(t, 1).en, t)
  // every library recipe: one name per step
  for (const r of RECIPES) {
    assert.equal(LIBRARY_STEPS[r.id]?.length, r.steps.length, r.id)
    LIBRARY_STEPS[r.id].forEach((n, i) => assert.ok(stepTitle(n, i + 1).en, `${r.id} ${i + 1}`))
  }
  // every word is used, and the 4 owner-suggested ones are as suggested
  const used = new Set([...own, ...Object.values(LIBRARY_STEPS).flat()])
  assert.deepEqual(Object.keys(STEP_EN).filter((k) => !used.has(k as never)), [])
  assert.equal(STEP_EN['리브인'], 'LEAVE-IN')
  assert.equal(STEP_EN['딥 컨디셔닝'], 'DEEP CONDITION')
  // a step with no name falls back to its number, in Korean
  assert.deepEqual(stepTitle(undefined, 3), { ko: '3단계' })
})

test('five steps; styling is the label rule', () => {
  const r = buildRecipe('C22-L', {}, null)
  assert.deepEqual(r.steps.map((s) => s.n), [1, 2, 3, 4, 5])
  assert.deepEqual(r.steps[3].lines, [...describe('C22-L').recipe.method, '제품 · 크림, 젤', '양 · 적당히, 두 구역으로 나눠서'])
  assert.equal(r.code, 'C22')
  assert.equal(r.product, '크림, 젤')
  assert.equal(r.amount, '적당히, 두 구역으로 나눠서')
  const wash = RECIPES.find((x) => x.id === 'washday')!
  assert.deepEqual(r.steps[0].lines, [wash.steps[0].text])
  assert.deepEqual(r.steps[1].lines, [wash.steps[1].text, wash.steps[2].text])
  assert.equal(r.steps[1].minutes, 3)
  assert.deepEqual(r.steps[4].lines.slice(0, 2), [wash.steps[4].text, wash.steps[5].text])
  assert.equal(r.steps[4].minutes, 10)
  assert.deepEqual(r.steps.map((s) => s.cat), ['wash', 'condition', 'leavein', 'style', 'oil'])
})

test('fine hair makes leave-in optional', () => {
  assert.ok(buildRecipe('W13-L', {}, null).steps[2].lines.includes('리브인은 가볍게, 생략해도 돼요.'))
  assert.ok(buildRecipe('C22-L', {}, null).steps[2].lines.includes('물기가 뚝뚝 떨어질 때 리브인을 먼저 발라요.'))
})

test('coarse hair or high porosity adds the oil line', () => {
  const last = (k: string, s = {}) => buildRecipe(k, s, null).steps[4].lines.at(-1)
  assert.equal(last('C32-L'), OIL)
  assert.equal(last('C22-L', { POR: 'H' }), OIL)
  assert.notEqual(last('C22-L'), OIL)
})

test('no data means no picks', () => {
  assert.ok(buildRecipe('C22-L', {}, null).steps.every((s) => s.pick === null))
})

test("an owned product of a step's category replaces its pick (the most recent wins), the others stay recommendations", () => {
  const base = buildRecipe('C22-L', {}, PRODUCTS)
  assert.ok(base.steps.every((s) => !s.owned))
  const wash = rankPicks(PRODUCTS!, 'C22', 'wash', {}, Infinity)
  const style = rankPicks(PRODUCTS!, 'C22', 'style', {}, Infinity)
  const r = buildRecipe('C22-L', {}, PRODUCTS, [wash[2].id, style[1].id, wash[1].id])
  assert.equal(r.steps[0].pick?.id, wash[1].id)
  assert.equal(r.steps[0].owned, true)
  assert.equal(r.steps[3].pick?.id, style[1].id)
  assert.equal(r.steps[3].owned, true)
  for (const i of [1, 2, 4]) assert.deepEqual(r.steps[i], base.steps[i])
  // an id that is not this type's product is ignored
  assert.deepEqual(buildRecipe('C22-L', {}, PRODUCTS, ['nope']).steps, base.steps)
})

test('tips follow the stamps', () => {
  assert.deepEqual(buildRecipe('C22-L', {}, null).tips, [])
  assert.equal(buildRecipe('C22-L', { BAL: 'P' }, null).tips.length, 1)
})

test('other recipes', () => {
  assert.equal(otherRecipes('Q22-L')[0].id, 'transition')
  const o = otherRecipes('C22-L')
  assert.equal(o.length, 3)
  assert.ok(o.every((r) => r.id !== 'washday'))
  assert.equal(new Set(o.map((r) => r.id)).size, 3)
  assert.equal(otherRecipes('Q22-L').length, 3)
})

test('moods map to recipes', () => {
  assert.deepEqual(MOODS.map((m) => [m.id, m.recipeId]), [['frizz', 'monsoon'], ['dry', 'winter'], ['flat', 'refresh'], ['rough', 'deep']])
  for (const m of MOODS) assert.ok(RECIPES.some((r) => r.id === m.recipeId))
})

test('article pick by curl; the gallery in the file order, protein in today’s place (12/06 round 14)', () => {
  const want = { Q: 'article-growing', N: 'article-check', W: 'article-afternoon', C: 'article-cast', S: 'article-towel' }
  for (const [c, id] of Object.entries(want)) {
    const key = `${c}22-L`
    assert.equal(todaysArticle(key).id, id)
    const list = articleList(key).map((a) => a.id)
    assert.equal(list.length, ARTICLES.length - 1)
    assert.deepEqual([...list, id].sort(), ARTICLES.map((a) => a.id).sort(), `${c}: every article once`)
    // the file's eleven in their places, today's place taken by protein
    assert.deepEqual(list, GALLERY_ORDER.slice(0, 11).map((x) => (x === id ? 'article-protein' : x)), c)
  }
  // the file's 읽을거리 (N: 오늘의 한 편 is check): left comb, afternoon, sulfate, growing, boundary, cast
  const [left, right] = galleryColumns(articleList('N22-L').map((a) => a.id.slice(8)))
  assert.deepEqual(left, ['comb', 'afternoon', 'sulfate', 'growing', 'boundary', 'cast'])
  assert.deepEqual(right, ['protein', 'order', 'towel', 'chop', 'half'])
})

test('읽을거리 layout (12/06 round 14): every article has its tile, title and photo place; heroes for every pick', () => {
  assert.deepEqual(Object.keys(READING_LOOK).sort(), ARTICLES.map((a) => a.id).sort())
  for (const [id, l] of Object.entries(READING_LOOK)) {
    const [bw, bh] = l.box
    const [x, y, w, h] = l.photo
    // the photo is the whole 16:9 frame, scaled, never stretched; it covers its box (the subject is the file's crop)
    assert.ok(Math.abs(w / h - 16 / 9) < 0.01, `${id}: ${w / h}`)
    assert.ok(x <= 0 && y <= 0 && x + w >= bw - 0.05 && y + h >= bh - 0.05, `${id}: covers its box`)
    assert.ok(Math.abs(bw - 416.7) < 1.5, `${id}: one column width`)
    assert.ok(l.lines.length >= 1 && l.page.length >= 1 && l.page.length <= 2, id)
    // the title says the same in the gallery and on the page
    assert.equal(l.page.join(' '), l.lines.join(' '), id)
    if (l.title.align !== 'center') assert.ok(typeof l.title.x === 'number', id)
  }
  // protein's fingertips: the whole frame, nothing cut
  assert.deepEqual(READING_LOOK['article-protein'].photo, [0, 0, ...READING_LOOK['article-protein'].box])
  // 오늘의 한 편: each article a curl type can pick has its card; the photo full height, never short of the card
  for (const c of ['Q', 'N', 'W', 'C', 'S']) {
    const h = READING_LOOK[todaysArticle(`${c}22-L`).id].hero
    assert.ok(h, c)
    const w = (HERO.box[1] * 16) / 9
    assert.ok(h!.x <= 0 && h!.x + w >= HERO.box[0] - 0.5, `${c}: ${h!.x}`)
  }
})

test('SD Choyang (12/06 round 14): outlines for every title line, and no font file of it anywhere in the repo', () => {
  const lines = choyangLines()
  assert.deepEqual(Object.keys(CHOYANG_LINES).sort(), [...lines].sort())
  for (const t of lines) {
    const l = CHOYANG_LINES[t]
    assert.equal(l.x.length, [...t].length, t)
    for (const ch of t) if (ch !== ' ') assert.ok(CHOYANG_GLYPHS[ch], `${t}: ${ch}`)
    // the article page's text column (75.5 px margins at 1024)
    assert.ok(l.advance * BIG_TITLE.size <= 873, `${t}: ${l.advance * BIG_TITLE.size} px`)
  }
  const root = path.join(import.meta.dirname, '..')
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).split('\n')
  assert.deepEqual(files.filter((f) => /choyang|초양|70cc57fd12ae1087/i.test(f) && !/\.(ts|tsx)$/.test(f)), [])
  for (const f of files.filter((f) => /\.(otf|ttf|woff2?)$/i.test(f))) assert.ok(!/choyang|sandoll/i.test(f), f)
  assert.ok(!/@font-face[^}]*choyang/is.test(fs.readFileSync(path.join(root, 'src/ipad/ipad.css'), 'utf8')))
})

test('the article page: the photo blurs and the header comes in with the scroll; with reduced motion only past a threshold', () => {
  assert.equal(scrollShare(0, BLUR_RANGE, false), 0)
  assert.equal(scrollShare(BLUR_RANGE / 2, BLUR_RANGE, false), 0.5)
  assert.equal(scrollShare(BLUR_RANGE * 3, BLUR_RANGE, false), 1)
  assert.equal(scrollShare(-40, BLUR_RANGE, false), 0, 'rubber band at the top')
  for (const y of [0, 30, REDUCED_AT]) assert.equal(scrollShare(y, BLUR_RANGE, true), 0)
  for (const y of [REDUCED_AT + 1, 300, 900]) assert.equal(scrollShare(y, BLUR_RANGE, true), 1)
  // a short article still scrolls the photo under the header
  assert.ok(SCROLL_MIN >= 576 - 200)
})

test('reading photos (12/06): every article has its owner photo, a webp under 300 KB in public/reading', () => {
  const dir = path.join(import.meta.dirname, '../src/ipad/public/reading')
  assert.deepEqual([...ARTICLE_PHOTOS].sort(), ARTICLES.map((a) => a.id).sort())
  assert.deepEqual(fs.readdirSync(dir).sort(), ARTICLES.map((a) => `${a.id}.webp`).sort(), 'only the 12 chosen files, no alternates')
  for (const a of ARTICLES) {
    assert.equal(articlePhoto(a.id), `reading/${a.id}.webp`)
    const buf = fs.readFileSync(path.join(dir, `${a.id}.webp`))
    assert.ok(buf.length < 300 * 1024, `${a.id}: ${buf.length} bytes`)
    assert.equal(buf.toString('ascii', 0, 4), 'RIFF', a.id)
    assert.equal(buf.toString('ascii', 8, 12), 'WEBP', a.id)
  }
  assert.equal(articlePhoto('no-such-article'), undefined)
})
