import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialState, reducer, type Action, type AppState } from '../src/app/store.ts'
import { variants } from '../src/content/sample.ts'
import type { Answers, ScreenId } from '../src/diagnosis/types.ts'

function run(state: AppState, ...actions: Action[]): AppState {
  return actions.reduce(reducer, state)
}

const home: AppState = run(initialState, { type: 'SPLASH_DONE' }, { type: 'ONBOARDING_FINISH' })
const inQuiz = run(home, { type: 'OPEN_DIAGNOSIS', triggerId: 'cta-home-start' }, { type: 'START_QUIZ' })

test('the card draws long hair until 짧은 머리 is picked, and keeps the pick for the next result', () => {
  assert.equal(home.hairLength, 'long')
  const s = run(home, { type: 'SET_HAIR_LENGTH', length: 'short' })
  assert.equal(s.hairLength, 'short')
  assert.equal(run(s, { type: 'OPEN_DIAGNOSIS', triggerId: null }, { type: 'START_QUIZ' }).hairLength, 'short')
})

function step(state: AppState) {
  return state.diagnosis?.step
}

// Puts the open quiz on a given screen with a full answer set, as if answered by hand.
function atScreen(state: AppState, answers: Answers, screen: ScreenId): AppState {
  return { ...state, diagnosis: { ...state.diagnosis!, answers, step: { kind: 'question', screen, attempted: false } } }
}

test('onboarding steps clamp to 0–2 and finish lands on home', () => {
  let s = run(initialState, { type: 'SPLASH_DONE' })
  assert.equal(s.phase, 'onboarding')
  s = run(s, { type: 'ONBOARDING_BACK' })
  assert.equal(s.onboardingStep, 0)
  s = run(s, { type: 'ONBOARDING_NEXT' }, { type: 'ONBOARDING_NEXT' }, { type: 'ONBOARDING_NEXT' })
  assert.equal(s.onboardingStep, 2)
  s = run(s, { type: 'ONBOARDING_FINISH' })
  assert.equal(s.phase, 'main')
  assert.equal(s.tab, 'home')
})

test('opening the diagnosis shows the intro and remembers the tab and trigger', () => {
  const s = run(home, { type: 'SELECT_TAB', tab: 'my' }, { type: 'OPEN_DIAGNOSIS', triggerId: 'cta-my-start' })
  assert.deepEqual(step(s), { kind: 'intro' })
  assert.equal(s.diagnosis?.returnTab, 'my')
  assert.equal(s.diagnosis?.triggerId, 'cta-my-start')
})

test('START_QUIZ opens the treatment screen with fresh answers', () => {
  assert.deepEqual(step(inQuiz), { kind: 'question', screen: 'treatment', attempted: false })
  assert.deepEqual(inQuiz.diagnosis?.answers.treatments, [])
})

test('choosing 없음 clears other treatments and both follow-ups', () => {
  const s = run(
    inQuiz,
    { type: 'TOGGLE_ANSWER', field: 'treatments', value: 'perm' },
    { type: 'SET_ANSWER', field: 'treatmentWhen', value: 'lt1' },
    { type: 'SET_ANSWER', field: 'treatmentRemains', value: 'yes' },
    { type: 'TOGGLE_ANSWER', field: 'treatments', value: 'none' },
  )
  assert.deepEqual(s.diagnosis?.answers.treatments, ['none'])
  assert.equal(s.diagnosis?.answers.treatmentWhen, null)
  assert.equal(s.diagnosis?.answers.treatmentRemains, null)
})

test('choosing a treatment after 없음 removes 없음', () => {
  const s = run(
    inQuiz,
    { type: 'TOGGLE_ANSWER', field: 'treatments', value: 'none' },
    { type: 'TOGGLE_ANSWER', field: 'treatments', value: 'bleach' },
  )
  assert.deepEqual(s.diagnosis?.answers.treatments, ['bleach'])
})

test('NEXT on an incomplete screen marks it attempted and stays', () => {
  const s = run(inQuiz, { type: 'NEXT' })
  assert.deepEqual(step(s), { kind: 'question', screen: 'treatment', attempted: true })
})

test('NEXT after 없음 skips the follow-ups and goes to pattern', () => {
  const s = run(inQuiz, { type: 'TOGGLE_ANSWER', field: 'treatments', value: 'none' }, { type: 'NEXT' })
  assert.deepEqual(step(s), { kind: 'question', screen: 'pattern', attempted: false })
  assert.equal(s.diagnosis?.dir, 1)
})

test('BACK from pattern after 없음 returns to treatment, and from treatment to the intro', () => {
  let s = run(inQuiz, { type: 'TOGGLE_ANSWER', field: 'treatments', value: 'none' }, { type: 'NEXT' }, { type: 'BACK' })
  assert.deepEqual(step(s), { kind: 'question', screen: 'treatment', attempted: false })
  assert.equal(s.diagnosis?.dir, -1)
  s = run(s, { type: 'BACK' })
  assert.deepEqual(step(s), { kind: 'intro' })
})

test('NEXT on porosity goes to loading, and NEXT/BACK are ignored there', () => {
  const answered = atScreen(inQuiz, variants.basic.answers, 'porosity')
  const loading = run(answered, { type: 'NEXT' })
  assert.deepEqual(step(loading), { kind: 'loading' })
  assert.equal(run(loading, { type: 'NEXT' }), loading)
  assert.equal(run(loading, { type: 'BACK' }), loading)
})

test('SHOW_RESULT scores the answers, raises the banner, and clears the draft', () => {
  const answered = atScreen(inQuiz, variants.perm.answers, 'porosity')
  const s = run(answered, { type: 'NEXT' }, { type: 'SHOW_RESULT' })
  assert.deepEqual(step(s), { kind: 'result' })
  assert.equal(s.result?.code, 'C23')
  assert.deepEqual(s.result?.tags, ['temporary'])
  assert.equal(s.justDiagnosed, true)
  assert.equal(s.draft, null)
})

test('SHOW_RESULT outside loading does nothing', () => {
  assert.equal(run(inQuiz, { type: 'SHOW_RESULT' }), inQuiz)
})

test('closing mid-quiz keeps a draft and returns to the original tab', () => {
  const s = run(
    inQuiz,
    { type: 'TOGGLE_ANSWER', field: 'treatments', value: 'none' },
    { type: 'NEXT' },
    { type: 'CLOSE_DIAGNOSIS' },
  )
  assert.equal(s.diagnosis, null)
  assert.equal(s.tab, 'home')
  assert.deepEqual(s.draft?.answers.treatments, ['none'])
  assert.equal(s.draft?.screen, 'pattern')
})

test('closing from loading saves the draft at porosity', () => {
  const answered = atScreen(inQuiz, variants.basic.answers, 'porosity')
  const s = run(answered, { type: 'NEXT' }, { type: 'CLOSE_DIAGNOSIS' })
  assert.equal(s.draft?.screen, 'porosity')
})

test('closing from the intro saves nothing', () => {
  const s = run(home, { type: 'OPEN_DIAGNOSIS', triggerId: null }, { type: 'CLOSE_DIAGNOSIS' })
  assert.equal(s.draft, null)
  assert.equal(s.diagnosis, null)
})

test('RESUME_QUIZ reopens the draft screen with its answers', () => {
  const closed = run(inQuiz, { type: 'TOGGLE_ANSWER', field: 'treatments', value: 'none' }, { type: 'NEXT' }, { type: 'CLOSE_DIAGNOSIS' })
  const s = run(closed, { type: 'OPEN_DIAGNOSIS', triggerId: null }, { type: 'RESUME_QUIZ' })
  assert.deepEqual(step(s), { kind: 'question', screen: 'pattern', attempted: false })
  assert.deepEqual(s.diagnosis?.answers.treatments, ['none'])
})

test('RESUME_QUIZ falls back to the first incomplete screen when the draft screen is gone', () => {
  const answers = { ...variants.basic.answers, pattern: null }
  const closed: AppState = { ...home, draft: { answers, screen: 'treatmentWhen' } }
  const s = run(closed, { type: 'OPEN_DIAGNOSIS', triggerId: null }, { type: 'RESUME_QUIZ' })
  assert.deepEqual(step(s), { kind: 'question', screen: 'pattern', attempted: false })
})

test('START_QUIZ from the intro discards the draft', () => {
  const closed = run(inQuiz, { type: 'TOGGLE_ANSWER', field: 'treatments', value: 'none' }, { type: 'NEXT' }, { type: 'CLOSE_DIAGNOSIS' })
  const s = run(closed, { type: 'OPEN_DIAGNOSIS', triggerId: null }, { type: 'START_QUIZ' })
  assert.equal(s.draft, null)
  assert.deepEqual(s.diagnosis?.answers.treatments, [])
})

test('RETAKE keeps the old result until a new one is shown', () => {
  const done = run(home, { type: 'PRESET', id: 'result:basic' })
  const s = run(done, { type: 'RETAKE' })
  assert.deepEqual(step(s), { kind: 'intro' })
  assert.equal(s.result?.code, 'C23')
  const closed = run(s, { type: 'START_QUIZ' }, { type: 'CLOSE_DIAGNOSIS' })
  assert.equal(closed.result?.code, 'C23')
})

test('VIEW_RECIPES closes the result onto the recipes tab', () => {
  const s = run(home, { type: 'PRESET', id: 'result:growing' }, { type: 'VIEW_RECIPES' })
  assert.equal(s.diagnosis, null)
  assert.equal(s.tab, 'recipes')
  assert.equal(s.justDiagnosed, true)
})

test('DISMISS_BANNER clears justDiagnosed; opening the diagnosis does not', () => {
  const done = run(home, { type: 'PRESET', id: 'result:basic' }, { type: 'CLOSE_DIAGNOSIS' })
  assert.equal(run(done, { type: 'OPEN_DIAGNOSIS', triggerId: null }).justDiagnosed, true)
  assert.equal(run(done, { type: 'DISMISS_BANNER' }).justDiagnosed, false)
})

test('TOGGLE_SAVED adds and removes ids, and saved survives re-diagnosis', () => {
  let s = run(home, { type: 'TOGGLE_SAVED', id: 'a' }, { type: 'TOGGLE_SAVED', id: 'b' }, { type: 'TOGGLE_SAVED', id: 'a' })
  assert.deepEqual(s.saved, ['b'])
  s = run(s, { type: 'PRESET', id: 'result:expert' })
  assert.deepEqual(s.saved, ['b'])
})

test('presets: homeAfter shows the 기본 result without the banner', () => {
  const s = run(initialState, { type: 'PRESET', id: 'homeAfter' })
  assert.equal(s.phase, 'main')
  assert.equal(s.tab, 'home')
  assert.equal(s.result?.code, 'C23')
  assert.equal(s.justDiagnosed, false)
  assert.equal(s.diagnosis, null)
})

test('presets: result variants open the live result with the banner pending', () => {
  const s = run(initialState, { type: 'PRESET', id: 'result:expert' })
  assert.deepEqual(step(s), { kind: 'result' })
  assert.equal(s.result?.scalpAlert, true)
  assert.equal(s.justDiagnosed, true)
})

test('presets: intro opens over the current state with the panel button as trigger', () => {
  const s = run(home, { type: 'PRESET', id: 'intro', triggerId: 'cta-panel-intro' })
  assert.deepEqual(step(s), { kind: 'intro' })
  assert.equal(s.diagnosis?.triggerId, 'cta-panel-intro')
})

test('presets turn the board off, and splash resets everything', () => {
  const board = run(home, { type: 'SET_STAGE', stage: 'board' })
  assert.equal(board.stage, 'board')
  assert.equal(run(board, { type: 'PRESET', id: 'result:basic' }).stage, 'phone')
  const s = run(board, { type: 'TOGGLE_SAVED', id: 'x' }, { type: 'PRESET', id: 'splash' })
  assert.equal(s.phase, 'splash')
  assert.deepEqual(s.saved, [])
})
