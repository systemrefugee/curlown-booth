// One trochoid generator draws every brand curl: x(θ) = pad + aθ − b(θ)·sinθ,
// y(θ) = cy − b(θ)·cosθ, with a = (W − 2·pad)/(2πN) for N loops. When b > a the
// curve doubles back on itself and forms loops; when b < a it is a gentle wave.

export interface Point {
  x: number
  y: number
}

const SAMPLES_PER_LOOP = 24

export interface TrochoidSpec {
  width: number
  pad: number
  cy: number
  loops: number
  /** Loop radius at a given θ, so a curl can unwind along its length. */
  radius: (theta: number) => number
}

function pointAt(spec: TrochoidSpec, theta: number): Point {
  const a = (spec.width - 2 * spec.pad) / (2 * Math.PI * spec.loops)
  const b = spec.radius(theta)
  return { x: spec.pad + a * theta - b * Math.sin(theta), y: spec.cy - b * Math.cos(theta) }
}

export function trochoid(spec: TrochoidSpec): Point[] {
  const count = spec.loops * SAMPLES_PER_LOOP
  const end = 2 * Math.PI * spec.loops
  return Array.from({ length: count + 1 }, (_, i) => pointAt(spec, (end * i) / count))
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/**
 * The progress curl comes back as it fills: 0 is a straight line, 1 is the
 * fully looped stroke. Loops ease in across one turn behind the head; ahead of
 * the head the line is still straight. The head runs from the start to the end.
 */
export function progressSplit(opts: {
  width: number
  pad: number
  cy: number
  loops: number
  radius: number
  progress: number
}): { done: Point[]; rest: Point[]; head: Point } {
  const end = 2 * Math.PI * opts.loops
  const p = Math.min(1, Math.max(0, opts.progress))
  // The easing band is one turn wide, centered on a point that starts a half
  // turn before the line and ends a half turn after it, so 0 and 1 are pure.
  const center = -Math.PI + p * (end + 2 * Math.PI)
  const spec: TrochoidSpec = {
    ...opts,
    radius: (theta) => opts.radius * (1 - smoothstep(center - Math.PI, center + Math.PI, theta)),
  }
  const thetaHead = Math.min(end, Math.max(0, center))
  const count = opts.loops * SAMPLES_PER_LOOP
  const thetas = Array.from({ length: count + 1 }, (_, i) => (end * i) / count)
  const head = pointAt(spec, thetaHead)
  const done = [...thetas.filter((t) => t < thetaHead).map((t) => pointAt(spec, t)), head]
  const rest = [head, ...thetas.filter((t) => t > thetaHead).map((t) => pointAt(spec, t))]
  return { done, rest, head }
}

/**
 * One fixed end of the stretchable heading underline: a ball terminal, one
 * loop, then a short straight run that meets the middle segment on the baseline.
 * The right end mirrors the left.
 */
export function underlineEnd(side: 'left' | 'right') {
  const width = 20
  const height = 18
  const baseline = 9
  const pad = 3
  const loop = trochoid({
    width: width - 2,
    pad,
    cy: baseline,
    loops: 1,
    radius: (theta) => 5 * (1 - smoothstep(Math.PI, 2 * Math.PI, theta)),
  })
  const points = [...loop, { x: width, y: baseline }]
  const placed = side === 'left' ? points : points.map((pt) => ({ x: width - pt.x, y: pt.y })).reverse()
  const ballAt = side === 'left' ? placed[0] : placed[placed.length - 1]
  return {
    width,
    height,
    baseline,
    d: toPath(placed),
    ball: { x: ballAt.x, y: ballAt.y },
    join: side === 'left' ? { x: width, y: baseline } : { x: 0, y: baseline },
  }
}

/** An Archimedean spiral from the center outward, for empty states. */
export function spiral(opts: { cx: number; cy: number; turns: number; r0: number; r1: number }): Point[] {
  const count = Math.round(opts.turns * SAMPLES_PER_LOOP * 1.5)
  const end = 2 * Math.PI * opts.turns
  return Array.from({ length: count + 1 }, (_, i) => {
    const theta = (end * i) / count
    const r = opts.r0 + ((opts.r1 - opts.r0) * i) / count
    return { x: opts.cx + r * Math.cos(theta - Math.PI / 2), y: opts.cy + r * Math.sin(theta - Math.PI / 2) }
  })
}

const fmt = (n: number) => Math.round(n * 100) / 100

/** Smooth path through points (Catmull-Rom converted to cubic Béziers). */
export function toPath(points: Point[]): string {
  if (points.length === 0) return ''
  if (points.length === 1) return `M${fmt(points[0].x)} ${fmt(points[0].y)}`
  let d = `M${fmt(points[0].x)} ${fmt(points[0].y)}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] ?? p2
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 }
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 }
    d += ` C${fmt(c1.x)} ${fmt(c1.y)} ${fmt(c2.x)} ${fmt(c2.y)} ${fmt(p2.x)} ${fmt(p2.y)}`
  }
  return d
}

/** A filled circle as path data, so DOM and canvas can share it as a Path2D. */
export function circlePath(cx: number, cy: number, r: number): string {
  return `M${fmt(cx - r)} ${fmt(cy)} a${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(2 * r)} 0 a${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(-2 * r)} 0Z`
}

/** Approximate length of a polyline, for stroke-dash animations. */
export function polylineLength(points: Point[]): number {
  let total = 0
  for (let i = 1; i < points.length; i++) total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
  return total
}
