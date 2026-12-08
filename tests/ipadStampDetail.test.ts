import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FIRST_RECORD, STAMP_MAP, STAMP_PLANS, stampKey, stampTrack } from '../src/ipad/content/stampDetail.ts'
import { STAMP_QUESTIONS, STAMP_TIPS } from '../src/ipad/content/stamps.ts'
import type { StampKind } from '../src/ipad/state.ts'

const KINDS: StampKind[] = ['BAL', 'POR', 'HP']
const options = () => KINDS.flatMap((k) => STAMP_QUESTIONS[k].options.map((o) => ({ kind: k, letter: o.letter })))

test('stamp pages (round 16): every option has its explanation, goal and one to three 이렇게 해요 lines (N has one), and nothing else', () => {
  const keys = options().map((o) => stampKey(o.kind, o.letter))
  assert.equal(keys.length, 9)
  assert.deepEqual(Object.keys(STAMP_PLANS).sort(), [...keys].sort())
  for (const k of keys) {
    const p = STAMP_PLANS[k]
    assert.ok(p.about.length > 20 && /요\.$/.test(p.about), `${k}: about in 해요체`)
    assert.ok(p.goal.length > 0, `${k}: goal`)
    assert.ok(p.how.length >= 1 && p.how.length <= 3, `${k}: 1–3 lines`)
    assert.equal(new Set(p.how).size, p.how.length, `${k}: no line twice`)
  }
})

test("stamp pages: the goal paths end on the coordinator's goals, one step per 4 weeks", () => {
  const want: Record<string, { goal: string; checkpoints: string[]; keep: boolean }> = {
    'BAL:P': { goal: 'E', checkpoints: ['4주 뒤'], keep: false },
    'BAL:E': { goal: 'E', checkpoints: ['4주 뒤'], keep: true },
    'BAL:M': { goal: 'E', checkpoints: ['4주 뒤'], keep: false },
    'BAL:D': { goal: 'E', checkpoints: ['4주 뒤', '8주 뒤'], keep: false },
    'POR:L': { goal: 'L', checkpoints: ['4주 뒤'], keep: true },
    'POR:N': { goal: 'N', checkpoints: ['4주 뒤'], keep: true },
    'POR:H': { goal: 'N', checkpoints: ['4주 뒤'], keep: false },
    'HP:O': { goal: 'X', checkpoints: ['4주 뒤'], keep: false },
    'HP:X': { goal: 'X', checkpoints: ['4주 뒤'], keep: true },
  }
  for (const o of options()) assert.deepEqual(stampTrack(o.kind, o.letter), want[stampKey(o.kind, o.letter)], stampKey(o.kind, o.letter))
  assert.deepEqual(STAMP_PLANS['BAL:D'].path, ['P', 'E'], 'D: moisture first (P), then protein (E)')
  // every letter on a path is one of its stamp's options
  for (const o of options())
    for (const l of STAMP_PLANS[stampKey(o.kind, o.letter)].path)
      assert.ok(STAMP_QUESTIONS[o.kind].options.some((x) => x.letter === l), `${o.kind}:${o.letter} -> ${l}`)
  assert.match(FIRST_RECORD, /첫 기록/)
})

test("stamp pages: the label's tip is folded into 이렇게 해요, not repeated under it", () => {
  for (const o of options()) {
    const k = stampKey(o.kind, o.letter)
    const tip = (STAMP_TIPS as Record<string, string | undefined>)[k]
    if (!tip) continue
    assert.ok(!STAMP_PLANS[k].how.includes(tip), `${k}: the tip itself is not a line`)
  }
})

test("stamp pages: 어디쯤's diagrams place every option once", () => {
  const bal = STAMP_MAP.BAL.cells.flat()
  assert.deepEqual([...bal].sort(), STAMP_QUESTIONS.BAL.options.map((o) => o.letter).sort())
  // E: both 충분 (top left); D: both 부족 (bottom right); P: 단백질 부족; M: 수분 부족
  assert.deepEqual(STAMP_MAP.BAL.cells, [['E', 'M'], ['P', 'D']])
  assert.deepEqual([...STAMP_MAP.POR.order], ['L', 'N', 'H'])
  assert.deepEqual([...STAMP_MAP.HP.order], ['O', 'X'])
  assert.deepEqual([...STAMP_MAP.POR.order].sort(), STAMP_QUESTIONS.POR.options.map((o) => o.letter).sort())
  assert.deepEqual([...STAMP_MAP.HP.order].sort(), STAMP_QUESTIONS.HP.options.map((o) => o.letter).sort())
})
