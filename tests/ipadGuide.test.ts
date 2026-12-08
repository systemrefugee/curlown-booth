import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  CUE_TEXT,
  ENTER_MS,
  FARTHER_IN,
  GUIDE0,
  HOLD_MS,
  LOST_MS,
  NEAR_LOST_MS,
  VANISH_MS,
  best,
  guide,
  sizeCue,
  spot,
  spots,
  type Guide,
  type GuideEvent,
  type Spot,
} from '../src/ipad/camera/guide.ts'

// A square QR of `ppm` px a module (29 modules), centred at (cx, cy), in a 720x1280 frame.
const square = (ppm: number, cx = 360, cy = 640) => {
  const h = (ppm * 29) / 2
  return [
    { x: cx - h, y: cy - h },
    { x: cx + h, y: cy - h },
    { x: cx + h, y: cy + h },
    { x: cx - h, y: cy + h },
  ]
}
const at = (ppm: number, valid = false, cx = 360): Spot => spot(square(ppm, cx), 720, 1280, '3', valid)!
const frame = (...s: Spot[]): GuideEvent => ({ type: 'frame', spots: s })
/** Runs events at the given times from `g`. */
const run = (g: Guide, steps: [number, GuideEvent][]) => steps.reduce((acc, [t, e]) => guide(acc, e, t), g)

test('the owner’s four messages, word for word, and the base prompt', () => {
  assert.equal(CUE_TEXT.farther, '조금 더 멀리 대 주세요.')
  assert.equal(CUE_TEXT.closer, '조금 더 가까이 대 주세요.')
  assert.equal(CUE_TEXT.wait, '조금만 기다려 주세요.')
  assert.equal(CUE_TEXT.reading, '코드를 읽고 있어요.')
  assert.equal(CUE_TEXT.base, '라벨 QR을 아래 카메라에 대 주세요 ↓')
})

test('spot: px a module from the corners, the distance to the edge, and no stray patterns', () => {
  const s = spot(square(10), 720, 1280, '3', true)!
  assert.ok(Math.abs(s.ppm - 10) < 1e-9)
  assert.equal(s.edge, 360 - 145)
  assert.ok(Math.abs(spot(square(10), 720, 1280, '', false)!.ppm - 10) < 1e-9, 'unknown version: a label is version 3')
  assert.ok(Math.abs(spot(square(10), 720, 1280, '1', false)!.ppm - (290 / 21)) < 1e-9, 'a version 1 QR has 21 modules')
  assert.equal(spot(square(10), 720, 1280, 'M4', false), null, 'Micro QR')
  assert.equal(spot(square(10), 720, 1280, 'R17x77', false), null, 'rMQR')
  assert.equal(spot(square(0.5), 720, 1280, '3', false), null, 'a few pixels')
  const skew = square(10).map((p, i) => (i === 1 || i === 2 ? { x: p.x + 400, y: p.y } : p))
  assert.equal(spot(skew, 720, 1280, '3', false), null, 'far out of square')
  assert.equal(spot(square(10, 140), 720, 1280, '3', false)!.edge, -5, 'past the left edge')
})

test('a QR of unknown size (format unread: often a part of the real one) tells that a QR is there, not how big', () => {
  const part = spot(square(5.3), 720, 1280, '', false)!
  assert.equal(part.sure, false)
  assert.equal(sizeCue(part, 'base'), 'wait')
  assert.equal(sizeCue(part, 'wait'), 'wait')
  assert.equal(sizeCue(part, 'closer'), 'closer')
  assert.equal(sizeCue(part, 'farther'), 'farther')
  assert.equal(sizeCue(spot(square(9, 120), 720, 1280, '', false)!, 'wait'), 'farther', 'cut off is cut off')
  assert.equal(best([part, at(9)])!.ppm, 9, 'one of known size wins over a bigger unknown')
  // the fake camera's thumb-covered QR at 9 px a module: every other frame only the part came back. No flicker.
  let g = run(GUIDE0, [
    [0, frame(at(9))],
    [120, frame(part)],
  ])
  const shown = new Set<string>()
  for (let t = 240; t < 3000; t += 120) {
    g = guide(g, frame(t % 240 ? part : at(9)), t)
    shown.add(g.cue)
  }
  assert.deepEqual([...shown], ['wait'])
})

test('spots and best: a read label first, else the biggest; a QR that is not a label is not coached', () => {
  const f = {
    w: 720,
    h: 1280,
    found: [
      { valid: true, key: null, pts: square(12), version: '3' },
      { valid: false, key: null, pts: square(4), version: '3' },
      { valid: false, key: null, pts: square(9), version: '' },
      { valid: false, key: null, pts: null, version: '' },
    ],
  }
  assert.deepEqual(
    spots(f).map((s) => Math.round(s.ppm)),
    [4, 9],
  )
  assert.equal(Math.round(best(spots(f))!.ppm), 4, 'the one of known size (version 3)')
  assert.equal(best([at(14), at(8, true)])!.valid, true)
  assert.equal(best([at(4), at(9)])!.ppm, 9, 'of two known, the bigger')
  assert.equal(best([]), null)
})

test('sizeCue: the bands, measured on the real iPad and the synthetic matrix', () => {
  // the spike's real misses (zoom 1): seen at 1.9–3.7 px a module, never read
  for (const p of [1.9, 2.9, 3.7, 5.9]) assert.equal(sizeCue(at(p), 'base'), 'closer', String(p))
  // the spike's real reads at zoom 5.4: 8.6–14.9
  for (const p of [6, 8.6, 10.6, 11.5, 14.9]) assert.equal(sizeCue(at(p), 'base'), 'wait', String(p))
  for (const p of [FARTHER_IN, 20]) assert.equal(sizeCue(at(p), 'base'), 'farther', String(p))
  // cut off by the frame: back off (unless it is small: then it is too far, off to the side)
  assert.equal(sizeCue(at(9, false, 130), 'base'), 'farther')
  assert.equal(sizeCue(at(4, false, 50), 'base'), 'closer')
})

test('sizeCue: hysteresis, so a QR on a band’s edge does not flip the line', () => {
  assert.equal(sizeCue(at(6.5), 'closer'), 'closer')
  assert.equal(sizeCue(at(6.5), 'wait'), 'wait')
  assert.equal(sizeCue(at(7.1), 'closer'), 'wait')
  assert.equal(sizeCue(at(14), 'farther'), 'farther')
  assert.equal(sizeCue(at(14), 'wait'), 'wait')
  assert.equal(sizeCue(at(12.9), 'farther'), 'wait')
})

test('the base prompt stays on empty frames and on one stray sighting; a second within ENTER_MS changes it', () => {
  let g = run(GUIDE0, [
    [1000, frame()],
    [1120, frame()],
  ])
  assert.equal(g.cue, 'base')
  g = guide(g, frame(at(4)), 2000)
  assert.equal(g.cue, 'base', 'one sighting')
  assert.equal(guide(g, frame(at(4)), 2000 + ENTER_MS + 1).cue, 'base', 'too late: still one')
  assert.equal(guide(g, frame(at(4)), 2120).cue, 'closer')
})

test('approaching: closer, then wait, then reading; each message held HOLD_MS', () => {
  let g = run(GUIDE0, [
    [0, frame(at(4))],
    [120, frame(at(4))],
  ])
  assert.equal(g.cue, 'closer')
  g = guide(g, frame(at(9)), 240)
  assert.equal(g.cue, 'closer', 'held')
  g = guide(g, frame(at(9)), 120 + HOLD_MS)
  assert.equal(g.cue, 'wait')
  g = guide(g, { type: 'reading' }, 120 + HOLD_MS + 50)
  assert.equal(g.cue, 'reading', 'reading does not wait for the hold')
  for (const e of [frame(at(4)), frame(), { type: 'tick' } as const, { type: 'again' } as const]) assert.equal(guide(g, e, 99_999).cue, 'reading')
})

test('no flicker: a QR wobbling across a band edge every frame changes the line at most once per HOLD_MS', () => {
  let g = run(GUIDE0, [
    [0, frame(at(9))],
    [120, frame(at(9))],
  ])
  const changes: number[] = []
  for (let t = 240; t < 5000; t += 120) {
    const before = g.cue
    g = guide(g, frame(at(t % 240 ? 5.5 : 15.5)), t)
    if (g.cue !== before) changes.push(t)
  }
  for (let i = 1; i < changes.length; i++) assert.ok(changes[i] - changes[i - 1] >= HOLD_MS, JSON.stringify(changes))
})

test('the label taken away: the message stays LOST_MS, then the base prompt (ticks count as empty frames)', () => {
  let g = run(GUIDE0, [
    [0, frame(at(9))],
    [120, frame(at(9))],
  ])
  assert.equal(g.cue, 'wait')
  assert.equal(guide(g, frame(), 120 + LOST_MS - 1).cue, 'wait')
  assert.equal(guide(g, frame(), 120 + LOST_MS).cue, 'base')
  assert.equal(guide(g, { type: 'tick' }, 120 + LOST_MS).cue, 'base')
})

test('too close: big, then cut off and gone: "멀리" until NEAR_LOST_MS, then the base prompt', () => {
  let g = run(GUIDE0, [
    [0, frame(at(12))],
    [120, frame(at(12))],
    [240, frame(at(14))],
  ])
  assert.equal(g.cue, 'wait', '14 is still in range coming from wait')
  g = guide(g, frame(), 240 + VANISH_MS - 1)
  assert.equal(g.cue, 'wait', 'one missed frame is not a vanish')
  g = guide(g, frame(), 240 + HOLD_MS)
  assert.equal(g.cue, 'farther')
  assert.equal(guide(g, frame(), 240 + NEAR_LOST_MS - 1).cue, 'farther')
  assert.equal(guide(g, frame(), 240 + NEAR_LOST_MS).cue, 'base')
  // backing off brings it back in range
  g = guide(g, frame(at(10)), 240 + HOLD_MS + 200)
  assert.equal(g.cue, 'farther', 'held')
  assert.equal(guide(g, frame(at(10)), 240 + 2 * HOLD_MS).cue, 'wait')
})

test('again: at once, kept while the label stays (size changes do not replace it), base LOST_MS after it goes', () => {
  let g = run(GUIDE0, [
    [0, frame(at(9, true))],
    [120, frame(at(9, true))],
    [120, { type: 'again' }],
  ])
  assert.equal(g.cue, 'again')
  g = run(g, [
    [240, frame(at(4))],
    [2000, frame(at(20))],
    [2000, { type: 'again' }],
  ])
  assert.equal(g.cue, 'again')
  assert.equal(g.at, 120, 'the same message, not a new one')
  assert.equal(guide(g, frame(), 2000 + LOST_MS - 1).cue, 'again')
  assert.equal(guide(g, frame(), 2000 + LOST_MS).cue, 'base', 'not held as "멀리" even though it was last seen big')
  assert.equal(guide(g, { type: 'reading' }, 2100).cue, 'reading', 'another label reads')
})
