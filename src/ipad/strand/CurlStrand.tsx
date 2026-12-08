// The curl's strand drawn by a pen, as in the booth tester (src/booth/Art.tsx): long-a-half's straight run from the
// curls to the hook, with the strand's loops drawn in from the left. Loops at rest are the designer's paths,
// untouched. The loop being drawn is the same path shown wherever its draw time (strand-time/<strand>/NN.png) has
// passed, so its thick and thin parts never change; it is painted on a canvas over the svg (pen.ts; owner, 12/06
// round 15: as an SVG mask fed by an feImage filter it never showed on the iPad). A link leaves the pen and bends down
// onto the straight part ahead, so the strand reads as one line throughout: for curly the stroke itself carries on
// from the drawn part's leading edge (strokeLink, curly only); the other strands keep the booth's link.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CurlKey } from '../../booth/result.ts'
import { STRANDS, STRAND_TIME, type StrandName } from '../art.generated.ts'
import { boothPen, drawState, glideMs, penEase, penLink, strandFor, strokeLink } from './look.ts'
import { PenCanvas, timeMap, type PenFrame, type TimeMap } from './pen.ts'

// one draw-time map per loop, per strand folder (scripts/ipad/extract_art.py)
const TIME_URL: Record<string, string[]> = {}
for (const [file, url] of Object.entries(import.meta.glob<string>('../strand-time/*/*.png', { eager: true, query: '?url', import: 'default' }))
  .sort(([a], [b]) => a.localeCompare(b))) {
  const dir = file.split('/').at(-2)!
  ;(TIME_URL[dir] ??= []).push(url)
}

/**
 * Glides `value` (a share of the strand) to `target` like a pen, ~0.32 s per loop, easing out; at once when motion is
 * reduced, or when `direct` (the caller animates the progress itself: BleedStrand, owner 12/06 round 13).
 *
 * The time into the glide is never below 0 (round 13): a frame's time (requestAnimationFrame's timestamp, the display's
 * frame start, as on the 120 Hz iPad) can be earlier than the performance.now() the glide started at, and eased below 0
 * the pen ran backwards, un-drawing the loop just finished; restarted every frame, it kept running back.
 */
function useGlide(target: number, loops: number, direct: boolean): number {
  const [value, setValue] = useState(target)
  const from = useRef(target)
  const current = useRef(target)
  useEffect(() => {
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce || direct) {
      current.current = target
      setValue(target)
      return
    }
    from.current = current.current
    const duration = glideMs(Math.abs(target - from.current) * loops)
    const start = performance.now()
    let raf = 0
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / duration))
      current.current = from.current + (target - from.current) * penEase(p)
      setValue(current.current)
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, loops, direct])
  return direct ? target : value
}

/**
 * The strand's draw-time maps, decoded (pen.ts, timeMap), ahead of the pen. Re-renders as each arrives, so a loop drawn
 * from left to right meanwhile (no map yet) is drawn from its map from then on.
 */
function useTimeMaps(name: StrandName): (TimeMap | undefined)[] {
  const urls = TIME_URL[STRAND_TIME[name]] ?? NO_URLS
  const [, arrived] = useState(0)
  useEffect(() => {
    let on = true
    for (const url of urls) timeMap(url, () => on && arrived((n) => n + 1))
    return () => {
      on = false
    }
  }, [urls])
  return urls.map((url) => timeMap(url))
}
const NO_URLS: string[] = []

/**
 * The canvas over the svg that shows the loop being drawn (pen.ts). Told the svg's layout size (a transform on the way,
 * such as the steps pager's pop or drag, changes nothing), it lays itself on whole pixels where the svg's drawing lands
 * (penPlace), so a finished loop stays in the same device pixels when the svg takes it over; drawn in a layout effect, so the frame
 * that hands a loop over to the svg (done goes up) shows the finished path and no longer the canvas's: never both or
 * neither.
 */
function usePenCanvas(svg: React.RefObject<SVGSVGElement | null>, canvas: React.RefObject<HTMLCanvasElement | null>, frame: PenFrame | null) {
  const pen = useRef<PenCanvas | null>(null)
  useLayoutEffect(() => {
    const s = svg.current
    const c = canvas.current
    if (!s || !c) return
    const p = new PenCanvas(c, s)
    pen.current = p
    const cs = getComputedStyle(s)
    p.size(parseFloat(cs.width) || 0, parseFloat(cs.height) || 0)
    const ro = new ResizeObserver(([e]) => p.size(e.contentRect.width, e.contentRect.height))
    ro.observe(s)
    return () => {
      ro.disconnect()
      pen.current = null
    }
  }, [svg, canvas])
  useLayoutEffect(() => {
    pen.current?.draw(frame)
  })
}

/**
 * The curl's strand (strandFor), drawn up to `progress` (0 = straight, 1 = every loop). `direct`: drawn exactly as given,
 * the caller animating it (one driver, never two stacked: BleedStrand). `className` sizes the strand's box: the svg
 * fills it, and the pen's canvas lies over the svg.
 */
export function CurlStrand({ curl, progress, direct = false, className }: { curl: CurlKey; progress: number; direct?: boolean; className?: string }) {
  const name = strandFor(curl)
  const s = STRANDS[name]
  const maps = useTimeMaps(name)
  const share = useGlide(Math.min(1, Math.max(0, progress)), s.loops.length, direct)
  const t = share * s.loops.length
  const { done, drawing, front } = drawState(s, t)
  const svg = useRef<SVGSVGElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  usePenCanvas(svg, canvas, drawing ? { s, name, loop: drawing.loop, at: drawing.at, map: maps[drawing.loop] } : null)
  const { bar } = s
  // the link from the pen to the straight part: the booth's (long-a, wavy and spiral, whose loops have no counter for
  // it to cross: tests/ipadArt.test.ts) or, for curly, the stroke carrying on (strokeLink)
  const link = drawing ? (boothPen(name) ? penLink(s, drawing.loop, drawing.upTo).d : strokeLink(s, drawing.loop, drawing.at, front).d) : null
  return (
    <div className={`relative ${className ?? ''}`}>
      <svg
        ref={svg}
        viewBox={s.box.join(' ')}
        className="block h-full w-full"
        role="img"
        aria-label="진행도"
        data-testid="curl-strand"
        data-strand={name}
        data-loops={Math.round(t * 100) / 100}
        data-done={done}
        data-pen={drawing ? drawing.loop : undefined}
      >
        {/* a hairline of the same colour closes the anti-aliasing seams where the drawn pieces meet */}
        <g fill="currentColor" stroke="currentColor" strokeWidth={0.8} strokeLinejoin="round">
          <path d={s.tail} />
          {front < bar.x1 && <rect x={front} y={bar.y0} width={bar.x1 - front} height={bar.y1 - bar.y0} />}
          {s.loops.slice(0, done).map((loop, i) => (
            <path key={i} d={loop.d} />
          ))}
          {link && <path d={link} data-testid="strand-link" />}
          <path d={s.hook} />
        </g>
      </svg>
      {/* the loop being drawn (pen.ts): plain pixels, no SVG filter or mask */}
      <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 h-full w-full" data-testid="strand-pen" />
    </div>
  )
}
