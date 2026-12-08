import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  AWAY_FRAMES,
  AWAY_MS,
  DECLINE_QUIET_MS,
  MAX_GAP_MS,
  NO_SIGHT,
  SCAN_COOLDOWN_MS,
  declinedScan,
  gateScan,
  ignoreScan,
  sight,
  type Sight,
} from '../src/ipad/screens/scanGate.ts'

/** The camera's frames: [time, what it saw]. 'C22-L' read, 'qr' seen but not read, '' nothing. */
const watch = (s: Sight, frames: [number, string][]) =>
  frames.reduce((acc, [t, f]) => sight(acc, t, { qr: f !== '', keys: f && f !== 'qr' ? [f] : [] }), s)
/** Frames every `step` ms from `from` to `to` (exclusive), all showing `what`. */
const every = (from: number, to: number, step: number, what: string): [number, string][] => {
  const out: [number, string][] = []
  for (let t = from; t < to; t += step) out.push([t, what])
  return out
}

const held = watch(NO_SIGHT, every(90_000, 100_000, 120, 'C22-L')) // read all through the end of the visit
const idle = { screen: 'idle', lastKey: 'C22-L', idleSince: 100_000, now: 100_500 }

test('sight: a read label is in view; no QR for AWAY_MS and AWAY_FRAMES frames, it is away', () => {
  assert.deepEqual(held, { key: 'C22-L', away: false, lastAt: 99_960, empty: 0, frameAt: 99_960 })
  const gone = watch(held, every(100_000, 99_960 + AWAY_MS, 120, ''))
  assert.equal(gone.away, false, 'not yet AWAY_MS')
  assert.equal(watch(gone, [[99_960 + AWAY_MS, '']]).away, true)
  assert.equal(AWAY_FRAMES, 3)
})

test('sight: a gap the camera did not watch (stalled, in the background, a clock jump) is no evidence it went', () => {
  const stalled = watch(held, [[100_000, ''], [160_000, '']])
  assert.equal(stalled.away, false)
  assert.equal(watch(stalled, [[160_120, ''], [160_240, '']]).away, false, 'three empty frames, but only 240 ms watched')
  assert.equal(watch(stalled, every(160_120, 160_000 + AWAY_MS + 120, 120, '')).away, true, 'AWAY_MS watched after the gap')
  // a label already away stays away across a gap
  const away = watch(held, every(100_000, 102_000, 120, ''))
  assert.equal(watch(away, [[200_000, '']]).away, true)
  assert.equal(MAX_GAP_MS, 1500)
})

test('sight: the slow cadence (a still view decodes once a second) is watched time', () => {
  // seen at 99 960; the next decode comes at 100 960 (nothing), then every 120 ms once the motion is noticed
  const back = watch(held, [[100_960, ''], [101_080, ''], [101_200, ''], [101_320, ''], [101_460, '']])
  assert.equal(back.away, true)
})

test('sight: a QR seen but not read keeps the label in view; reading it again makes it present again', () => {
  const blurred = watch(held, [...every(100_000, 101_400, 120, ''), [101_400, 'qr'], ...every(101_500, 102_900, 120, '')])
  assert.equal(blurred.away, false, 'the unread QR broke the run')
  const away = watch(held, every(100_000, 102_000, 120, ''))
  assert.equal(away.away, true)
  assert.equal(watch(away, [[103_000, 'qr']]).away, true, 'seen again but not read: it stays away until read')
  assert.equal(watch(away, [[103_000, 'C22-L']]).away, false)
  assert.equal(watch(away, [[103_000, 'W13-S']]).key, 'W13-S')
})

test('the label that just ended, still held up on idle: ignored until SCAN_COOLDOWN_MS, then it restarts', () => {
  assert.equal(ignoreScan('C22-L', { ...idle, sight: held }), true)
  assert.equal(ignoreScan('C22-L', { ...idle, sight: held, now: 100_000 + SCAN_COOLDOWN_MS - 1 }), true)
  assert.equal(ignoreScan('C22-L', { ...idle, sight: held, now: 100_000 + SCAN_COOLDOWN_MS }), false)
})

test('taken away AWAY_MS and shown again, it reads at once (12/06: it used to be ignored for 10 s)', () => {
  const back = watch(held, every(100_000, 101_600, 120, ''))
  assert.equal(ignoreScan('C22-L', { ...idle, now: 101_600, sight: back }), false)
  // shown again too soon: still the same presentation
  const soon = watch(held, every(100_000, 101_000, 120, ''))
  assert.equal(ignoreScan('C22-L', { ...idle, now: 101_000, sight: soon }), true)
})

test('a label put away during the visit reads at once on idle; so does one that was typed, never scanned', () => {
  const putAway = watch(held, every(100_000, 160_000, 1000, ''))
  assert.equal(ignoreScan('C22-L', { ...idle, idleSince: 160_000, now: 160_100, sight: putAway }), false)
  assert.equal(ignoreScan('C22-L', { ...idle, sight: NO_SIGHT }), false, 'keypad visit')
  assert.equal(ignoreScan('C22-L', { ...idle, sight: watch(held, [[100_100, 'S31-N']]) }), false, 'another label read since')
})

test('a different label always starts a visit; nothing is ignored off idle or before any visit', () => {
  assert.equal(ignoreScan('W13-S', { ...idle, sight: held }), false)
  assert.equal(ignoreScan('C22-L', { ...idle, sight: held, lastKey: null }), false)
  assert.equal(ignoreScan('C22-L', { ...idle, sight: held, idleSince: null }), false)
  assert.equal(ignoreScan('C22-L', { ...idle, sight: held, screen: 'keypad' }), false)
})

// After [아니요] on the new-label popup
const no = { key: 'S31-N', lastSeen: 100_000 }

test('a declined label is dropped while it stays at the camera, and each sighting extends the quiet', () => {
  let d: { key: string; lastSeen: number } | null = no
  for (const now of [101_000, 110_000, 124_000, 138_000]) {
    const r = declinedScan('S31-N', { declined: d, visitKey: 'C22-L', now })
    assert.equal(r.drop, true, String(now))
    assert.deepEqual(r.declined, { key: 'S31-N', lastSeen: now })
    d = r.declined
  }
})

test('out of sight for the quiet time, it asks again', () => {
  const r = declinedScan('S31-N', { declined: no, visitKey: 'C22-L', now: 100_000 + DECLINE_QUIET_MS })
  assert.deepEqual(r, { drop: false, declined: null })
  assert.equal(declinedScan('S31-N', { declined: no, visitKey: 'C22-L', now: 100_000 + DECLINE_QUIET_MS - 1 }).drop, true)
  assert.equal(DECLINE_QUIET_MS, 15_000)
})

test("a third label ends the quiet; the visitor's own label changes nothing", () => {
  assert.deepEqual(declinedScan('W11-H', { declined: no, visitKey: 'C22-L', now: 101_000 }), { drop: false, declined: null })
  assert.deepEqual(declinedScan('C22-L', { declined: no, visitKey: 'C22-L', now: 101_000 }), { drop: false, declined: no })
  assert.deepEqual(declinedScan('S31-N', { declined: null, visitKey: 'C22-L', now: 101_000 }), { drop: false, declined: null })
})

// gateScan: every rule in one place, with the reason the staff panel shows
const open = { screen: 'idle', lastKey: null as string | null, idleSince: null as number | null, now: 100_000, staffOpen: false, declined: null, sight: NO_SIGHT }

test('gateScan: a label on idle goes through', () => {
  assert.deepEqual(gateScan('C21-S', open), { drop: null, declined: null })
})

test('gateScan: while the staff panel is open a read is only shown, never dispatched', () => {
  assert.deepEqual(gateScan('C21-S', { ...open, staffOpen: true }), { drop: 'staff', declined: null })
  assert.deepEqual(gateScan('C21-S', { ...open, screen: 'tabs', lastKey: 'C22-L', staffOpen: true }), { drop: 'staff', declined: null })
})

test('gateScan: the label that just ended, still in view, names its reason; away, it goes through', () => {
  const inView = watch(NO_SIGHT, [[99_500, 'C21-S']])
  assert.equal(gateScan('C21-S', { ...open, lastKey: 'C21-S', idleSince: 99_000, sight: inView }).drop, 'cooldown')
  assert.equal(gateScan('C21-S', { ...open, lastKey: 'C21-S', idleSince: 99_000, sight: inView, now: 99_000 + SCAN_COOLDOWN_MS }).drop, null)
  const away = watch(inView, every(99_600, 101_200, 120, ''))
  assert.equal(gateScan('C21-S', { ...open, lastKey: 'C21-S', idleSince: 99_000, sight: away, now: 101_200 }).drop, null)
})

test('gateScan: a declined label stays quiet and keeps being seen, also while the panel is open', () => {
  const d = { key: 'W13-L', lastSeen: 99_000 }
  assert.deepEqual(gateScan('W13-L', { ...open, screen: 'tabs', lastKey: 'C21-S', declined: d }), { drop: 'declined', declined: { key: 'W13-L', lastSeen: 100_000 } })
  assert.deepEqual(gateScan('W13-L', { ...open, screen: 'tabs', lastKey: 'C21-S', declined: d, staffOpen: true }), { drop: 'declined', declined: { key: 'W13-L', lastSeen: 100_000 } })
  // a third label ends the quiet even when it is itself dropped for the open panel
  assert.deepEqual(gateScan('S31-S', { ...open, screen: 'tabs', lastKey: 'C21-S', declined: d, staffOpen: true }), { drop: 'staff', declined: null })
})
