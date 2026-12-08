import { useEffect, useRef, useState } from 'react'
import type { CurlKey } from '../../booth/result.ts'
import { STRANDS } from '../art.generated.ts'
import { CurlStrand } from '../strand/CurlStrand.tsx'
import { strandFor } from '../strand/look.ts'
import { BLEED_FROM, bleed } from './bleed.ts'
import { hermite, loopGlideMs, loopShare, STRAND_LOOPS } from './loops.ts'

/** A curl's strand loops (loops.ts): all of them, and the whole ones that show in the bled row. */
export const strandLoops = (curl: CurlKey) => STRAND_LOOPS[strandFor(curl)]

/** While a list is scrolled (`track`), the strand follows it this closely: it closes 63 % of the gap in this time. */
const FOLLOW_MS = 70

/**
 * The strand's one animation (owner, 12/06 round 13: two stacked ones made it run backwards on the iPad): CurlStrand
 * draws exactly what this gives it (direct). It glides to `target` (in loops) and comes to rest exactly on it (loops.ts,
 * hermite): ease-in-out over 500–700 ms from rest, keeping its speed when the target changes mid-glide. `track` follows
 * a moving target closely instead (a list being scrolled), never overshooting it. Reduced motion jumps.
 *
 * The time into a glide never goes below 0 and a frame never moves it back past where it was (a frame's timestamp can
 * be earlier than the moment the glide started), so going on, the drawn length only grows.
 */
function useLoopGlide(target: number, track: boolean): number {
  const [value, setValue] = useState(target)
  const now = useRef({ p: target, v: 0 })
  useEffect(() => {
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) {
      now.current = { p: target, v: 0 }
      setValue(target)
      return
    }
    const { p: p0, v: v0 } = now.current
    if (p0 === target && v0 === 0) return
    const start = performance.now()
    let last = start
    let raf = 0
    const ms = loopGlideMs(target - p0)
    const step = (t: number) => {
      const at = Math.max(0, t - start)
      let next: { p: number; v: number }
      if (track) {
        // follow: an exponential approach, from where it is toward the target, never past it
        const dt = Math.max(0, t - last)
        last = Math.max(last, t)
        const p = now.current.p + (target - now.current.p) * (1 - Math.exp(-dt / FOLLOW_MS))
        next = Math.abs(target - p) < 1e-4 ? { p: target, v: 0 } : { p, v: dt > 0 ? (p - now.current.p) / dt : now.current.v }
      } else next = at >= ms ? { p: target, v: 0 } : hermite(p0, v0, target, ms, at)
      // always between where it is and the target: never back, never past
      const cur = now.current.p
      const kept = Math.min(Math.max(cur, target), Math.max(Math.min(cur, target), next.p))
      if (kept !== next.p) next = { p: kept, v: 0 }
      now.current = next
      setValue(next.p)
      if (next.p !== target || (!track && at < ms)) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, track])
  return value
}

/**
 * The curl's progress strand across the whole row with both ends off its edges (bleed.ts): the Recipe screen's and the
 * Steps pager's (owner, 12/06 round 10). The row is the screen's width; its height is the strand's at that scale, and
 * the loops' dips hang below its bottom, so the straight run's bottom is the row's (vertical margins are shares of the
 * width, as the drawing's sizes are). `loops` is how many loops' worth to draw; whole numbers are where it rests
 * (owner, 12/06 round 11).
 */
export function BleedStrand({
  curl,
  loops,
  track = false,
  className,
  'data-testid': testid,
}: {
  curl: CurlKey
  loops: number
  track?: boolean
  className?: string
  'data-testid'?: string
}) {
  const name = strandFor(curl)
  const b = bleed(STRANDS[name], BLEED_FROM[name])
  const value = useLoopGlide(loops, track)
  return (
    <div className={`overflow-hidden ${className ?? ''}`} style={{ marginBottom: `${-b.drop * 100}%` }} data-testid={testid} data-target={loops}>
      <div style={{ width: `${b.width * 100}%`, marginLeft: `${b.left * 100}%` }}>
        <CurlStrand curl={curl} progress={loopShare(value, STRAND_LOOPS[name].total)} direct className="block h-auto w-full text-burgundy" />
      </div>
    </div>
  )
}
