import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reduce, schemeFor, dealCombos, dealLetterCombos, INITIAL, SAMPLE_KEY, COMBO_BG, COMBO_COUNT, type Action, type AppState } from '../src/ipad/state.ts'
import { PRODUCTS } from '../src/ipad/content/products.ts'
import { buildRecipe, seedOwned, SEED_OWNED } from '../src/ipad/content/recipe.ts'

/** A fixed random source for new visits, and the stamp colours it deals. */
const R = () => 0
const DEALT = dealCombos(R)
const LETTERS = dealLetterCombos(R)
/** A visit's letter colours, fixed for the hand-made states below. */
const LC = { BAL: { P: 0, E: 1, M: 4, D: 3 }, POR: { L: 3, N: 0, H: 1 }, HP: { O: 2, X: 1 } }
const label = (key = 'C22-L', stamps = {}): AppState => ({ screen: 'label', visit: { key, stamps, source: 'scan', owned: [], ownedTouched: false, combos: { BAL: 0, POR: 1, HP: 2 }, letterCombos: LC }, tab: 'today', detail: null, prompt: null, declined: null, homeAsk: false, cal: { day: null, month: false } })
const recipe = (key = 'C22-L'): AppState => ({ ...label(key), screen: 'recipe' })
const tabs = (key = 'C22-L', detail: AppState['detail'] = null): AppState => ({ ...label(key), screen: 'tabs', detail })

test('a scan on idle opens that label as a fresh visit', () => {
  assert.deepEqual(reduce(INITIAL, { type: 'scanned', key: 'C22-L' }, R),
    { screen: 'label', visit: { key: 'C22-L', stamps: {}, source: 'scan', owned: seedOwned('C22-L', {}, PRODUCTS), ownedTouched: false, combos: DEALT, letterCombos: LETTERS }, tab: 'today', detail: null, prompt: null, declined: null, homeAsk: false, cal: { day: null, month: false } })
})

test('the same label again is ignored on every screen (same object back)', () => {
  for (const s of [label(), recipe(), tabs(), tabs('C22-L', { kind: 'recipe', id: 'x' })]) {
    assert.equal(reduce(s, { type: 'scanned', key: 'C22-L' }), s)
  }
})

test('a different label during a visit asks first: the popup, nothing else changes', () => {
  const steps = tabs('C22-L', { kind: 'steps', recipeId: 'mine' })
  for (const s of [label(), recipe(), tabs(), steps, { ...recipe(), detail: { kind: 'steps', recipeId: 'mine' } } as AppState]) {
    const n = reduce(s, { type: 'scanned', key: 'S31-N' })
    assert.deepEqual(n, { ...s, prompt: 'S31-N' }, s.screen)
    // the same new label again while the popup is up: same object back
    assert.equal(reduce(n, { type: 'scanned', key: 'S31-N' }), n)
    // the visitor's own label does nothing, popup or not
    assert.equal(reduce(n, { type: 'scanned', key: 'C22-L' }), n)
  }
  // a third label replaces the question
  assert.equal(reduce({ ...label(), prompt: 'S31-N' }, { type: 'scanned', key: 'W11-H' }).prompt, 'W11-H')
})

test('[네] starts over with the new label and no stamps', () => {
  const s: AppState = { ...tabs('C22-L', { kind: 'product', id: 'p' }), tab: 'reading', prompt: 'S31-N' }
  s.visit!.stamps = { BAL: 'P' }
  assert.deepEqual(reduce(s, { type: 'promptYes' }, R),
    { screen: 'label', visit: { key: 'S31-N', stamps: {}, source: 'scan', owned: [], ownedTouched: false, combos: DEALT, letterCombos: LETTERS }, tab: 'today', detail: null, prompt: null, declined: null, homeAsk: false, cal: { day: null, month: false } })
})

test('[아니요] closes the popup, keeps the visit and records the declined label (a new object each time)', () => {
  const s: AppState = { ...recipe(), detail: { kind: 'steps', recipeId: 'mine' }, prompt: 'S31-N' }
  const n = reduce(s, { type: 'promptNo' })
  assert.deepEqual(n, { ...s, prompt: null, declined: { key: 'S31-N' } })
  const again = reduce(reduce(n, { type: 'scanned', key: 'S31-N' }), { type: 'promptNo' })
  assert.deepEqual(again.declined, { key: 'S31-N' })
  assert.notEqual(again.declined, n.declined)
  const none = recipe()
  assert.equal(reduce(none, { type: 'promptNo' }), none)
  assert.equal(reduce(none, { type: 'promptYes' }), none)
})

test('[처음으로] and the idle timeout drop an open popup', () => {
  const s: AppState = { ...tabs(), prompt: 'S31-N' }
  assert.equal(reduce(s, { type: 'home' }).prompt, null)
  assert.deepEqual(reduce(s, { type: 'timeout' }), INITIAL)
})

test('a scan on the keypad opens the new label', () => {
  const n = reduce({ ...INITIAL, screen: 'keypad' }, { type: 'scanned', key: 'C22-L' })
  assert.equal(n.screen, 'label')
  assert.equal(n.visit?.key, 'C22-L')
})

test('keypad entry and sample open the label', () => {
  const k = reduce(reduce(INITIAL, { type: 'openKeypad' }), { type: 'entered', key: 'W11-H' }, R)
  assert.deepEqual(k, { screen: 'label', visit: { key: 'W11-H', stamps: {}, source: 'keypad', owned: [], ownedTouched: false, combos: DEALT, letterCombos: LETTERS }, tab: 'today', detail: null, prompt: null, declined: null, homeAsk: false, cal: { day: null, month: false } })
  const s = reduce(INITIAL, { type: 'sample' }, R)
  assert.deepEqual(s.visit, { key: SAMPLE_KEY, stamps: {}, source: 'sample', owned: seedOwned(SAMPLE_KEY, {}, PRODUCTS), ownedTouched: false, combos: DEALT, letterCombos: LETTERS })
  assert.equal(SAMPLE_KEY, 'C22-L')
  assert.equal(s.screen, 'label')
  assert.equal(reduce({ ...INITIAL, screen: 'keypad' }, { type: 'closeKeypad' }).screen, 'idle')
  assert.equal(reduce(INITIAL, { type: 'openKeypad' }).screen, 'keypad')
})

test('stamps set and clear on the label', () => {
  const a = reduce(label(), { type: 'stamp', kind: 'BAL', value: 'P' })
  assert.deepEqual(a.visit?.stamps, { BAL: 'P' })
  const b = reduce(a, { type: 'stamp', kind: 'BAL', value: null })
  assert.deepEqual(b.visit?.stamps, {})
})

test('the guided order: label → recipe → tabs(today)', () => {
  const r = reduce(label(), { type: 'labelDone' })
  assert.equal(r.screen, 'recipe')
  const t = reduce(r, { type: 'recipeDone' })
  assert.equal(t.screen, 'tabs')
  assert.equal(t.tab, 'today')
  assert.equal(t.visit?.key, 'C22-L')
})

test('wrong-screen actions are no-ops (double taps)', () => {
  const cases: [AppState, Action][] = [
    [recipe(), { type: 'labelDone' }],
    [tabs(), { type: 'recipeDone' }],
    [label(), { type: 'tab', tab: 'recipes' }],
    [INITIAL, { type: 'home' }],
    [INITIAL, { type: 'askHome' }],
    [{ ...INITIAL, screen: 'keypad' }, { type: 'askHome' }],
    [tabs(), { type: 'homeNo' }],
    [tabs(), { type: 'stamp', kind: 'BAL', value: 'P' }],
    [tabs(), { type: 'openKeypad' }],
    [label(), { type: 'open', detail: { kind: 'recipe', id: 'x' } }],
    [label(), { type: 'back' }],
  ]
  for (const [s, a] of cases) assert.equal(reduce(s, a), s, a.type)
})

test('details open on recipe and tabs and close with back; tab change closes a detail', () => {
  const steps = { kind: 'steps', recipeId: 'mine' } as const
  const onRecipe = reduce(recipe(), { type: 'open', detail: steps })
  assert.deepEqual(onRecipe.detail, steps)
  assert.equal(reduce(onRecipe, { type: 'back' }).detail, null)
  const art = reduce(tabs(), { type: 'open', detail: { kind: 'article', id: 'a' } })
  assert.equal(art.detail?.kind, 'article')
  assert.equal(reduce(art, { type: 'tab', tab: 'recipes' }).detail, null)
  assert.equal(reduce(art, { type: 'tab', tab: 'recipes' }).tab, 'recipes')
  assert.equal(reduce(tabs(), { type: 'back' }).detail, null)
})

test('a visit starts with its own example products checked: a pure function of key and stamps', () => {
  for (const key of ['C22-L', 'W11-S', 'S33-L', 'Q12-S', 'N21-L']) {
    const seed = seedOwned(key, {}, PRODUCTS)
    assert.equal(seed.length, SEED_OWNED, key)
    // all from that type's picks: the recipe's first products, in step order
    const picks = buildRecipe(key, {}, PRODUCTS).steps.flatMap((st) => (st.pick ? [st.pick.id] : []))
    assert.deepEqual(seed, picks.slice(0, SEED_OWNED), key)
    assert.ok(picks.length > SEED_OWNED, `${key}: at least one type left unchecked`)
    assert.deepEqual(seedOwned(key, {}, PRODUCTS), seed, `${key}: deterministic`)
    const fresh = reduce(INITIAL, { type: 'scanned', key })
    assert.deepEqual(fresh.visit?.owned, seed)
    assert.equal(fresh.visit?.ownedTouched, false)
  }
  assert.notDeepEqual(seedOwned('C22-L', {}, PRODUCTS), seedOwned('W11-S', {}, PRODUCTS), 'each type its own')
  assert.deepEqual(seedOwned('C22-L', {}, null), [])
})

test("a stamp's page (round 16): opens on 내 컬, a stamp not chosen yet is chosen there once, a chosen one never changes", () => {
  const page = { kind: 'stamp', stamp: 'BAL' } as const
  const mine: AppState = { ...tabs(), tab: 'mycurl' }
  const open = reduce(mine, { type: 'open', detail: page })
  assert.deepEqual(open.detail, page)
  assert.equal(schemeFor(open), 'a', "내 컬's colours")
  assert.equal(reduce(open, { type: 'back' }).detail, null, '← 뒤로: back to 내 컬')
  // the first pick on its page sets it, and the untouched examples follow it, as on the label
  const picked = reduce(open, { type: 'stamp', kind: 'BAL', value: 'D' })
  assert.deepEqual(picked.visit?.stamps, { BAL: 'D' })
  assert.deepEqual(picked.visit?.owned, seedOwned('C22-L', { BAL: 'D' }, PRODUCTS))
  assert.deepEqual(picked.detail, page, 'the page stays, now filled in')
  // then nothing changes it there: another letter, a clear, another stamp's kind, a letter it does not have
  for (const a of [
    { type: 'stamp', kind: 'BAL', value: 'P' },
    { type: 'stamp', kind: 'BAL', value: null },
  ] as Action[])
    assert.equal(reduce(picked, a), picked, JSON.stringify(a))
  for (const a of [
    { type: 'stamp', kind: 'POR', value: 'H' },
    { type: 'stamp', kind: 'BAL', value: 'X' },
    { type: 'stamp', kind: 'BAL', value: null },
  ] as Action[])
    assert.equal(reduce(open, a), open, JSON.stringify(a))
  // not on another page of the tabs
  assert.equal(reduce(mine, { type: 'stamp', kind: 'BAL', value: 'P' }), mine)
  assert.equal(reduce({ ...mine, detail: { kind: 'stamp', stamp: 'POR' } }, { type: 'stamp', kind: 'BAL', value: 'P' }).visit?.stamps.BAL, undefined)
  // a touched list stays as it is
  const touched: AppState = { ...open, visit: { ...open.visit!, owned: ['x1'], ownedTouched: true } }
  assert.deepEqual(reduce(touched, { type: 'stamp', kind: 'BAL', value: 'E' }).visit?.owned, ['x1'])
})

test('a stamp re-seeds the examples until the visitor touches a checkbox', () => {
  const s0 = reduce(INITIAL, { type: 'scanned', key: 'C22-L' })
  const stamped = reduce(s0, { type: 'stamp', kind: 'BAL', value: 'M' })
  assert.deepEqual(stamped.visit?.owned, seedOwned('C22-L', { BAL: 'M' }, PRODUCTS))
  const onTabs: AppState = { ...stamped, screen: 'tabs' }
  const touched = reduce(onTabs, { type: 'own', id: 'x1', on: true })
  const back: AppState = { ...touched, screen: 'label' }
  const again = reduce(back, { type: 'stamp', kind: 'POR', value: 'H' })
  assert.deepEqual(again.visit?.owned, touched.visit?.owned, 'touched: the stamp leaves the list alone')
})

test('가지고 있어요: check and uncheck; the most recent of a type is last; only during a visit', () => {
  const s = { ...tabs(), visit: { ...tabs().visit!, owned: ['a', 'b'] } }
  const on = reduce(s, { type: 'own', id: 'c', on: true })
  assert.deepEqual(on.visit?.owned, ['a', 'b', 'c'])
  assert.equal(on.visit?.ownedTouched, true)
  // checking one again moves it to the end, unchecking removes it, the others stay checked
  assert.deepEqual(reduce(on, { type: 'own', id: 'a', on: true }).visit?.owned, ['b', 'c', 'a'])
  assert.deepEqual(reduce(on, { type: 'own', id: 'b', on: false }).visit?.owned, ['a', 'c'])
  assert.deepEqual(reduce(recipe(), { type: 'own', id: 'z', on: true }).visit?.owned, ['z'])
  for (const st of [label(), INITIAL, { ...INITIAL, screen: 'keypad' as const }]) assert.equal(reduce(st, { type: 'own', id: 'z', on: true }), st)
  // the next visitor starts from their own seed: home ends the visit, the timeout clears it, a new label re-seeds
  const ended = reduce(on, { type: 'home' })
  assert.equal(ended.visit, null)
  assert.equal(reduce(on, { type: 'timeout' }).visit, null)
  const next = reduce({ ...on, prompt: 'W11-S' }, { type: 'promptYes' })
  assert.deepEqual(next.visit?.owned, seedOwned('W11-S', {}, PRODUCTS))
})

test("a product opened from a recipe's 재료 row goes back to that recipe, then to the tab", () => {
  const recipeDetail = { kind: 'recipe', id: 'washday' } as const
  const onRecipe = { ...tabs('C22-L', recipeDetail), tab: 'recipes' as const }
  const onProduct = reduce(onRecipe, { type: 'open', detail: { kind: 'product', id: 'p1', from: recipeDetail } })
  assert.equal(onProduct.detail?.kind, 'product')
  const back = reduce(onProduct, { type: 'back' })
  assert.deepEqual(back.detail, recipeDetail)
  assert.equal(back.tab, 'recipes')
  assert.equal(reduce(back, { type: 'back' }).detail, null)
  // a product from the shelf (no parent) goes back to the tab
  const shelf = reduce({ ...tabs(), tab: 'mycurl' }, { type: 'open', detail: { kind: 'product', id: 'p1' } })
  assert.equal(reduce(shelf, { type: 'back' }).detail, null)
  // changing tab from the product drops the whole chain
  assert.equal(reduce(onProduct, { type: 'tab', tab: 'today' }).detail, null)
})

test("the steps opened from a recipe close back to that recipe; over the Recipe screen, [앱 둘러보기] goes on into the app (round 10)", () => {
  const recipeDetail = { kind: 'recipe', id: 'monsoon' } as const
  const onRecipe = tabs('C22-L', recipeDetail)
  const onSteps = reduce(onRecipe, { type: 'open', detail: { kind: 'steps', recipeId: 'monsoon', from: recipeDetail } })
  assert.equal(onSteps.detail?.kind, 'steps')
  const back = reduce(onSteps, { type: 'back' })
  assert.deepEqual(back.detail, recipeDetail)
  assert.equal(reduce(back, { type: 'back' }).detail, null)
  // the visitor's own steps from 오늘 (no parent) close to the tab
  const mine = reduce(tabs(), { type: 'open', detail: { kind: 'steps', recipeId: 'mine' } })
  assert.equal(reduce(mine, { type: 'back' }).detail, null)
  // over the Recipe screen: [나가기]'s back returns to the Recipe screen, [앱 둘러보기] (recipeDone) to 오늘
  const label = reduce(recipe(), { type: 'open', detail: { kind: 'steps', recipeId: 'mine' } })
  assert.equal(reduce(label, { type: 'back' }).screen, 'recipe')
  const done = reduce(label, { type: 'recipeDone' })
  assert.equal(done.screen, 'tabs')
  assert.equal(done.tab, 'today')
  assert.equal(done.detail, null)
})

test('home goes straight back to idle, the visit over (no goodbye screen, owner 12/06 round 13); so does the timeout', () => {
  const s = tabs('C22-L', { kind: 'recipe', id: 'x' })
  assert.deepEqual(reduce(s, { type: 'home' }), INITIAL)
  assert.deepEqual(reduce(s, { type: 'timeout' }), INITIAL)
  assert.equal(reduce(INITIAL, { type: 'timeout' }), INITIAL)
})

test('[처음으로] asks first: [아니요] keeps everything, [네] goes back to idle (owner, 12/05 round 4; 12/06 round 13)', () => {
  for (const s of [label(), reduce(label(), { type: 'labelDone' }), tabs('C22-L', { kind: 'recipe', id: 'x' })]) {
    const asked = reduce(s, { type: 'askHome' })
    assert.deepEqual(asked, { ...s, homeAsk: true })
    assert.equal(reduce(asked, { type: 'askHome' }), asked) // a second tap changes nothing
    assert.deepEqual(reduce(asked, { type: 'homeNo' }), s)
    assert.deepEqual(reduce(asked, { type: 'home' }), INITIAL)
  }
  // only during a visit, and [아니요] with nothing asked is a no-op
  for (const s of [INITIAL, { ...INITIAL, screen: 'keypad' as const }]) assert.equal(reduce(s, { type: 'askHome' }), s)
  const l = label()
  assert.equal(reduce(l, { type: 'homeNo' }), l)
})

test('the idle timeout ends a visit without asking, popup or not', () => {
  const asked = reduce(tabs('C22-L', null), { type: 'askHome' })
  assert.deepEqual(reduce(asked, { type: 'timeout' }), INITIAL)
})

test('the new-label popup wins over 처음으로: it replaces the question, and 처음으로 cannot ask over it', () => {
  const asked = reduce(label(), { type: 'askHome' })
  const scanned = reduce(asked, { type: 'scanned', key: 'S31-N' })
  assert.equal(scanned.prompt, 'S31-N')
  assert.equal(scanned.homeAsk, false)
  assert.equal(reduce(scanned, { type: 'askHome' }), scanned)
  // the visitor's own label at the camera leaves the question up
  assert.equal(reduce(asked, { type: 'scanned', key: 'C22-L' }), asked)
  // after [아니요] on the new label, 처음으로 asks again
  assert.equal(reduce(reduce(scanned, { type: 'promptNo' }), { type: 'askHome' }).homeAsk, true)
})

test('colour scheme: one per tab, kept by its details but the article; base for the article, the steps pager and every other screen', () => {
  const at = (tab: AppState['tab'], detail: AppState['detail'] = null): AppState => ({ ...tabs('C22-L', detail), tab })
  // 오늘 and 내 컬 swapped on 12/05 evening
  assert.deepEqual((['today', 'recipes', 'reading', 'mycurl'] as const).map((t) => schemeFor(at(t))), ['d', 'b', 'c', 'a'])
  assert.equal(schemeFor(at('recipes', { kind: 'recipe', id: 'x' })), 'b')
  // an article is read on a lemon page with burgundy text (12/05 round 3); the 읽을거리 tab itself stays c
  assert.equal(schemeFor(at('reading', { kind: 'article', id: 'x' })), 'base')
  assert.equal(schemeFor(at('recipes', { kind: 'product', id: 'x', from: { kind: 'recipe', id: 'y' } })), 'b')
  assert.equal(schemeFor(at('mycurl', { kind: 'product', id: 'x' })), 'a')
  assert.equal(schemeFor(at('today', { kind: 'recipe', id: 'x' })), 'd') // a mood opens its recipe inside 오늘
  assert.equal(schemeFor(at('recipes', { kind: 'steps', recipeId: 'mine' })), 'base')
  const others: AppState[] = [INITIAL, { ...INITIAL, screen: 'keypad' }, label(), recipe(), { ...recipe(), detail: { kind: 'steps', recipeId: 'mine' } }, { ...label(), screen: 'ending' }]
  for (const s of others) assert.equal(schemeFor(s), 'base', s.screen)
})

/** A seeded random source (mulberry32), so the deal can be tried many times reproducibly. */
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

test('stamp colours: three combos out of the five whose backgrounds all differ, every valid deal reachable (owner, 12/05 rounds 5–6)', () => {
  // every valid deal: ordered triples of distinct combos, no two on the same background (2 and 4 are both pink)
  const valid = new Set<string>()
  for (let a = 0; a < COMBO_COUNT; a++)
    for (let b = 0; b < COMBO_COUNT; b++)
      for (let c = 0; c < COMBO_COUNT; c++) if (new Set([COMBO_BG[a], COMBO_BG[b], COMBO_BG[c]]).size === 3) valid.add([a, b, c].join())
  assert.equal(valid.size, 42)
  assert.deepEqual([...COMBO_BG], [0, 1, 2, 3, 2])
  const seen = new Set<string>()
  const rand = seeded(7)
  for (let i = 0; i < 4000; i++) {
    const c = dealCombos(rand)
    const v = [c.BAL, c.POR, c.HP]
    for (const x of v) assert.ok(Number.isInteger(x) && x >= 0 && x < COMBO_COUNT, JSON.stringify(c))
    assert.equal(new Set(v.map((x) => COMBO_BG[x])).size, 3, `backgrounds repeat: ${JSON.stringify(c)}`)
    seen.add(v.join())
  }
  assert.deepEqual([...seen].sort(), [...valid].sort())
  // the edges of the random source stay in range
  for (const r of [() => 0, () => 0.9999999999]) assert.equal(new Set(Object.values(dealCombos(r)).map((x) => COMBO_BG[x])).size, 3)
})

test("letter colours (round 17): within a stamp every letter on its own background, BALANCE's four on all four, every deal reachable", () => {
  const kinds = { BAL: ['P', 'E', 'M', 'D'], POR: ['L', 'N', 'H'], HP: ['O', 'X'] } as const
  const seen = { BAL: new Set<string>(), POR: new Set<string>(), HP: new Set<string>() }
  const rand = seeded(11)
  for (let i = 0; i < 6000; i++) {
    const d = dealLetterCombos(rand)
    for (const [k, letters] of Object.entries(kinds) as [keyof typeof kinds, readonly string[]][]) {
      assert.deepEqual(Object.keys(d[k]), [...letters], k)
      const v = letters.map((l) => d[k][l])
      for (const x of v) assert.ok(Number.isInteger(x) && x >= 0 && x < COMBO_COUNT, JSON.stringify(d))
      assert.equal(new Set(v.map((x) => COMBO_BG[x])).size, letters.length, `${k}: backgrounds repeat: ${JSON.stringify(d[k])}`)
      seen[k].add(v.join())
    }
  }
  // BALANCE: 4! orders of the backgrounds x pink's two letters; POROSITY: 4·3·2 x (pink among them or not); HEALTH: 4·3, likewise
  assert.equal(seen.BAL.size, 48)
  assert.equal(seen.POR.size, 24 + 18)
  assert.equal(seen.HP.size, 12 + 6)
  for (const r of [() => 0, () => 0.9999999999]) {
    const d = dealLetterCombos(r)
    assert.equal(new Set(Object.values(d.BAL).map((x) => COMBO_BG[x])).size, 4)
  }
})

test("a stamp takes its letter's colour (round 17): picked, picked again, the same letter or another stamp's letter change nothing", () => {
  const s = label()
  const p = reduce(s, { type: 'stamp', kind: 'BAL', value: 'P' })
  assert.deepEqual(p.visit?.combos, { BAL: LC.BAL.P, POR: 1, HP: 2 })
  const m = reduce(p, { type: 'stamp', kind: 'BAL', value: 'M' })
  assert.deepEqual(m.visit?.stamps, { BAL: 'M' })
  assert.equal(m.visit?.combos.BAL, LC.BAL.M)
  assert.equal(m.visit?.letterCombos, s.visit?.letterCombos, 'the letters keep their colours for the visit')
  assert.equal(reduce(m, { type: 'stamp', kind: 'BAL', value: 'M' }), m, 'the same letter: nothing')
  assert.equal(reduce(m, { type: 'stamp', kind: 'BAL', value: 'L' }), m, "POROSITY's letter on BALANCE: nothing")
  assert.equal(reduce(m, { type: 'stamp', kind: 'HP', value: 'D' }), m)
  // two stamps may share a background now: here BALANCE's M and HEALTH's O are both pink
  const o = reduce(m, { type: 'stamp', kind: 'HP', value: 'O' })
  assert.equal(COMBO_BG[o.visit!.combos.HP], COMBO_BG[o.visit!.combos.BAL])
  // clearing (no longer offered on the label) keeps the last colour
  assert.equal(reduce(o, { type: 'stamp', kind: 'HP', value: null }).visit?.combos.HP, LC.HP.O)
  // the stamp page's first pick (round 16) takes the letter's colour too
  const page = reduce({ ...tabs(), tab: 'mycurl' }, { type: 'open', detail: { kind: 'stamp', stamp: 'POR' } })
  assert.equal(reduce(page, { type: 'stamp', kind: 'POR', value: 'H' }).visit?.combos.POR, LC.POR.H)
})

test('stamp colours: the defaults and the letter colours are dealt when a visit starts and never re-dealt; a pick changes only its stamp; a new visit deals again', () => {
  const rand = seeded(42)
  let s = reduce(INITIAL, { type: 'sample' }, rand)
  const dealt = s.visit!.combos
  const letters = s.visit!.letterCombos
  const picks: Action[] = [
    { type: 'stamp', kind: 'BAL', value: 'P' },
    { type: 'stamp', kind: 'BAL', value: 'M' }, // picked again
    { type: 'stamp', kind: 'POR', value: 'H' },
  ]
  for (const a of picks) s = reduce(s, a, rand)
  assert.deepEqual(s.visit!.combos, { BAL: letters.BAL.M, POR: letters.POR.H, HP: dealt.HP })
  assert.equal(s.visit!.letterCombos, letters)
  const after = s.visit!.combos
  const steps: Action[] = [
    { type: 'labelDone' },
    { type: 'recipeDone' },
    { type: 'tab', tab: 'mycurl' },
    { type: 'own', id: 'x', on: true },
    { type: 'open', detail: { kind: 'product', id: 'x' } },
    { type: 'back' },
    { type: 'tab', tab: 'today' },
    { type: 'scanned', key: 'C22-L' }, // the same label at the camera
    { type: 'askHome' },
    { type: 'homeNo' },
  ]
  for (const a of steps) {
    s = reduce(s, a, rand)
    assert.equal(s.visit!.combos, after, a.type) // the very same object: nothing re-deals
    assert.equal(s.visit!.letterCombos, letters, a.type)
  }
  // a new visit deals again, from the random source (a different deal here)
  const next = reduce(reduce(s, { type: 'scanned', key: 'W21-L' }, rand), { type: 'promptYes' }, rand)
  assert.notDeepEqual(next.visit!.combos, dealt)
  assert.notDeepEqual(next.visit!.letterCombos, letters)
  assert.equal(new Set(Object.values(next.visit!.combos).map((x) => COMBO_BG[x])).size, 3)
})

test('the 레시피 calendar: closed from the nav, today open from 오늘\'s [자세히 보기], kept across a recipe and back (round 6)', () => {
  // from the nav: the week, closed
  let s = reduce(tabs(), { type: 'tab', tab: 'recipes' })
  assert.deepEqual(s.cal, { day: null, month: false })
  // a date opens its panel, the same date closes it, another switches it
  s = reduce(s, { type: 'calDay', date: 11 })
  assert.deepEqual(s.cal, { day: 11, month: false })
  assert.deepEqual(reduce(s, { type: 'calDay', date: 11 }).cal, { day: null, month: false })
  s = reduce(s, { type: 'calDay', date: 9 })
  assert.deepEqual(s.cal, { day: 9, month: false })
  // a recipe from the panel and back: the same day still open
  s = reduce(s, { type: 'open', detail: { kind: 'recipe', id: 'refresh' } })
  assert.deepEqual(s.cal, { day: 9, month: false })
  assert.equal(reduce(s, { type: 'calDay', date: 13 }), s, 'no calendar taps under a detail')
  s = reduce(s, { type: 'back' })
  assert.deepEqual([s.tab, s.detail, s.cal], ['recipes', null, { day: 9, month: false }])
  // my recipe's steps and back too
  s = reduce(reduce(s, { type: 'open', detail: { kind: 'steps', recipeId: 'mine' } }), { type: 'back' })
  assert.deepEqual(s.cal, { day: 9, month: false })
  // the same tab again from the nav changes nothing; another tab and back closes it
  assert.equal(reduce(s, { type: 'tab', tab: 'recipes' }), s)
  s = reduce(reduce(s, { type: 'tab', tab: 'mycurl' }), { type: 'tab', tab: 'recipes' })
  assert.deepEqual(s.cal, { day: null, month: false })
  // 오늘's [자세히 보기]: the 레시피 tab with today open, the week
  const fromToday = reduce({ ...tabs(), cal: { day: 20, month: true } }, { type: 'tab', tab: 'recipes', day: 8 })
  assert.deepEqual([fromToday.tab, fromToday.cal], ['recipes', { day: 8, month: false }])
})

test('the 레시피 calendar\'s month: 이번 달 보기 opens it, 이번 주만 보기 closes it; a day outside the week closes with it', () => {
  let s = reduce(reduce(tabs(), { type: 'tab', tab: 'recipes' }), { type: 'calMonth', today: 8 })
  assert.deepEqual(s.cal, { day: null, month: true })
  s = reduce(s, { type: 'calDay', date: 20 })
  assert.deepEqual(s.cal, { day: 20, month: true })
  assert.deepEqual(reduce(s, { type: 'calMonth', today: 8 }).cal, { day: null, month: false }, 'the 20th is not in the week')
  s = reduce(s, { type: 'calDay', date: 12 })
  assert.deepEqual(reduce(s, { type: 'calMonth', today: 8 }).cal, { day: 12, month: false }, 'the 12th is')
  // THIS WEEK is today's (round 9): with today the 14th, the 15th stays open and the 12th closes
  s = reduce(s, { type: 'calDay', date: 15 })
  assert.deepEqual(reduce(s, { type: 'calMonth', today: 14 }).cal, { day: 15, month: false })
  assert.deepEqual(reduce(s, { type: 'calMonth', today: 8 }).cal, { day: null, month: false })
  assert.deepEqual(reduce(reduce(s, { type: 'calDay', date: 12 }), { type: 'calMonth', today: 14 }).cal, { day: null, month: false })
  // January: the 4th to the 10th (ords 35–41)
  assert.deepEqual(reduce(reduce(s, { type: 'calDay', date: 41 }), { type: 'calMonth', today: 36 }).cal, { day: 41, month: false })
  assert.deepEqual(reduce(reduce(s, { type: 'calDay', date: 42 }), { type: 'calMonth', today: 36 }).cal, { day: null, month: false })
  // only on the 레시피 tab
  const today = tabs()
  assert.equal(reduce(today, { type: 'calMonth', today: 8 }), today)
  assert.equal(reduce(today, { type: 'calDay', date: 8 }), today)
  const r = recipe()
  assert.equal(reduce(r, { type: 'calDay', date: 8 }), r)
  assert.equal(reduce(r, { type: 'calMonth', today: 8 }), r)
  // a new visit starts closed
  const next = reduce({ ...s, screen: 'tabs' }, { type: 'scanned', key: 'W21-L' })
  assert.deepEqual(reduce(next, { type: 'promptYes' }).cal, { day: null, month: false })
})

test('stamp colours: the three never share a background, the pink pair with a burgundy letter (4) included, stable for the visit', () => {
  const rand = seeded(5)
  let saw4 = false
  for (let i = 0; i < 300; i++) {
    const s = reduce(INITIAL, { type: 'sample' }, rand)
    const v = Object.values(s.visit!.combos)
    assert.equal(new Set(v.map((x) => COMBO_BG[x])).size, 3, JSON.stringify(v))
    if (v.includes(4)) saw4 = true
    // stable: stamping and moving on never re-deals
    let t = s
    for (const a of [{ type: 'stamp', kind: 'HP', value: 'D' }, { type: 'labelDone' }, { type: 'recipeDone' }, { type: 'tab', tab: 'recipes', day: 8 }, { type: 'calMonth', today: 8 }] as Action[]) {
      t = reduce(t, a, rand)
      assert.equal(t.visit!.combos, s.visit!.combos)
    }
  }
  assert.ok(saw4)
})
