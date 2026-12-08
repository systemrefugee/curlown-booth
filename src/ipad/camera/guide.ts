// The idle screen's guidance line (owner, 12/06): there is no laser to aim with, so while a visitor holds a label up the
// line under the buttons says what the camera makes of it. Pure: CameraLayer feeds it every decoded frame and the
// gate's decisions, with the clock; Idle shows CUE_TEXT[cue].
//
// The size bands are pixels per QR module in the decoded frame (the label QR is version 3: 29 modules, 9.8 mm). On the
// real iPad (the camera spike, 720x1280 portrait) this QR read at 8.6–14.9 px a module and was seen but not read at
// 1.9–3.7 (zoom 1); 1440x1920 at zoom 1 read it now and then at about 3. On the synthetic size–zoom matrix (zoom 4,
// blur and noise like the spike's frames) it read from 4 to 20, and above that it no longer fits the frame: a QR cut
// off by the frame's edge is not found at all. So: under 6 is too far, 15 and up (or touching the edge) too close, and
// in between it reads within a second or two (the spike: 0.6–2 s). Each band has some hysteresis (CLOSER_OUT,
// FARTHER_OUT), every message stays at least HOLD_MS, and the line leaves the base prompt only on a second sighting.
import type { LabelKey } from '../../booth/result.ts'

export type Cue = 'base' | 'closer' | 'farther' | 'wait' | 'again' | 'reading'

export const CUE_TEXT: Record<Cue, string> = {
  base: '라벨 QR을 아래 카메라에 대 주세요 ↓',
  closer: '조금 더 가까이 대 주세요.',
  farther: '조금 더 멀리 대 주세요.',
  wait: '조금만 기다려 주세요.',
  // the label whose visit just ended, still held up: it reads again once it has been away a moment (scanGate.ts)
  again: '잠깐 뗐다가 다시 대 주세요.',
  reading: '코드를 읽고 있어요.',
}

/** On idle, a label read shows "코드를 읽고 있어요." this long before its visit opens (owner, 12/06: at most ~300 ms). */
export const READ_DELAY_MS = 300

/** Too far below this many px a module; once there, until CLOSER_OUT. */
export const CLOSER_IN = 6
export const CLOSER_OUT = 7
/** Too close from this many px a module; once there, until below FARTHER_OUT. */
export const FARTHER_IN = 15
export const FARTHER_OUT = 13
/** A corner this close to the frame's edge (px) means the QR is cut off. */
export const EDGE_PX = 2
/** A QR smaller than this (px a side) or this much out of square is not a label (a stray pattern). */
const MIN_SIDE = 24
const MAX_SKEW = 1.6
/** Every message stays at least this long. */
export const HOLD_MS = 800
/** The base prompt gives way only to a second sighting within this. */
export const ENTER_MS = 600
/** Nothing in view this long: back to the base prompt. */
export const LOST_MS = 1500
/** A QR last seen big that is gone this long was most likely pushed past the frame's edges: "멀리". */
export const VANISH_MS = 300
/** ...and that is said until this long after it was last seen. */
export const NEAR_LOST_MS = 2500

export type Pt = { x: number; y: number }

/** One symbol zxing found in a decoded frame: read (valid) or only seen, where, and its version ('' unknown). */
export interface Found {
  valid: boolean
  key: LabelKey | null
  pts: readonly Pt[] | null
  version: string
}

/** One decoded frame: its size and what was found in it. */
export interface Frame {
  w: number
  h: number
  found: readonly Found[]
}

/**
 * A label-sized QR in the frame: pixels per module, and its corners' least distance to the frame's edge (px). `sure`:
 * its version is known (read, or its format decoded), so the module count and the size are right. A QR found with an
 * unreadable format (zxing's FormatError, version unknown) is often a part of the real one, a finder pattern or two
 * (the fake camera's thumb-covered QR at 9 px a module came back as 5.3 every other frame): it tells that a QR is
 * there, not how big.
 */
export interface Spot {
  ppm: number
  edge: number
  valid: boolean
  sure: boolean
}

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y)

/** The QR's size and place from zxing's corner points; null for anything that cannot be a label QR. */
export function spot(pts: readonly Pt[], w: number, h: number, version: string, valid: boolean): Spot | null {
  if (pts.length !== 4 || (version !== '' && !/^\d+$/.test(version))) return null // Micro QR, rMQR: never a label
  const sides = pts.map((p, i) => dist(p, pts[(i + 1) % 4]))
  const lo = Math.min(...sides)
  const hi = Math.max(...sides)
  if (lo < MIN_SIDE || hi > MAX_SKEW * lo) return null
  const modules = version === '' ? 29 : 17 + 4 * Number(version)
  const side = sides.reduce((a, b) => a + b, 0) / 4
  const edge = Math.min(...pts.map((p) => Math.min(p.x, p.y, w - p.x, h - p.y)))
  return { ppm: side / modules, edge, valid, sure: valid || version !== '' }
}

/** The label QRs in a frame: read labels and unread QRs. A QR that reads but is not a label is not coached. */
export function spots(f: Frame): Spot[] {
  const out: Spot[] = []
  for (const x of f.found) {
    if (!x.pts || (x.valid && !x.key)) continue
    const s = spot(x.pts, f.w, f.h, x.version, x.valid)
    if (s) out.push(s)
  }
  return out
}

/** The one to coach: a read label first, then one of known size, then the biggest. */
export function best(list: readonly Spot[]): Spot | null {
  const rank = (s: Spot) => (s.valid ? 2 : s.sure ? 1 : 0)
  let b: Spot | null = null
  for (const s of list) if (!b || rank(s) > rank(b) || (rank(s) === rank(b) && s.ppm > b.ppm)) b = s
  return b
}

/** Too far, too close or in range, with `shown` for the hysteresis. A QR of unknown size changes no size message. */
export function sizeCue(s: Spot, shown: Cue): 'closer' | 'farther' | 'wait' {
  if (!s.sure) return s.edge <= EDGE_PX ? 'farther' : shown === 'closer' || shown === 'farther' ? shown : 'wait'
  if (s.ppm < (shown === 'closer' ? CLOSER_OUT : CLOSER_IN)) return 'closer'
  if (s.ppm >= (shown === 'farther' ? FARTHER_OUT : FARTHER_IN)) return 'farther'
  // cut off by the frame: farther back it fits (and moves toward the middle of the view)
  if (s.edge <= EDGE_PX) return 'farther'
  return 'wait'
}

export interface Guide {
  cue: Cue
  /** When the cue was set. */
  at: number
  /** The last frame with a label QR in it. */
  seenAt: number | null
  /** That QR was big (FARTHER_OUT and up) or cut off. */
  big: boolean
}

export const GUIDE0: Guide = { cue: 'base', at: 0, seenAt: null, big: false }

export type GuideEvent =
  /** a decoded frame: the label QRs in it (spots()), none when it showed nothing */
  | { type: 'frame'; spots: readonly Spot[] }
  /** time passing with no frame (a stalled camera must not leave a message up) */
  | { type: 'tick' }
  /** the gate dropped the label that just ended: it is still held up (scanGate.ts) */
  | { type: 'again' }
  /** a label read that starts a visit */
  | { type: 'reading' }

export function guide(g: Guide, e: GuideEvent, now: number): Guide {
  if (g.cue === 'reading') return g // the visit starts in a moment; nothing replaces it
  switch (e.type) {
    case 'reading':
      return { ...g, cue: 'reading', at: now, seenAt: now }
    case 'again':
      return { ...g, cue: 'again', at: g.cue === 'again' ? g.at : now, seenAt: now }
    case 'tick':
      return lost(g, now)
    case 'frame': {
      const s = best(e.spots)
      if (!s) return lost(g, now)
      const seen: Guide = { ...g, seenAt: now, big: s.ppm >= FARTHER_OUT || s.edge <= EDGE_PX }
      if (g.cue === 'again') return seen // until the label goes away (or another one reads)
      const next = sizeCue(s, g.cue)
      if (g.cue === 'base') return g.seenAt !== null && now - g.seenAt <= ENTER_MS ? { ...seen, cue: next, at: now } : seen
      return next === g.cue || now - g.at < HOLD_MS ? seen : { ...seen, cue: next, at: now }
    }
  }
}

/** Nothing label-like in this frame (or no frame). */
function lost(g: Guide, now: number): Guide {
  if (g.cue === 'base' || g.seenAt === null) return g
  const gone = now - g.seenAt
  if (g.big && g.cue !== 'again' && gone < NEAR_LOST_MS) {
    // last seen big, now nothing: most likely too close, cut off by the frame's edges
    if (g.cue !== 'farther' && gone >= VANISH_MS && now - g.at >= HOLD_MS) return { ...g, cue: 'farther', at: now }
    return g
  }
  if (gone < LOST_MS) return g
  return { ...GUIDE0, at: now }
}
