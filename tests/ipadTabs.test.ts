import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CARE, CARES, careBook, careDays, careMonth, careWeek, dayOf, dayOpens, mondayOf, ordOf, RANGE_FROM, RANGE_TO, ingredientRows, sampleToday, stampCircles, STICKER_LOOKS, findPick, myShelf, TYPE_SHELF, typeCode } from '../src/ipad/screens/tabs/logic.ts'
import { RECIPES } from '../src/content/recipes.ts'
import { GENERIC_TEXTURE_PATTERN, PRODUCTS, rankPicks, shelf, tagChips, textureKo, texturePattern } from '../src/ipad/content/products.ts'

test('stamp circles: chosen letters carry the sticker name, others are empty', () => {
  const c = stampCircles({ BAL: 'M', POR: 'H' })
  assert.deepEqual(c[0], { kind: 'BAL', title: 'BALANCE', letter: 'M', name: '수분 부족' })
  assert.deepEqual(c[1], { kind: 'POR', title: 'POROSITY', letter: 'H', name: '고다공성' })
  assert.deepEqual(c[2], { kind: 'HP', title: 'HEALTH', letter: null, name: null })
})

test('stamp circles: HEALTH has no Korean, so the English name shows', () => {
  assert.equal(stampCircles({ HP: 'O' })[2].name, 'PROCESSED')
  assert.equal(stampCircles({ HP: 'X' })[2].name, 'NATURAL')
})

test('no stamps leaves three empty circles', () => {
  assert.deepEqual(stampCircles({}).map((x) => x.letter), [null, null, null])
})

test('the sample week is Mon 7 to Sun 13 with the three cares, as in the designer file for the 8th', () => {
  const w = careWeek(8)
  assert.deepEqual(w.map((d) => d.day), ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'])
  assert.deepEqual(w.map((d) => d.ko), ['월', '화', '수', '목', '금', '토', '일'])
  assert.deepEqual(w.map((d) => d.date), [7, 8, 9, 10, 11, 12, 13])
  assert.deepEqual(w.map((d) => d.care), [null, 'wash', null, null, 'refresh', null, 'deep'])
  assert.deepEqual(w.filter((d) => d.today).map((d) => d.date), [8])
})

test('today is always the wash day; refresh is 3 days on, deep 5; past Sunday wraps to the same weekday', () => {
  for (let today = 7; today <= 13; today++) {
    const w = careWeek(today)
    const on = (c: string) => w.filter((d) => d.care === c).map((d) => d.date)
    assert.deepEqual(on('wash'), [today])
    assert.equal(on('refresh').length, 1)
    assert.equal(on('deep').length, 1)
    assert.equal((on('refresh')[0] - today + 7) % 7, 3)
    assert.equal((on('deep')[0] - today + 7) % 7, 5)
  }
  assert.deepEqual(careWeek(7).filter((d) => d.care).map((d) => d.date), [7, 10, 12])
  assert.deepEqual(careWeek(13).filter((d) => d.care).map((d) => [d.date, d.care]), [[9, 'refresh'], [11, 'deep'], [13, 'wash']])
})

test('케어 수첩: December 2026 from Tuesday the 1st, stickers before today, the 오늘 week after', () => {
  const b = careBook(8)
  assert.equal(b.days.length, 31)
  assert.equal(b.rows, 5)
  assert.deepEqual([b.days[0].col, b.days[0].row], [1, 0], '1 Dec 2026 is a Tuesday')
  assert.deepEqual([b.days[6].col, b.days[6].row], [0, 1], 'the 7th opens the second row, a Monday')
  assert.deepEqual([b.days[30].col, b.days[30].row], [3, 4])
  const marks = (kind: string) => b.days.filter((d) => d.mark?.kind === kind).map((d) => d.date)
  assert.deepEqual(marks('sticker'), [1, 2, 4, 5, 6])
  assert.equal(b.stickers, 5)
  assert.deepEqual(marks('today'), [8])
  assert.equal(b.days[7].mark?.care, 'wash', "today is the 오늘 week's wash day")
  // from the 7th on, every care day is the 오늘 week's, week after week
  const week = careWeek(8)
  for (const d of b.days.filter((x) => x.date >= 7)) assert.equal(d.mark?.care ?? null, week[(d.date - 7) % 7].care, `${d.date}`)
  assert.deepEqual(marks('planned'), [11, 13, 15, 18, 20, 22, 25, 27, 29])
  // the stickers are circles in their care's colour, plain or a pattern of that colour (round 6), each tilted a few
  // degrees, no two neighbours leaning the same way
  const st = b.days.flatMap((d) => (d.mark?.kind === 'sticker' ? [d.mark] : []))
  assert.deepEqual(st.map((m) => [m.care, m.pattern]), [['wash', null], ['refresh', null], ['wash', null], ['refresh', 3], ['deep', 7]])
  for (const m of st) assert.ok(Math.abs(m.tilt) >= 3 && Math.abs(m.tilt) <= 8)
  for (let i = 1; i < st.length; i++) assert.notEqual(Math.sign(st[i].tilt), Math.sign(st[i - 1].tilt))
  // later in the show week, the week's own past care days carry stickers too
  assert.equal(careBook(13).stickers, 7)
  assert.equal(careBook(7).stickers, 5)
})

test('careMonth is the one calendar: the 오늘 week, the 레시피 month and the 케어 수첩 agree on every December day (round 6)', () => {
  for (let today = 7; today <= 13; today++) {
    const month = careMonth(today)
    assert.equal(month.length, 31)
    assert.deepEqual(month.map((d) => d.date), Array.from({ length: 31 }, (_, i) => i + 1))
    // Monday-first: 1 Dec 2026 is a Tuesday; the weekday names follow the columns
    for (const d of month) {
      assert.equal(d.col, new Date(2026, 11, d.date).getDay() === 0 ? 6 : new Date(2026, 11, d.date).getDay() - 1, `${d.date}`)
      assert.equal(d.day, ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'][d.col])
      assert.equal(d.today, d.date === today)
      // a care day is done before today, today's on today, planned after; a day with no care has no state
      assert.equal(d.state, d.care ? (d.date < today ? 'done' : d.date === today ? 'today' : 'planned') : null, `${today}: ${d.date}`)
    }
    // the 오늘 week (today's, here the show week) is the month's 7th to 13th, the same values
    // (its row is the 레시피 calendar's, counted from November)
    assert.deepEqual(careWeek(today).map(({ year, month: m, ord, row, ...d }) => [year, m, ord, d]), month.slice(6, 13).map(({ row, ...d }) => [2026, 12, d.date, d]))
    // the book: a sticker exactly on the done days, today's mark on today, a planned circle on the planned days
    const book = careBook(today)
    for (const d of month) {
      const b = book.days[d.date - 1]
      assert.equal(b.date, d.date)
      assert.deepEqual([b.col, b.row], [d.col, d.row])
      assert.equal(b.mark?.care ?? null, d.care, `${today}: ${d.date}`)
      assert.equal(b.mark?.kind ?? null, d.state === 'done' ? 'sticker' : d.state, `${today}: ${d.date}`)
    }
    assert.equal(book.stickers, month.filter((d) => d.state === 'done').length)
    // a weekly routine from the 7th on: every care falls on the same weekday each week
    for (const d of month.filter((x) => x.date >= 14)) assert.equal(d.care, month[d.date - 8].care, `${today}: ${d.date}`)
  }
})

test('케어 수첩 stickers: circles only, in their care colour — plain, or a pattern of that colour (round 6)', () => {
  assert.deepEqual(STICKER_LOOKS, { wash: [null], refresh: [null, 3, 4], deep: [7, null] })
  assert.deepEqual(
    CARES.map((c) => CARE[c].color),
    ['pink', 'periwinkle', 'lavender'],
  )
  for (let today = 7; today <= 13; today++)
    for (const d of careBook(today).days)
      if (d.mark?.kind === 'sticker') assert.ok(STICKER_LOOKS[d.mark.care].includes(d.mark.pattern), `${today}: ${d.date}`)
})

test('the 레시피 calendar: a wash day opens my recipe (as the old MY RECIPE card), refresh and deep their recipes', () => {
  assert.deepEqual(dayOpens('wash'), { kind: 'steps', recipeId: 'mine' })
  assert.deepEqual(dayOpens('refresh'), { kind: 'recipe', id: 'refresh' })
  assert.deepEqual(dayOpens('deep'), { kind: 'recipe', id: 'deep' })
  assert.equal(dayOpens(null), null)
  const byId = (id: string) => RECIPES.find((r) => r.id === id)
  assert.deepEqual([byId('refresh')?.title, byId('refresh')?.minutes], ['세컨데이 리프레시', 10])
  assert.deepEqual([byId('deep')?.title, byId('deep')?.minutes], ['주 1회 딥 컨디셔닝', 30])
})

test("today's date: the device's date from 7 Dec 2026 to 31 Jan 2027 (as an ord), else the 8th (round 9)", () => {
  assert.equal(sampleToday(new Date(2026, 11, 7, 10)), 7)
  assert.equal(sampleToday(new Date(2026, 11, 8, 18)), 8)
  assert.equal(sampleToday(new Date(2026, 11, 13, 23)), 13)
  assert.equal(sampleToday(new Date(2026, 11, 14, 0, 0)), 14)
  assert.equal(sampleToday(new Date(2026, 11, 31, 23, 59)), 31)
  assert.equal(sampleToday(new Date(2027, 0, 1)), 32)
  assert.equal(sampleToday(new Date(2027, 0, 31, 23)), 62)
  assert.equal(sampleToday(new Date(2026, 11, 6, 23, 59)), 8)
  assert.equal(sampleToday(new Date(2026, 11, 5)), 8)
  assert.equal(sampleToday(new Date(2026, 10, 30)), 8)
  assert.equal(sampleToday(new Date(2027, 1, 1)), 8)
  assert.equal(sampleToday(new Date(2025, 11, 8)), 8)
  assert.equal(sampleToday(new Date(2027, 11, 8)), 8)
})

test('today through the exhibition (12/9–12/14) and after: THIS WEEK, the hero, the 케어 수첩 and the 레시피 calendar agree (round 9)', () => {
  // [device date, today, THIS WEEK's dates, the 케어 수첩's month]
  const cases: [Date, number, string, number][] = [
    [new Date(2026, 11, 6, 12), 8, '12/7–12/13', 12], // the day before the review: the 오늘 file's 8th
    [new Date(2026, 11, 8, 18), 8, '12/7–12/13', 12], // the final review
    [new Date(2026, 11, 9, 10), 9, '12/7–12/13', 12], // the first exhibition day
    [new Date(2026, 11, 13, 10), 13, '12/7–12/13', 12],
    [new Date(2026, 11, 14, 10), 14, '12/14–12/20', 12], // the last exhibition day: the next week
    [new Date(2026, 11, 15, 10), 15, '12/14–12/20', 12],
    [new Date(2026, 11, 31, 10), 31, '12/28–1/3', 12],
    [new Date(2027, 0, 5, 10), 36, '1/4–1/10', 1],
    [new Date(2027, 1, 1, 10), 8, '12/7–12/13', 12], // after the calendar: the 8th
    [new Date(2026, 10, 30, 10), 8, '12/7–12/13', 12], // before the show week: the 8th
  ]
  for (const [now, ord, week, bookMonth] of cases) {
    const at = now.toDateString()
    const today = sampleToday(now)
    assert.equal(today, ord, at)
    // THIS WEEK: Monday to Sunday, today in it
    const w = careWeek(today)
    assert.equal(`${w[0].month}/${w[0].date}–${w[6].month}/${w[6].date}`, week, at)
    assert.deepEqual(w.map((d) => d.day), ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], at)
    assert.equal(w[0].ord, mondayOf(today), at)
    assert.deepEqual(w.filter((d) => d.today).map((d) => d.ord), [today], at)
    // the hero: today's date and weekday, and today is the wash day (logic.ts, careMonth: the rhythm follows today)
    const t = dayOf(today)
    if (ordOf({ year: now.getFullYear(), month: now.getMonth() + 1, date: now.getDate() }) === today) {
      assert.deepEqual([t.year, t.month, t.date], [now.getFullYear(), now.getMonth() + 1, now.getDate()], at)
      assert.equal(t.ko, '일월화수목금토'[now.getDay()], at)
    }
    assert.deepEqual([t.care, t.state, t.today], ['wash', 'today', true], at)
    // the week has each care once: wash today, refresh 3 days on, deep 5 (wrapping within the week)
    assert.deepEqual(w.filter((d) => d.care).map((d) => d.care).sort(), ['deep', 'refresh', 'wash'], at)
    for (const c of ['refresh', 'deep'] as const) assert.equal(((w.find((d) => d.care === c)!.ord - today) % 7 + 7) % 7, CARE[c].after, `${at} ${c}`)
    // the 케어 수첩: the month with today in it, and it agrees with the 레시피 calendar day for day
    const book = careBook(today)
    assert.equal(book.month, bookMonth, at)
    const all = careDays(RANGE_FROM, RANGE_TO, today)
    const month = all.filter((d) => d.month === book.month && d.year === book.year)
    assert.equal(book.days.length, month.length, at)
    for (const [i, d] of month.entries()) {
      const b = book.days[i]
      assert.deepEqual([b.date, b.col, b.today], [d.date, d.col, d.today], `${at} ${d.date}`)
      assert.equal(b.mark?.care ?? null, d.care, `${at} ${d.date}`)
      assert.equal(b.mark?.kind ?? null, d.state === 'done' ? 'sticker' : d.state, `${at} ${d.date}`)
    }
    assert.equal(book.stickers, month.filter((d) => d.state === 'done').length, at)
    // and the week is the 레시피 calendar's days, the same values
    for (const d of w) assert.deepEqual(d, all.find((x) => x.ord === d.ord), `${at} ${d.ord}`)
    // done before today, planned after, every day of the range
    for (const d of all) assert.equal(d.state, d.care ? (d.ord < today ? 'done' : d.ord === today ? 'today' : 'planned') : null, `${at} ${d.month}/${d.date}`)
    // 1–6 December stays the sample history
    assert.deepEqual(all.filter((d) => d.month === 12 && d.date < 7 && d.care).map((d) => [d.date, d.care]), [[1, 'wash'], [2, 'refresh'], [4, 'wash'], [5, 'refresh'], [6, 'deep']], at)
  }
  // January's 케어 수첩: 2027's, from Friday the 1st, its own stickers
  const jan = careBook(36)
  assert.deepEqual([jan.year, jan.month, jan.days.length, jan.rows], [2027, 1, 31, 5])
  assert.deepEqual([jan.days[0].col, jan.days[0].row], [4, 0], '1 Jan 2027 is a Friday')
  assert.deepEqual(jan.days.filter((d) => d.today).map((d) => d.date), [5])
  assert.equal(jan.stickers, 2, 'the 1st (refresh) and the 3rd (deep) are done')
})

test('each care opens its recipe: the wash day the visitor\'s own steps', () => {
  assert.deepEqual(CARES.map((c) => [CARE[c].label, CARE[c].color, CARE[c].after]), [['워시데이', 'pink', 0], ['리프레시', 'periwinkle', 3], ['딥 컨디셔닝', 'lavender', 5]])
  assert.deepEqual(CARE.wash.opens, { kind: 'steps', recipeId: 'mine' })
  for (const c of ['refresh', 'deep'] as const) {
    const o = CARE[c].opens
    assert.ok(o.kind === 'recipe' && RECIPES.some((r) => r.id === o.id), c)
  }
})

test('tag chips are Korean and skip unknown values', () => {
  assert.deepEqual(tagChips({ heaviness: 'light', hold: 'n/a', build_up_risk: 'unknown', sulfate_free: 'yes' }), ['가벼운 제형', '설페이트 프리'])
  assert.deepEqual(tagChips({}), [])
})

test('texture words are Korean, unknown is empty', () => {
  assert.equal(textureKo('spray/mist'), '스프레이')
  assert.equal(textureKo('unknown'), '')
})

test('texture cards: every texture has a light pattern; unknown gets the generic one', () => {
  const LIGHT = [1, 3, 4, 7] // p2 p4 p5 p8: no large burgundy area on a card
  for (const p of Object.values(PRODUCTS!.products)) assert.ok(LIGHT.includes(texturePattern(p.texture)), p.texture)
  assert.equal(texturePattern('unknown'), GENERIC_TEXTURE_PATTERN)
  assert.equal(texturePattern('something new'), GENERIC_TEXTURE_PATTERN)
  assert.notEqual(texturePattern('oil'), GENERIC_TEXTURE_PATTERN)
  assert.notEqual(texturePattern('cream'), texturePattern('oil'))
})

test('every tag and texture in the bundled data maps or is deliberately skipped', () => {
  for (const p of Object.values(PRODUCTS!.products)) {
    for (const chip of tagChips(p.tags)) assert.doesNotMatch(chip, /[a-z_]/)
    assert.ok(textureKo(p.texture) !== '' || p.texture === 'unknown', p.texture)
  }
})

test('typeCode is the product data key, with Q and N kept', () => {
  assert.equal(typeCode('Q12-S'), 'Q12')
  assert.equal(typeCode('N12-S'), 'N12')
  assert.equal(typeCode('C22-L'), 'C22')
})

test('Q and N visitors have a shelf and findPick hits on it', () => {
  for (const key of ['Q12-S', 'N12-S', 'C22-L']) {
    const groups = shelf(PRODUCTS!, typeCode(key), {}).filter((g) => g.picks.length)
    assert.ok(groups.length > 0, key)
    const want = groups[0].picks[0]
    assert.deepEqual(findPick(PRODUCTS, key, {}, want.id), want, key)
  }
})

test('재료 rows: the recommendation for each type, from the shelf ranking, stylers of the right texture', () => {
  const washday = RECIPES.find((r) => r.id === 'washday')!
  const stamps = { BAL: 'M', POR: 'H' } as const
  const rows = ingredientRows(washday, { key: 'C22-L', stamps, owned: [] }, PRODUCTS)
  assert.deepEqual(rows.map((r) => [r.type, r.amount]), washday.ingredients.map((g) => [g.type, g.amount]), 'every row, in order')
  const shown = rows.flatMap((r) => (r.pick ? [r.pick] : []))
  assert.ok(shown.length >= 3, `${shown.length} products`)
  assert.equal(new Set(shown.map((p) => p.id)).size, shown.length, 'no recommendation twice')
  for (const { type, pick, owned } of rows) {
    assert.equal(owned, false)
    if (!pick) continue
    const { cat, textures } = TYPE_SHELF[type]
    assert.equal(PRODUCTS!.products[pick.id].cat, cat, type)
    if (textures) assert.ok(textures.includes(pick.texture), `${type}: ${pick.texture}`)
    // it opens: ProductDetail finds it with the same reason
    assert.deepEqual(findPick(PRODUCTS, 'C22-L', stamps, pick.id), pick, type)
  }
  // a type with no texture rule recommends the 내 레시피 step's product: the ranking's first
  assert.deepEqual(rows.find((r) => r.type === 'cleanser')!.pick, rankPicks(PRODUCTS!, 'C22', 'wash', stamps)[0])
})

test('재료 rows: an owned product of the type wins (the most recent), the rest stay recommendations', () => {
  const washday = RECIPES.find((r) => r.id === 'washday')!
  const wash = rankPicks(PRODUCTS!, 'C22', 'wash', {}, Infinity)
  const rec = ingredientRows(washday, { key: 'C22-L', stamps: {}, owned: [] }, PRODUCTS)
  // the second-ranked cleanser, then the third: the third is the most recent
  const rows = ingredientRows(washday, { key: 'C22-L', stamps: {}, owned: [wash[1].id, wash[2].id] }, PRODUCTS)
  const cleanser = rows.find((r) => r.type === 'cleanser')!
  assert.equal(cleanser.owned, true)
  assert.equal(cleanser.pick?.id, wash[2].id)
  for (const r of rows.filter((x) => x.type !== 'cleanser')) assert.deepEqual(r, rec.find((x) => x.type === r.type), r.type)
  // an owned product that fits no row (a cream styler; the row asks for a gel) changes nothing here
  const cream = rankPicks(PRODUCTS!, 'C22', 'style', {}, Infinity).find((p) => p.texture === 'cream')!
  assert.deepEqual(ingredientRows(washday, { key: 'C22-L', stamps: {}, owned: [cream.id] }, PRODUCTS), rec)
  // no data: just the type and amount
  assert.ok(ingredientRows(washday, { key: 'C22-L', stamps: {}, owned: [] }, null).every((r) => r.pick === null && !r.owned))
})

test('내 재료함: the top picks, then the checked products that are not among them', () => {
  const plain = shelf(PRODUCTS!, 'C22', {})
  assert.deepEqual(myShelf(PRODUCTS!, 'C22-L', {}, []), plain)
  const wash = rankPicks(PRODUCTS!, 'C22', 'wash', {}, Infinity)
  assert.ok(wash.length > 3)
  const s = myShelf(PRODUCTS!, 'C22-L', {}, [wash[0].id, wash[3].id, 'nope'])
  assert.deepEqual(s[0].picks.map((p) => p.id), [...plain[0].picks.map((p) => p.id), wash[3].id])
  assert.deepEqual(s.slice(1), plain.slice(1))
})

test('every recipe shows a product in most rows for every type', () => {
  for (const r of RECIPES)
    for (const key of ['C22-L', 'W11-S', 'S33-L', 'Q12-S', 'N21-L']) {
      const rows = ingredientRows(r, { key, stamps: {}, owned: [] }, PRODUCTS)
      assert.ok(rows.filter((x) => x.pick).length > 0, `${r.id} ${key}`)
    }
})


test('findPick returns the shelf pick with its reason, or null', () => {
  const g = shelf(PRODUCTS!, 'C22', { BAL: 'M' }).find((x) => x.picks.length)!
  const want = g.picks[0]
  assert.deepEqual(findPick(PRODUCTS, 'C22-L', { BAL: 'M' }, want.id), want)
  assert.equal(findPick(PRODUCTS, 'C22-L', {}, 'nope'), null)
  assert.equal(findPick(null, 'C22-L', {}, want.id), null)
})

test('careDays: November 2026 to January 2027, Monday-first rows from the week of 1 November (owner, 12/06 round 9)', () => {
  const days = careDays(RANGE_FROM, RANGE_TO, 8)
  assert.equal(days.length, 30 + 31 + 31)
  const at = (m: number, d: number) => days.find((x) => x.month === m && x.date === d)!
  // 1 November 2026 is a Sunday, so it ends the first row; the show week is the 7th row; 31 January 2027 ends the 14th
  assert.deepEqual([at(11, 1).row, at(11, 1).col, at(11, 1).ord], [0, 6, -29])
  assert.deepEqual([at(12, 7).row, at(12, 7).col, at(12, 7).ord], [6, 0, 7])
  assert.deepEqual([at(1, 1).row, at(1, 1).col, at(1, 1).ord, at(1, 1).year], [9, 4, 32, 2027])
  assert.deepEqual([at(1, 31).row, at(1, 31).col], [13, 6])
  assert.equal(ordOf({ year: 2026, month: 12, date: 13 }), 13)
  // every row is a week: the same row means the same Monday-to-Sunday week
  for (const d of days) assert.equal(d.row * 7 + d.col, d.ord + 29 + 6)
})

test('careDays: December is careMonth day for day, so the 레시피 calendar agrees with the 케어 수첩', () => {
  for (const today of [7, 8, 10, 13]) {
    const dec = careDays(RANGE_FROM, RANGE_TO, today).filter((d) => d.month === 12)
    const month = careMonth(today)
    assert.equal(dec.length, 31)
    for (const d of dec) {
      const m = month[d.date - 1]
      assert.deepEqual([d.ord, d.care, d.state, d.today, d.col, d.day, d.ko], [m.date, m.care, m.state, m.today, m.col, m.day, m.ko], `today ${today}, day ${d.date}`)
    }
  }
})

test('careDays: November and January keep the weekly rhythm; November is done, January planned', () => {
  for (const today of [7, 8, 13]) {
    const days = careDays(RANGE_FROM, RANGE_TO, today)
    const show = careMonth(today).slice(6, 13)
    const weekdayOf = (c: string) => show.find((d) => d.care === c)!.col
    for (const d of days.filter((x) => x.month !== 12)) {
      assert.equal(d.care === null ? null : d.col, d.care === null ? null : weekdayOf(d.care), `${d.month}/${d.date}`)
      assert.equal(d.state, d.care ? (d.month === 11 ? 'done' : 'planned') : null)
      assert.equal(d.today, false)
    }
    // a full week outside December has each care once
    for (const r of [1, 2, 3, 10, 11, 12]) {
      const cares = days.filter((d) => d.row === r && d.care).map((d) => d.care).sort()
      assert.deepEqual(cares, ['deep', 'refresh', 'wash'], `row ${r}`)
    }
  }
})
