// The iPad's pen-drawn strand: src/booth/look.ts's drawing rules, taking the strand to draw (each curl has its own,
// see strandFor). Pure, so the screens and the tests share them.
import type { CurlKey } from '../../booth/result.ts'
import type { StrandArt, StrandName } from '../art.generated.ts'

// timeCut, penEase and glideMs are the booth's (tests/ipadArt.test.ts checks they match). They live here because
// importing src/booth/look.ts would also bundle the booth's own art.generated.ts.

/**
 * The loop being drawn is shown wherever its draw time has passed. strand-time/<strand>/NN.png holds, for every ink
 * pixel of loop NN, the index of the line point it belongs to (grey = index / 255); this is the per-channel transfer
 * (feComponentTransfer, linear) that turns it into the mask: 1 up to the pen, 0 after it, with a soft edge 0.6 of a
 * line point wide straight across the stroke.
 */
export function timeCut(at: number): { slope: number; intercept: number } {
  const soft = 0.6
  return { slope: -255 / soft, intercept: at / soft + 0.5 }
}

/** Pen speed: ease-out (quick start, gentle arrival). */
export const penEase = (x: number) => 1 - (1 - x) ** 3

/** How long the pen takes to draw `loops` loops (ms). */
export function glideMs(loops: number): number {
  return Math.min(2400, Math.max(450, 320 * loops))
}

const STRAND_OF: Record<CurlKey, StrandName> = { W: 'wavy', C: 'curly', S: 'spiral', Q: 'a', N: 'a' }

/** The strand a curl draws: long-wavy, long-curly, long-spiral; ? types (Q, N) draw long-a. */
export function strandFor(curl: CurlKey): StrandName {
  return STRAND_OF[curl]
}

export interface DrawState {
  /** Loops already drawn in full (shown exactly as drawn). */
  done: number
  /** The loop the pen is on, how many points of its line are drawn (upTo) and exactly where the pen is (at). */
  drawing: { loop: number; upTo: number; at: number } | null
  /** Where the plain straight part starts (artboard points); while a loop is drawn, where the pen's link lands. */
  front: number
}

/** The strand when `t` loops' worth have been drawn (0 = straight, s.loops.length = <prefix>-full). */
export function drawState(s: StrandArt, t: number): DrawState {
  const loops = s.loops.length
  const clamped = Math.min(loops, Math.max(0, t))
  const done = Math.floor(clamped)
  if (done >= loops) return { done: loops, drawing: null, front: s.loops[loops - 1].x1 }
  const start = done === 0 ? s.loops[0].x0 : s.loops[done - 1].x1
  const line = s.draw[done].line
  const at = (line.length / 5) * (clamped - done)
  const upTo = Math.round(at)
  if (upTo <= 0) return { done, drawing: null, front: start }
  return { done, drawing: { loop: done, upTo, at }, front: penLink(s, done, upTo).front }
}

/**
 * The link from the pen to the straight part, as in the booth: the line leaves the pen tip and bends down to land
 * on the straight part ahead, at its height and thickness, so the strand reads as one line while a loop is being
 * drawn. It starts just behind the pen, inside what is drawn, no wider than the stroke there or 1.3 × the line,
 * and tapers to the line; it lands further ahead the higher the pen is, and never moves back toward the pen. The
 * loop art is untouched; the page hides the link inside the loop's hole (s.draw[i].hole) so it never crosses it.
 */
export function penLink(s: StrandArt, loop: number, upTo: number): { d: string; front: number; landing: [number, number] } {
  const barMid = (s.bar.y0 + s.bar.y1) / 2
  const barW = s.bar.y1 - s.bar.y0
  const line = s.draw[loop].line
  const i = Math.max(0, upTo - 1)
  let front = -Infinity
  for (let j = 0; j <= i; j++) front = Math.max(front, line[j * 5] + 14 + 1.1 * Math.abs(line[j * 5 + 1] - barMid))
  front = Math.min(front, s.bar.x1)
  // start a few points behind the pen, inside what is already drawn, no wider than the stroke there
  const s0 = Math.max(0, i - 3)
  const P = [line[s0 * 5], line[s0 * 5 + 1]]
  const r0 = Math.min(line[s0 * 5 + 2], line[s0 * 5 + 3], (barW / 2) * 1.3)
  let tx = Math.cos(line[i * 5 + 4]) + 1.2 // lean the way the line runs (to the right), as the video's track does
  let ty = Math.sin(line[i * 5 + 4])
  const tn = Math.hypot(tx, ty) || 1
  tx /= tn
  ty /= tn
  const Q = [front, barMid]
  const reach = Math.hypot(Q[0] - P[0], Q[1] - P[1]) * 0.45
  const c1 = [P[0] + tx * reach, P[1] + ty * reach]
  const c2 = [Q[0] - reach, Q[1]]
  const left: string[] = [], right: string[] = []
  const N = 24
  for (let k = 0; k <= N; k++) {
    const u = k / N, m = 1 - u
    const x = m * m * m * P[0] + 3 * m * m * u * c1[0] + 3 * m * u * u * c2[0] + u * u * u * Q[0]
    const y = m * m * m * P[1] + 3 * m * m * u * c1[1] + 3 * m * u * u * c2[1] + u * u * u * Q[1]
    const dx = 3 * m * m * (c1[0] - P[0]) + 6 * m * u * (c2[0] - c1[0]) + 3 * u * u * (Q[0] - c2[0])
    const dy = 3 * m * m * (c1[1] - P[1]) + 6 * m * u * (c2[1] - c1[1]) + 3 * u * u * (Q[1] - c2[1])
    const dl = Math.hypot(dx, dy) || 1
    const e = u * u * (3 - 2 * u)
    const hw = r0 * (1 - e) + (barW / 2) * e
    const nx = -dy / dl, ny = dx / dl
    left.push(`${(x + nx * hw).toFixed(2)} ${(y + ny * hw).toFixed(2)}`)
    right.push(`${(x - nx * hw).toFixed(2)} ${(y - ny * hw).toFixed(2)}`)
  }
  return { d: `M${[...left, ...right.reverse()].join(' L')} Z`, front, landing: [front, barMid] }
}

/**
 * Whether a strand's pen uses the booth's link (penLink, kept out of the loop's hole) rather than strokeLink, which is
 * curly's only. long-a keeps the booth tester's pen (pinned by tests/ipadArt.test.ts). So does spiral: its pen runs
 * back up the coil, away from the straight part, where a link as wide as the stroke would turn round in a wide bulge.
 * And so does wavy: there the stroke carried on up the rising wave in a round hump above the straight part.
 */
export function boothPen(name: StrandName): boolean {
  return name !== 'curly'
}

/**
 * The link from the pen to the straight part for curly (only): the stroke itself carries on past the pen.
 * It starts a point behind the pen, straight across the drawn part's leading edge from where that edge ends on one
 * side to where it ends on the other (s.draw[i].edge, read off the draw-time map: the edge leans where the stroke
 * turns or meets itself), and leaves square to it, so the drawn part flows into it with no notch, spike or corner.
 * It then narrows to the straight part's thickness and bends down to land on it at `front` (drawState), heading
 * along it. It never dips below the straight part, and stays narrower than its own bend on the inside so its
 * outline never folds over. Nothing round: it only narrows.
 */
export function strokeLink(s: StrandArt, loop: number, at: number, front: number): { d: string } {
  const { line, edge } = s.draw[loop]
  const n = line.length / 5
  const barMid = (s.bar.y0 + s.bar.y1) / 2
  const hw1 = (s.bar.y1 - s.bar.y0) / 2
  // one point behind the pen: timeCut shows every point up to at - 0.3 in full
  const f = Math.min(n - 1, Math.max(0, at - 1))
  const j = Math.min(n - 2, Math.floor(f))
  const w = f - j
  // where the leading edge ends on the left and on the right (from the map; else straight across the stroke)
  const ends = (k: number): number[] => {
    if (edge) return edge.slice(k * 4, k * 4 + 4)
    const [x, y, l, r, a] = line.slice(k * 5, k * 5 + 5)
    const nx = -Math.sin(a), ny = Math.cos(a)
    return [x + nx * (l + 0.25), y + ny * (l + 0.25), x - nx * (r + 0.25), y - ny * (r + 0.25)]
  }
  const endsAt = (g: number): number[] => {
    const k = Math.min(n - 2, Math.floor(g)), v = g - k
    const e0 = ends(k), e1 = ends(k + 1)
    return e0.map((x, i) => x * (1 - v) + e1[i] * v)
  }
  const [lx, ly, rx, ry] = endsAt(f)
  const P = [(lx + rx) / 2, (ly + ry) / 2]
  // leave the way the stroke runs (left is the normal (-ty, tx))
  let tx = Math.cos(line[j * 5 + 4]) * (1 - w) + Math.cos(line[(j + 1) * 5 + 4]) * w
  let ty = Math.sin(line[j * 5 + 4]) * (1 - w) + Math.sin(line[(j + 1) * 5 + 4]) * w
  const tn = Math.hypot(tx, ty) || 1
  tx /= tn
  ty /= tn
  // the edge's ends from the middle of it, across (b) and along (a) the way the stroke runs: where the edge leans,
  // one end sits ahead of the other
  const al = (lx - P[0]) * tx + (ly - P[1]) * ty, bl = -(lx - P[0]) * ty + (ly - P[1]) * tx
  const ar = (rx - P[0]) * tx + (ry - P[1]) * ty, br = (rx - P[0]) * ty - (ry - P[1]) * tx
  const half = Math.max(bl, br)
  const Q = [Math.max(front, P[0]), barMid]
  const D = Math.hypot(Q[0] - P[0], Q[1] - P[1])
  // leave along the stroke; heading down, only as far as keeps the link above the straight part
  let a = 0.45 * D
  if (ty > 1e-6) a = Math.min(a, (Math.max(P[1], barMid) - P[1]) / ty)
  a = Math.max(a, 0.12 * D)
  const c1 = [P[0] + tx * a, P[1] + ty * a]
  const c2 = [Q[0] - 0.45 * D, Q[1]]
  const N = 32
  const pts: number[][] = []
  let len = 0
  for (let k = 0; k <= N; k++) {
    const u = k / N, m = 1 - u
    const x = m * m * m * P[0] + 3 * m * m * u * c1[0] + 3 * m * u * u * c2[0] + u * u * u * Q[0]
    const y = m * m * m * P[1] + 3 * m * m * u * c1[1] + 3 * m * u * u * c2[1] + u * u * u * Q[1]
    const dx = 3 * m * m * (c1[0] - P[0]) + 6 * m * u * (c2[0] - c1[0]) + 3 * u * u * (Q[0] - c2[0])
    const dy = 3 * m * m * (c1[1] - P[1]) + 6 * m * u * (c2[1] - c1[1]) + 3 * u * u * (Q[1] - c2[1])
    const ddx = 6 * m * (c2[0] - 2 * c1[0] + P[0]) + 6 * u * (Q[0] - 2 * c2[0] + c1[0])
    const ddy = 6 * m * (c2[1] - 2 * c1[1] + P[1]) + 6 * u * (Q[1] - 2 * c2[1] + c1[1])
    if (k) len += Math.hypot(x - pts[k - 1][0], y - pts[k - 1][1])
    const v = Math.hypot(dx, dy) || 1
    pts.push([x, y, dx / v, dy / v, (dx * ddy - dy * ddx) / (v * v * v), len])
  }
  // narrow from the edge to the straight part's thickness, smoothly at both ends, over a little more than the
  // difference (and long enough that a leaning edge's forward end never folds back)
  const taper = Math.min(Math.max(4, 0.9 * (half - hw1) + 3, 1.6 * Math.max(Math.abs(al), Math.abs(ar))), 0.7 * len || 1)
  // a tail back along the edge's ends (which lie on the outline), so the link's own anti-aliased start sits well
  // inside what is drawn: WebKit's mask edge is softer and showed it there as a faint line across the stroke, and
  // where the edge bows back (the lip of the hole) a shorter tail left a pinhole where the two soft edges touched
  const left: string[] = [], right: string[] = []
  for (const d of [3, 2.25, 1.5, 0.75]) {
    const [tlx, tly, trx, try_] = endsAt(Math.max(0, f - d))
    left.push(`${tlx.toFixed(2)} ${tly.toFixed(2)}`)
    right.push(`${trx.toFixed(2)} ${try_.toFixed(2)}`)
  }
  for (const [x, y, ux, uy, curv, along] of pts) {
    const q = Math.min(1, along / taper)
    const g = 1 - q * q * (3 - 2 * q)
    let hl = hw1 + (bl - hw1) * g
    let hr = hw1 + (br - hw1) * g
    // on the inside of a bend, never wider than the bend's radius
    if (curv > 1e-6) hl = Math.min(hl, 0.9 / curv)
    if (curv < -1e-6) hr = Math.min(hr, 0.9 / -curv)
    const fl = al * g, fr = ar * g
    left.push(`${(x + ux * fl - uy * hl).toFixed(2)} ${(y + uy * fl + ux * hl).toFixed(2)}`)
    right.push(`${(x + ux * fr + uy * hr).toFixed(2)} ${(y + uy * fr - ux * hr).toFixed(2)}`)
  }
  return { d: `M${[...left, ...right.reverse()].join(' L')} Z` }
}
