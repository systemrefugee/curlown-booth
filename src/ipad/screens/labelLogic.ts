// Pure helpers for the label, stamp picker and step screens (kept out of the components so they can be tested).
import type { StampKind, Stamps } from '../state.ts'

export const STAMP_KINDS: StampKind[] = ['BAL', 'POR', 'HP']

/**
 * Where the label's floating letters sit (owner, 12/06 round 17): `n` circles of `size` in a row `gap` apart, centred
 * over the slot's centre `cx` but kept between `left` and `right`, their bottoms `above` px over `top` (the slot's
 * title), the middle ones `lift` px higher, a shallow arc. Centres, in the screen's px.
 */
export function floatSpots(o: { n: number; cx: number; top: number; left: number; right: number; size: number; gap: number; above: number; lift: number }) {
  const step = o.size + o.gap
  const span = (o.n - 1) * step
  const first = Math.min(Math.max(o.cx - span / 2, o.left + o.size / 2), o.right - o.size / 2 - span)
  const base = o.top - o.above - o.size / 2
  const mid = (o.n - 1) / 2
  return Array.from({ length: o.n }, (_, i) => {
    const t = mid ? (i - mid) / mid : 0
    return { x: first + i * step, y: base - o.lift * (1 - t * t) }
  })
}

export function hasAnyStamp(s: Stamps): boolean {
  return STAMP_KINDS.some((k) => s[k] !== undefined)
}

/** Step paging: stays inside 0..count-1. */
export function pageStep(i: number, dir: 1 | -1, count: number): number {
  return Math.min(count - 1, Math.max(0, i + dir))
}

/** How far down a scroll list the visitor has read: 1 when everything already fits. */
export function readProgress(scrollTop: number, scrollHeight: number, clientHeight: number): number {
  const max = scrollHeight - clientHeight
  return max > 0 ? Math.min(1, Math.max(0, scrollTop / max)) : 1
}
