import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CARD, cardHeight, exportFileName, gaugeDots, gaugeRows, gaugeWidth, lineTop, spreadX, wrapLines } from '../src/diagnosis/cardLayout.ts'
import { scoreDiagnosis } from '../src/diagnosis/score.ts'
import { card as copy } from '../src/content/copy.ts'
import { variants } from '../src/content/sample.ts'

const basic = scoreDiagnosis(variants.basic.answers)
const expert = scoreDiagnosis(variants.expert.answers)

test('the card is Pattern_261101 size: 322 wide, 419 of paper above the edge, more with the scalp note', () => {
  assert.equal(CARD.width, 322)
  assert.equal(cardHeight(basic), 419)
  assert.equal(cardHeight(expert), 503)
  assert.ok(CARD.banner.y + CARD.banner.h < cardHeight(expert))
})

test('text sits on the artwork baselines, in order down the card', () => {
  const order = [CARD.head.baseline, CARD.marks.y, CARD.desc.lastBaseline, CARD.code.baseline, CARD.gauges.baseline]
  assert.deepEqual([...order].sort((a, b) => a - b), order)
  assert.equal(CARD.padX, 24)
})

test('lineTop puts the baseline where asked for any line height', () => {
  // A face with ascent 1 and descent 0, set solid: the top is one em above the baseline.
  assert.equal(lineTop(100, 10, 10, [1, 0]), 90)
  // Extra leading splits evenly above and below.
  assert.equal(lineTop(100, 10, 20, [1, 0]), 85)
})

test("the drawing square is the artwork's crop: card at (106.43, 634.77) in 3× units", () => {
  const { cx, cy, side } = CARD.art
  // scripts/art/characters.ts crops each drawing to viewBox 139.43 711.27 900 900.
  assert.ok(Math.abs((106.43 / 3 + cx - side / 2) * 3 - 139.43) < 0.05)
  assert.ok(Math.abs((634.77 / 3 + cy - side / 2) * 3 - 711.27) < 0.05)
  assert.equal(side * 3, 900)
})

test('spreadX spaces items like justify-between: first flush left, last flush right, equal gaps', () => {
  const xs = spreadX([40, 10, 40, 10, 40])
  assert.equal(xs[0], CARD.padX)
  assert.equal(xs[4] + 40, CARD.width - CARD.padX)
  const gaps = xs.slice(1).map((x, i) => x - (xs[i] + [40, 10, 40, 10][i]))
  for (const g of gaps) assert.ok(Math.abs(g - gaps[0]) < 1e-9)
})

test('the head row is WAVY | FINE | DENSE vocabulary', () => {
  assert.deepEqual(copy.latinRow(basic), ['CURLY', 'MEDIUM', 'DENSE'])
  assert.deepEqual(copy.latinRow(scoreDiagnosis({ ...variants.basic.answers, pattern: 'W', thickness: 1, density: 3 })), ['WAVY', 'FINE', 'DENSE'])
})

test('gauge labels are BAL, POR, DMG; the full name and value stay for screen readers', () => {
  assert.deepEqual(gaugeRows(basic).map((r) => r.short), ['BAL', 'POR', 'DMG'])
  assert.deepEqual(gaugeRows(basic).map((r) => r.spoken), ['수분·단백질 밸런스 균형', '다공성 낮음', '손상 낮음'])
  assert.equal(gaugeWidth(20), 20 + CARD.gauges.labelGap + 3 * CARD.gauges.dot + 2 * CARD.gauges.dotGap)
})

test('balance dots: left 수분 부족, middle 균형, right 단백질 부족, both outer for 둘 다 부족', () => {
  assert.deepEqual(gaugeDots(basic).balance, [false, true, false])
  assert.deepEqual(gaugeDots(scoreDiagnosis(variants.growing.answers)).balance, [true, false, false])
  assert.deepEqual(gaugeDots(scoreDiagnosis(variants.perm.answers)).balance, [false, false, true])
  assert.deepEqual(gaugeDots(expert).balance, [true, false, true])
})

test('porosity and damage fill 1–3 dots from the left', () => {
  assert.deepEqual(gaugeDots(basic).porosity, [true, false, false])
  assert.deepEqual(gaugeDots(scoreDiagnosis(variants.growing.answers)).damage, [true, true, false])
  assert.deepEqual(gaugeDots(expert).damage, [true, true, true])
})

test('export file names keep the code and turn ? into X', () => {
  assert.equal(exportFileName('C23'), 'curlown-card-C23.png')
  assert.equal(exportFileName('?23'), 'curlown-card-X23.png')
})

test('wrapLines breaks at spaces and keeps at most the given number of lines', () => {
  const measure = (s: string) => s.length * 10
  assert.deepEqual(wrapLines('aa bb cc dd', 50, 2, measure), ['aa bb', 'cc dd'])
  assert.deepEqual(wrapLines('aa bb cc dd ee ff', 50, 2, measure), ['aa bb', 'cc dd ee ff'])
  assert.deepEqual(wrapLines('short', 50, 2, measure), ['short'])
})
