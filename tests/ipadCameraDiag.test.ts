import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CameraDiag, RATE_WINDOW_MS, ago, closedText, gateText, parseText, scanOutcome } from '../src/ipad/camera/diag.ts'
import { findKey } from '../src/ipad/camera/findKey.ts'
import { INITIAL, reduce, type AppState } from '../src/ipad/state.ts'
import { allLabelKeys, describe } from '../src/booth/result.ts'

// scripts/labels/make-labels.ts: QR_BASE + key, the text every printed label's QR carries (90 labels, 12/06 decoded)
const QR_BASE = 'https://curlown.example/r/'

test('the C21 label the owner printed reads as C21-S (exact text from the iPad, 12/06)', () => {
  assert.equal(findKey('https://curlown.example/r/C21-S'), 'C21-S')
})

test('every label the master can print: its QR text parses to its key, and a scan of it on idle starts its visit', () => {
  const keys = allLabelKeys()
  assert.equal(keys.length, 90)
  for (const key of keys) {
    assert.equal(findKey(QR_BASE + key), key, key)
    assert.doesNotThrow(() => describe(key), key)
    const next = reduce(INITIAL, { type: 'scanned', key }, () => 0)
    assert.equal(next.screen, 'label', key)
    assert.equal(next.visit?.key, key, key)
    assert.equal(scanOutcome(INITIAL, next, key), 'visit', key)
  }
})

test('scanOutcome tells a visit, a new-label question and a read that changes nothing', () => {
  const v = reduce(INITIAL, { type: 'scanned', key: 'C21-S' }, () => 0)
  const own = reduce(v, { type: 'scanned', key: 'C21-S' }, () => 0)
  assert.equal(scanOutcome(v, own, 'C21-S'), 'same') // the visit's own label during the visit
  const other = reduce(v, { type: 'scanned', key: 'W13-L' }, () => 0)
  assert.equal(scanOutcome(v, other, 'W13-L'), 'prompt')
  const ending: AppState = { ...v, screen: 'ending' }
  assert.equal(scanOutcome(ending, reduce(ending, { type: 'scanned', key: 'C21-S' }, () => 0), 'C21-S'), 'visit')
})

test('decodes: rate and mean cost over the last window, reads, parses and unread QRs', () => {
  const d = new CameraDiag()
  d.decoded(1000, 4, [], [], 0)
  d.decoded(1120, 6, ['https://curlown.example/r/X10-L'], [null], 0)
  d.decoded(1240, 5, [], [], 1)
  assert.equal(d.c.decodes, 3)
  assert.equal(d.c.reads, 1)
  assert.equal(d.c.seen, 1)
  assert.equal(d.lastSeenAt, 1240)
  assert.deepEqual(d.lastRead, { text: 'https://curlown.example/r/X10-L', at: 1120 })
  assert.deepEqual(d.lastParse, { key: null, at: 1120 })
  assert.equal(parseText(d.lastParse), '코드 없음 (라벨 QR이 아니에요)')
  const r = d.rate(1240)
  assert.equal(r.perSec, 3 / (RATE_WINDOW_MS / 1000))
  assert.equal(r.ms, 5)
  // the window slides: nothing in the last 3 s means 0 per second and no cost
  assert.deepEqual(d.rate(1240 + RATE_WINDOW_MS + 1), { perSec: 0, ms: null })
  d.decoded(5000, 3, ['https://curlown.example/r/C21-S'], ['C21-S'], 0)
  assert.equal(parseText(d.lastParse), 'C21-S')
})

test('frames: a sample counts as a new frame only when the picture changed', () => {
  const d = new CameraDiag()
  d.sampled(100, true)
  d.sampled(300, false)
  d.sampled(500, true)
  assert.deepEqual([d.c.samples, d.c.fresh, d.lastFreshAt], [3, 2, 500])
})

test('the panel sums up what happened while it was closed', () => {
  const d = new CameraDiag()
  d.decoded(500, 4, ['https://curlown.example/r/C21-S'], ['C21-S'], 0)
  d.gated({ at: 500, key: 'C21-S', drop: 'staff', outcome: null })
  d.panel(false, 1000) // closed at 1 s
  d.sampled(1200, true)
  d.sampled(1400, false)
  d.decoded(1500, 5, [], [], 1)
  d.decoded(2500, 5, ['https://curlown.example/r/C21-S'], ['C21-S'], 0)
  d.gated({ at: 2500, key: 'C21-S', drop: null, outcome: 'visit' })
  d.restarted(2600, 'frozen')
  d.panel(true, 11_000) // opened 10 s later
  const s = d.closed!
  assert.equal(s.seconds, 10)
  assert.deepEqual([s.decodes, s.samples, s.fresh, s.reads, s.seen, s.visits, s.restarts], [2, 2, 1, 1, 1, 1, 1])
  assert.equal(s.lastDecodeAt, 2500)
  assert.deepEqual(s.lastRead, { text: 'https://curlown.example/r/C21-S', at: 2500 })
  assert.equal(s.gate?.outcome, 'visit')
  const text = closedText(s, 11_000).join('\n')
  assert.match(text, /닫혀 있던 10초 동안: 해독 2회 · 새 프레임 50% \(1\/2\) · 다시 켬 1회/)
  assert.match(text, /방문 시작 1회 · 마지막 해독 9초 전/)
  assert.match(text, /판단 C21-S 보냄 → 방문 시작/)
})

test('closed with nothing happening: no decode, no read, and the gate decision from before is not shown', () => {
  const d = new CameraDiag()
  d.gated({ at: 500, key: 'C21-S', drop: 'staff', outcome: null })
  d.decoded(600, 4, ['https://curlown.example/r/C21-S'], ['C21-S'], 0)
  d.panel(false, 1000)
  d.panel(true, 31_000)
  const s = d.closed!
  assert.equal(s.decodes, 0)
  assert.equal(s.lastDecodeAt, null)
  assert.equal(s.lastRead, null)
  assert.equal(s.gate, null)
  assert.match(closedText(s, 31_000).join('\n'), /해독 0회 .* 마지막 해독 없음/s)
  assert.deepEqual(closedText(null, 0), ['패널을 닫았다 다시 열면, 닫혀 있던 동안의 기록이 여기 나와요.'])
})

test('panel text: time ago and gate decisions', () => {
  assert.equal(ago(10_000, null), '없음')
  assert.equal(ago(10_000, 7_400), '3초 전')
  assert.equal(ago(200_000, 50_000), '2분 전')
  assert.equal(gateText(null), '없음')
  assert.match(gateText({ at: 0, key: 'C21-S', drop: 'staff', outcome: null }), /^C21-S 안 보냄 · 직원 패널이 열려 있어요/)
  assert.match(gateText({ at: 0, key: 'C21-S', drop: 'cooldown', outcome: null }), /방금 끝난 라벨/)
  assert.match(gateText({ at: 0, key: 'C21-S', drop: null, outcome: 'same' }), /보냄 → 변화 없음/)
})
