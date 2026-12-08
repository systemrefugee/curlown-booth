// The progress strand comes to rest on whole loops (owner, 12/06 round 11: "각 단계별로 마무리될 때는 완전한 고리 하나가
// 다 돌아간 상태"), and moves between them smoothly.
//
// CurlStrand draws `progress × loops` loops' worth (strand/look.ts, drawState): k loops' worth is exactly loop k closed,
// with the pen gone and the straight run from its end. So the loop ends are the whole numbers 0…loops. Of those, the
// ones a strand can rest on are the loops whose ink ends left of the bled row's right edge (bleed.ts): the strands'
// last loop runs into the hook, which is off screen, so its end never shows.
import { STRANDS, type StrandArt, type StrandName } from '../art.generated.ts'
import { BLEED_HOOK } from './bleed.ts'

/**
 * A hair past a loop's close, in loops: there the loop is whole and the pen (its link to the run) is gone, whatever
 * the float rounding in CurlStrand's glide. drawState only starts the next loop's pen past 1/(2 × its points) ≈ 0.004.
 */
export const LOOP_EPS = 1e-6

/** CurlStrand's progress for `loops` loops' worth of a strand with `total` loops (a whole number rests on that loop). */
export const loopShare = (loops: number, total: number) => Math.min(1, Math.max(0, (loops + LOOP_EPS) / total))

/** The rightmost x a path reaches (its points and handles: never short of the ink). */
function maxX(d: string): number {
  const n = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number)
  let m = -Infinity
  for (let i = 0; i < n.length; i += 2) m = Math.max(m, n[i])
  return m
}

/** How many whole loops show in the bled row: every loop up to the first whose ink reaches past the right edge. */
export function visibleLoops(s: StrandArt): number {
  const edge = s.bar.x1 - BLEED_HOOK
  const k = s.loops.findIndex((l) => maxX(l.d) > edge)
  return k === -1 ? s.loops.length : k
}

/** Each strand's loops: all of them, and the ones that can be rested on (precomputed from the paths). */
export const STRAND_LOOPS: Record<StrandName, { total: number; visible: number }> = Object.fromEntries(
  (Object.entries(STRANDS) as [StrandName, StrandArt][]).map(([name, s]) => [name, { total: s.loops.length, visible: visibleLoops(s) }]),
) as Record<StrandName, { total: number; visible: number }>

/**
 * The whole loops step `i` (from 0) of `n` rests on: the visible loops shared out evenly, rounded, so the last step
 * has them all and each step at least one more than the one before when there are as many loops as steps. With fewer
 * loops than steps, neighbouring steps share a loop (it never goes back).
 */
export function stepLoops(i: number, n: number, visible: number): number {
  if (n <= 0) return 0
  return Math.round((visible * (Math.min(n - 1, Math.max(0, i)) + 1)) / n)
}

/** The nearest whole loop a reading position (in loops) settles on, within the visible ones. */
export const nearestLoop = (loops: number, visible: number) => Math.min(visible, Math.max(0, Math.round(loops)))

/** How long a glide over `loops` loops takes: 500 ms for a loop, up to 700 ms for four or more. */
export function loopGlideMs(loops: number): number {
  return Math.round(Math.min(700, 500 + 67 * Math.max(0, Math.abs(loops) - 1)))
}

/**
 * Where a glide is `t` ms into `ms`, from p0 (moving at v0 loops per ms) to p1 (arriving at rest): a cubic Hermite
 * curve. Started from rest it is the smooth ease-in-out 3u² − 2u³; started mid-glide (a fast 다음 or 이전) it keeps the
 * strand's speed, so a new target never jolts it.
 */
export function hermite(p0: number, v0: number, p1: number, ms: number, t: number): { p: number; v: number } {
  const u = Math.min(1, Math.max(0, t / ms))
  const u2 = u * u
  const u3 = u2 * u
  const p = (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * ms * v0 + (-2 * u3 + 3 * u2) * p1
  const v = ((6 * u2 - 6 * u) * p0 + (3 * u2 - 4 * u + 1) * ms * v0 + (-6 * u2 + 6 * u) * p1) / ms
  return { p, v }
}
