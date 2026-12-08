// The booth's questions in the iPad's look (src/booth/choices.ts): circle answers in the circle combos, the label's
// word in each, the progress strand resting on whole loops.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { QUIZ, QUIZ_SCREENS, quizLoops } from '../src/booth/choices.ts'
import { boothReducer, initialBooth } from '../src/booth/flow.ts'
import { describe, labelKey } from '../src/booth/result.ts'
import { ICONS } from '../src/ipad/art.generated.ts'
import { layout } from '../src/ipad/art/styreneLayout.ts'
import { LABEL_HEAD } from '../src/ipad/art/phrases.ts'

test('four questions in the flow order, steps 1 to 4', () => {
  assert.deepEqual(QUIZ_SCREENS, ['curl', 'thickness', 'density', 'length'])
  assert.deepEqual(QUIZ_SCREENS.map((s) => QUIZ[s].step), [1, 2, 3, 4])
})

test('the answers keep the booth’s choices and order; length goes short then long, as the iPad keypad', () => {
  assert.deepEqual(QUIZ.curl.choices.map((c) => c.value), ['W', 'C', 'S', 'straight', 'unknown'])
  assert.deepEqual(QUIZ.thickness.choices.map((c) => c.value), [1, 2, 3])
  assert.deepEqual(QUIZ.density.choices.map((c) => c.value), [1, 2, 3])
  assert.deepEqual(QUIZ.length.choices.map((c) => c.value), ['S', 'L'])
  assert.deepEqual(QUIZ.curl.choices.map((c) => c.ko), ['물결', '곱슬', '강곱슬', '생머리예요', '잘 모르겠어요'])
  for (const s of QUIZ_SCREENS) for (const c of QUIZ[s].choices) assert.ok(c.sub.length > 0, `${s} ${c.value} has its line`)
})

test('every set of circles takes the four combos in turn from the first (ui/CircleButton.tsx, COMBOS)', () => {
  for (const s of QUIZ_SCREENS) {
    QUIZ[s].choices.forEach((c, i) => assert.equal(c.combo, i % 4, `${s} ${c.value}`))
  }
})

test('the word in each circle is the word the label prints for that answer', () => {
  const pick = (screen: (typeof QUIZ_SCREENS)[number], i: number) => QUIZ[screen].choices[i]
  for (let c = 0; c < QUIZ.curl.choices.length; c++)
    for (let t = 0; t < 3; t++)
      for (let d = 0; d < 3; d++) {
        let s = boothReducer(initialBooth(0), { type: 'START', now: 0 })
        for (const [screen, i] of [['curl', c], ['thickness', t], ['density', d], ['length', 0]] as const)
          s = boothReducer(s, { type: 'ANSWER', value: pick(screen, i).value, now: 0 })
        assert.equal(s.screen, 'result')
        const key = labelKey(s.answers)!
        assert.deepEqual(describe(key).triad, [pick('curl', c).en, pick('thickness', t).en, pick('density', d).en], key)
      }
})

test('every fixed English string on the booth can be drawn from the Styrene outlines', () => {
  const strings = [...LABEL_HEAD, 'BALANCE', 'POROSITY', 'HEALTH', '1', '2', '3', '4']
  for (const s of QUIZ_SCREENS) for (const c of QUIZ[s].choices) strings.push(c.en)
  for (const str of strings) assert.deepEqual(layout(str).missing, [], str)
})

test('the curl answers carry the iPad’s icons', () => {
  assert.deepEqual(QUIZ.curl.choices.map((c) => c.icon), ['wave', 'loop', 'spiral', 'exclamation', 'question'])
  for (const c of QUIZ.curl.choices) assert.ok(ICONS[c.icon!], c.icon)
})

test('the progress strand rests on whole loops, more with each answer, all of them at four', () => {
  const loops = [0, 1, 2, 3, 4].map((n) => quizLoops(n, 13))
  assert.deepEqual(loops, [0, 3, 7, 10, 13])
  assert.ok(loops.every(Number.isInteger))
})
