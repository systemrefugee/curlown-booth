import { test } from 'node:test'
import assert from 'node:assert/strict'
import { STAMP_QUESTIONS, STAMP_TIPS, stampTips } from '../src/ipad/content/stamps.ts'

test('questions and answers match the stamp board', () => {
  assert.equal(STAMP_QUESTIONS.BAL.title, 'BALANCE')
  assert.equal(STAMP_QUESTIONS.BAL.question, '머리가 젖었을 때와 말랐을 때, 만지면 어떤 느낌인가요?')
  assert.deepEqual(STAMP_QUESTIONS.BAL.options, [
    { letter: 'P', ko: '단백질 부족', en: 'PROTEIN DEFICIENCY', desc: '마르면 괜찮은데, 젖으면 흐물거리고 축 늘어져요.' },
    { letter: 'E', ko: '균형', en: 'EQUILIBRIUM', desc: '젖어도 말라도 부드럽고 탄탄해요.' },
    { letter: 'M', ko: '수분 부족', en: 'MOISTURE DEFICIENCY', desc: '젖으면 괜찮은데, 마르면 거칠고 푸석해요.' },
    { letter: 'D', ko: '둘 다 부족', en: 'DOUBLE DEFICIENCY', desc: '마르면 푸석하고, 젖으면 흐물흐물해요.' },
  ])
  assert.equal(STAMP_QUESTIONS.POR.title, 'POROSITY')
  assert.equal(STAMP_QUESTIONS.POR.question, '자연 건조 했을때, 젖은 머리가 마르는 시간은 어느 정도인가요?')
  assert.deepEqual(STAMP_QUESTIONS.POR.options, [
    { letter: 'L', ko: '저다공성', en: 'LOW POROSITY', desc: '오래 걸려요. 한참 지나도 속까지 축축해요.' },
    { letter: 'N', ko: '중다공성', en: 'NORMAL POROSITY', desc: '보통이에요. 적당히 걸려요.' },
    { letter: 'H', ko: '고다공성', en: 'HIGH POROSITY', desc: '금방 마르는 편이에요.' },
  ])
  assert.equal(STAMP_QUESTIONS.HP.title, 'HEALTH')
  assert.equal(STAMP_QUESTIONS.HP.question, '탈색·매직·펌 한 머리가 아직 남아있나요?')
  assert.deepEqual(STAMP_QUESTIONS.HP.options, [
    { letter: 'O', ko: '', en: 'PROCESSED', desc: '탈색·매직·펌 한 머리가 아직 남아 있어요.' },
    { letter: 'X', ko: '', en: 'NATURAL', desc: '한 적 없거나 다 잘라냈어요.' },
  ])
})

test('one tip per chosen stamp, in BAL POR HP order', () => {
  assert.deepEqual(stampTips({}), [])
  assert.deepEqual(stampTips({ HP: 'O', BAL: 'P' }), [STAMP_TIPS['BAL:P'], STAMP_TIPS['HP:O']])
  assert.deepEqual(stampTips({ HP: 'X', POR: 'L', BAL: 'E' }), [STAMP_TIPS['BAL:E'], STAMP_TIPS['POR:L'], STAMP_TIPS['HP:X']])
  const all = Object.values(STAMP_TIPS)
  assert.equal(all.length, 9)
  assert.ok(all.every((t) => t.length > 0))
  assert.equal(new Set(all).size, 9)
})
