// The progress strand bled off both edges of the screen (owner, 12/06 round 10: "끝부분 안보이도록", as the 첫레시피
// file has it): the row shows the strand from just past its tail's flick to just before its hook, so neither end is
// ever on screen. The loops keep drawing in from the left; the very end of the last loop may fall off the right edge.
import type { StrandArt, StrandName } from '../art.generated.ts'

/**
 * Where each strand is cut on the left, in its own units (art.generated.ts), read off the drawings: past the tail's
 * flick, so the screen's edge cuts the tail's straight run and the first curl starts right at it.
 */
export const BLEED_FROM: Record<StrandName, number> = { a: 130, wavy: 100, curly: 105, spiral: 120 }
/** How far before the hook (it starts where the straight run ends, bar.x1) the right edge cuts. */
export const BLEED_HOOK = 2

/**
 * The strand's drawing as shares of the row's width: how wide it is, where its left side sits (negative: off the left),
 * and how far the loops dip below the straight run (so the run's bottom can sit on the row's).
 */
export function bleed(s: StrandArt, from: number): { width: number; left: number; drop: number } {
  const [bx, by, bw, bh] = s.box
  const span = s.bar.x1 - BLEED_HOOK - from
  return { width: bw / span, left: (bx - from) / span, drop: (by + bh - s.bar.y1) / span }
}
