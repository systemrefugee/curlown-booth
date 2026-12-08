import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialState, reducer, type Action, type AppState } from '../src/app/store.ts'
import { careOn } from '../src/care/schedule.ts'

function run(state: AppState, ...actions: Action[]): AppState {
  return actions.reduce(reducer, state)
}

// Fix "today" to a Sunday so schedules are predictable.
const start: AppState = { ...initialState, today: '2026-10-25' }
const withResult = run(start, { type: 'PRESET', id: 'homeAfter' })

test('homeAfter fills the recommended routine so the diary has stickers to review', () => {
  assert.deepEqual(withResult.schedule.routines.wash?.days, [2, 5])
})

test('result presets date the diagnosis yesterday (41 days to re-check); a live result dates it today', () => {
  assert.equal(run(start, { type: 'PRESET', id: 'result:basic' }).diagnosedAt, '2026-10-24')
  const quiz = run(start, { type: 'PRESET', id: 'intro' }, { type: 'START_QUIZ' })
  const loading: AppState = { ...quiz, diagnosis: { ...quiz.diagnosis!, step: { kind: 'loading' } } }
  assert.equal(run(loading, { type: 'SHOW_RESULT' }).diagnosedAt, '2026-10-25')
})

test('OPEN_ARTICLE opens the article in 읽을거리; CLOSE_ARTICLE returns to the magazine', () => {
  const s = run(withResult, { type: 'OPEN_ARTICLE', id: 'article-comb' })
  assert.equal(s.tab, 'reading')
  assert.equal(s.article, 'article-comb')
  assert.equal(run(s, { type: 'CLOSE_ARTICLE' }).article, null)
})

test('reading filters: category chips and the 내 타입에게 toggle', () => {
  const s = run(withResult, { type: 'SET_READING_FILTER', filter: 'tools' }, { type: 'TOGGLE_FOR_MY_TYPE' })
  assert.equal(s.readingFilter, 'tools')
  assert.equal(s.forMyType, true)
})

test('changing product category clears the texture filter but keeps the others', () => {
  const s = run(
    withResult,
    { type: 'SET_PRODUCT_FILTER', filters: { texture: '젤', siliconeFree: true } },
    { type: 'SET_PRODUCT_CATEGORY', category: 'leaveIn' },
  )
  assert.equal(s.productCategory, 'leaveIn')
  assert.equal(s.productFilters.texture, null)
  assert.equal(s.productFilters.siliconeFree, true)
})

test('sheets open and close', () => {
  const s = run(withResult, { type: 'OPEN_SHEET', sheet: { kind: 'day', date: '2026-10-21', triggerId: 'x' } })
  assert.equal(s.sheet?.kind, 'day')
  assert.equal(run(s, { type: 'CLOSE_SHEET' }).sheet, null)
})

test('routines can be set and removed', () => {
  const s = run(start, {
    type: 'SET_ROUTINE',
    routine: { type: 'refresh', days: [0], time: '07:30', reminder: false, recipeId: 'refresh' },
  })
  assert.deepEqual(s.schedule.routines.refresh?.days, [0])
  assert.equal(run(s, { type: 'REMOVE_ROUTINE', careType: 'refresh' }).schedule.routines.refresh, undefined)
})

test('FILL_RECOMMENDED needs a result and fills all three routines', () => {
  assert.equal(run(start, { type: 'FILL_RECOMMENDED' }), start)
  const s = run({ ...withResult, schedule: { routines: {}, moves: [], done: [] } }, { type: 'FILL_RECOMMENDED' })
  assert.ok(s.schedule.routines.wash && s.schedule.routines.refresh && s.schedule.routines.intensive)
})

test('MOVE_ONCE and TOGGLE_CARE_DONE edit single dates', () => {
  const s = run(
    withResult,
    { type: 'MOVE_ONCE', careType: 'wash', from: '2026-10-21', to: '2026-10-20' },
    { type: 'TOGGLE_CARE_DONE', date: '2026-10-20', careType: 'wash' },
  )
  assert.deepEqual(careOn(s.schedule, '2026-10-21'), [])
  assert.equal(careOn(s.schedule, '2026-10-20')[0].done, true)
})

test('RECORD_CARE checks off today’s care of that type', () => {
  const s = run(withResult, { type: 'RECORD_CARE', careType: 'refresh' })
  assert.ok(careOn(s.schedule, '2026-10-25').some((c) => c.type === 'refresh' && c.done))
})

test('the lock-screen preview opens, and its notification opens the recipe', () => {
  const s = run(withResult, { type: 'SHOW_LOCK_SCREEN' })
  assert.equal(s.lockScreen, true)
  const opened = run(s, { type: 'OPEN_FROM_NOTIFICATION', recipeId: 'washday' })
  assert.equal(opened.lockScreen, false)
  assert.equal(opened.recipe?.id, 'washday')
  assert.equal(opened.phase, 'main')
})

test('dismissing the home reminder lasts for today only', () => {
  const s = run(withResult, { type: 'DISMISS_REMINDER' })
  assert.equal(s.reminderDismissed, '2026-10-25')
})
