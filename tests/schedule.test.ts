import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  addDays,
  careOn,
  daysUntilRecheck,
  emptySchedule,
  fillRecommended,
  formatDay,
  milestoneProgress,
  monthGrid,
  moveOnce,
  nextCare,
  recheckProgress,
  recommendedPlan,
  recommendText,
  recordCare,
  reminderFor,
  toggleDone,
  weekdayOf,
  weekOf,
  type Schedule,
} from '../src/care/schedule.ts'
import { scoreDiagnosis } from '../src/diagnosis/score.ts'
import { variants } from '../src/content/sample.ts'

const basic = scoreDiagnosis(variants.basic.answers)
const growing = scoreDiagnosis(variants.growing.answers)
const expert = scoreDiagnosis(variants.expert.answers)

// 2026-10-25 is a Sunday.
const SUN = '2026-10-25'

test('weeks start on Monday', () => {
  assert.equal(weekdayOf('2026-10-19'), 0)
  assert.equal(weekdayOf(SUN), 6)
  assert.deepEqual(weekOf(SUN), [
    '2026-10-19',
    '2026-10-20',
    '2026-10-21',
    '2026-10-22',
    '2026-10-23',
    '2026-10-24',
    '2026-10-25',
  ])
})

test('addDays crosses month ends', () => {
  assert.equal(addDays('2026-10-31', 1), '2026-11-01')
  assert.equal(addDays('2026-11-01', -1), '2026-10-31')
})

test('the month grid pads to Monday-first weeks', () => {
  const grid = monthGrid('2026-10-25')
  assert.deepEqual(grid[0], [null, null, null, '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04'])
  assert.equal(grid.flat().filter(Boolean).length, 31)
  assert.ok(grid.every((row) => row.length === 7))
})

test('dates read in Korean', () => {
  assert.equal(formatDay('2026-10-27'), '10월 27일 화요일')
})

test('the recommended plan for C23 is wash ×2, refresh ×2, intensive ×1', () => {
  assert.deepEqual(recommendedPlan(basic).counts, { wash: 2, refresh: 2, intensive: 1 })
  assert.equal(recommendText(basic), 'C23에게 추천: 워시데이 주 2회 · 리프레시 주 2회 · 집중 케어 주 1회')
})

test('high damage adds a second intensive day', () => {
  assert.equal(recommendedPlan(expert).counts.intensive, 2)
})

test('filling the recommendation sets three routines with linked recipes and reminders', () => {
  const s = fillRecommended(emptySchedule(), basic)
  assert.deepEqual(s.routines.wash?.days, [2, 5])
  assert.deepEqual(s.routines.refresh?.days, [3, 6])
  assert.deepEqual(s.routines.intensive?.days, [5])
  assert.equal(s.routines.wash?.recipeId, 'washday')
  assert.equal(s.routines.refresh?.recipeId, 'refresh')
  assert.equal(s.routines.intensive?.recipeId, 'deep')
  assert.equal(s.routines.wash?.reminder, true)
  assert.equal(fillRecommended(emptySchedule(), growing).routines.intensive?.recipeId, 'transition')
})

const planned: Schedule = fillRecommended(emptySchedule(), basic)

test('careOn lists the routines due that weekday', () => {
  assert.deepEqual(
    careOn(planned, '2026-10-24').map((c) => c.type),
    ['wash', 'intensive'],
  )
  assert.deepEqual(careOn(planned, '2026-10-20'), [])
})

test('moving once takes a care off its day and onto another, for that date only', () => {
  const moved = moveOnce(planned, 'wash', '2026-10-21', '2026-10-22')
  assert.deepEqual(careOn(moved, '2026-10-21'), [])
  const thu = careOn(moved, '2026-10-22')
  assert.deepEqual(
    thu.map((c) => [c.type, c.moved]),
    [
      ['refresh', false],
      ['wash', true],
    ],
  )
  assert.deepEqual(
    careOn(moved, '2026-10-28').map((c) => c.type),
    ['wash'],
  )
})

test('moving a care back to its own day clears the move', () => {
  const moved = moveOnce(moveOnce(planned, 'wash', '2026-10-21', '2026-10-22'), 'wash', '2026-10-21', '2026-10-21')
  assert.deepEqual(moved.moves, [])
})

test('done toggles per date and type', () => {
  const s = toggleDone(planned, '2026-10-24', 'wash')
  assert.deepEqual(
    careOn(s, '2026-10-24').map((c) => [c.type, c.done]),
    [
      ['wash', true],
      ['intensive', false],
    ],
  )
  assert.equal(careOn(toggleDone(s, '2026-10-24', 'wash'), '2026-10-24')[0].done, false)
})

test('recording unscheduled care adds a done entry for that day', () => {
  const s = recordCare(planned, SUN, 'intensive')
  const sunday = careOn(s, SUN)
  assert.ok(sunday.some((c) => c.type === 'intensive' && c.done && c.recorded))
  assert.ok(sunday.some((c) => c.type === 'refresh' && !c.done))
})

test('reminder names today’s first undone care and its recipe', () => {
  const r = reminderFor(planned, '2026-10-21')
  assert.equal(r?.text, '오늘은 워시데이예요. 기본 워시데이 레시피 열어볼까요?')
  assert.equal(r?.recipeId, 'washday')
  assert.equal(reminderFor(toggleDone(planned, '2026-10-21', 'wash'), '2026-10-21'), null)
  assert.equal(reminderFor(planned, '2026-10-20'), null)
})

test('reminders respect the routine’s toggle', () => {
  const quiet: Schedule = { ...planned, routines: { ...planned.routines, wash: { ...planned.routines.wash!, reminder: false } } }
  assert.equal(reminderFor(quiet, '2026-10-21'), null)
})

test('re-diagnosis comes every 6 weeks', () => {
  assert.equal(daysUntilRecheck('2026-10-24', SUN), 41)
  assert.equal(daysUntilRecheck('2026-08-01', SUN), 0)
  assert.equal(recheckProgress('2026-10-24', SUN), 1 / 42)
})

test('the growing-out milestone sits past 경계선 정리 at 6개월 이상', () => {
  const p = milestoneProgress(growing)
  assert.ok(p !== null && p > 0.5 && p < 0.75)
  assert.equal(milestoneProgress(basic), null)
})

test('nextCare finds the first undone care from today on, and skips what is already done', () => {
  // 2026-11-09 is a Monday; washday on Thursdays.
  const s = { ...emptySchedule(), routines: { wash: { type: 'wash' as const, days: [3], recipeId: 'washday', time: '21:00', reminder: false } } }
  assert.deepEqual(nextCare(s, '2026-11-09')?.date, '2026-11-12')
  assert.equal(nextCare(s, '2026-11-12')?.entry.type, 'wash')
  const done = { ...s, done: ['2026-11-12:wash'] }
  assert.equal(nextCare(done, '2026-11-12')?.date, '2026-11-19')
  assert.equal(nextCare(emptySchedule(), '2026-11-09'), null)
})
