// Path data for answer motifs and stickers. Plain strings so
// the DOM (SVG <path>) and the canvas export (Path2D) draw identical shapes.
import { ILLUSTRATION } from '../content/illustration.ts'
import { palette, type Token } from '../content/palette.ts'
import type { MotifKey } from '../content/quiz.ts'
import { circlePath, smoothstep, toPath, type Point } from './curlGeometry.ts'

/** A brand token, or an illustration palette hex. */
export type Paint = Token | `#${string}`

export const paint = (c: Paint): string => (c.startsWith('#') ? c : palette[c as Token])

export interface Shape {
  d: string
  fill?: Paint
  stroke?: Paint
  width?: number
  dash?: [number, number]
}

/**
 * A decorative sticker in the illustration palette, for light surfaces: fills go
 * sky (cream stays cream, chocolate stays chocolate) and every line chocolate.
 */
export function illustrate(shapes: Shape[]): Shape[] {
  const { ink, paper, accent } = ILLUSTRATION
  const fill = (c: Paint) => (c === 'chocolate' ? ink : c === 'cream' ? paper : accent)
  return shapes.map((s) => ({ ...s, fill: s.fill && fill(s.fill), stroke: s.stroke && ink }))
}

interface StrandOpts {
  origin: Point
  /** Direction in degrees; 90 points down the screen. */
  angle: number
  length: number
  loops: number
  /** Loop radius along the strand, t from root (0) to tip (1). */
  radius: (t: number) => number
  /** Sine strands never double back; trochoid strands loop when radius exceeds the step. */
  sine?: boolean
  width?: number
  balls?: 'both' | 'tip' | 'none'
}

function strandPoints(o: StrandOpts): Point[] {
  const end = 2 * Math.PI * o.loops
  const a = o.length / end
  const count = Math.max(12, Math.round(o.loops * 24))
  const rad = (o.angle * Math.PI) / 180
  const dir = { x: Math.cos(rad), y: Math.sin(rad) }
  const normal = { x: -dir.y, y: dir.x }
  return Array.from({ length: count + 1 }, (_, i) => {
    const theta = (end * i) / count
    const b = o.radius(i / count)
    const along = o.sine ? a * theta : a * theta + b * (Math.cos(theta) - 1)
    const perp = b * Math.sin(theta)
    return { x: o.origin.x + along * dir.x + perp * normal.x, y: o.origin.y + along * dir.y + perp * normal.y }
  })
}

function strand(o: StrandOpts): Shape[] {
  const width = o.width ?? 3
  const points = strandPoints(o)
  const r = Math.max(1.6, width * 0.8)
  const shapes: Shape[] = [{ d: toPath(points), stroke: 'chocolate', width }]
  const tip = points[points.length - 1]
  if (o.balls !== 'none') shapes.push({ d: circlePath(tip.x, tip.y, r), fill: 'chocolate' })
  if ((o.balls ?? 'both') === 'both') shapes.push({ d: circlePath(points[0].x, points[0].y, r), fill: 'chocolate' })
  return shapes
}

const down = (x: number, y: number, length: number, rest: Partial<StrandOpts> = {}): Shape[] =>
  strand({ origin: { x, y }, angle: 90, length, loops: 1.5, radius: () => 6, sine: true, ...rest })

const line = (x1: number, y1: number, x2: number, y2: number, width = 3): Shape[] => [
  { d: `M${x1} ${y1} L${x2} ${y2}`, stroke: 'chocolate', width },
  { d: circlePath(x1, y1, width * 0.8), fill: 'chocolate' },
  { d: circlePath(x2, y2, width * 0.8), fill: 'chocolate' },
]

function starPath(cx: number, cy: number, outer: number, inner: number, points: number): string {
  const pts = Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 === 0 ? outer : inner
    const ang = (Math.PI * i) / points - Math.PI / 2
    return `${(cx + r * Math.cos(ang)).toFixed(2)} ${(cy + r * Math.sin(ang)).toFixed(2)}`
  })
  return `M${pts.join(' L')}Z`
}

const star4 = (cx: number, cy: number, r: number): Shape => ({
  d: starPath(cx, cy, r, r * 0.36, 4),
  fill: 'mustard',
  stroke: 'chocolate',
  width: 2,
})

const DROP = 'M24 7 C24 7 13 21 13 29 A11 11 0 0 0 35 29 C35 21 24 7 24 7Z'
const dropOutline: Shape = { d: DROP, stroke: 'chocolate', width: 3 }

const growth = (share: number): Shape[] =>
  down(24, 6, 36, { loops: 5, sine: false, radius: (t) => 5.5 * (1 - smoothstep(share - 0.05, share + 0.05, t)) })

const bundle = (r: number): Shape[] => {
  const tieW = Math.max(10, r * 1.1)
  const top = 30 - r
  return [
    { d: circlePath(24, 30, r), fill: 'chocolate' },
    {
      d: `M${24 - tieW / 2} ${top - 3} h${tieW} a3 3 0 0 1 0 6 h-${tieW} a3 3 0 0 1 0 -6Z`,
      fill: 'tomato',
      stroke: 'chocolate',
      width: 2,
    },
  ]
}

const dots = (ys: number[]): Shape[] => ys.map((y) => ({ d: circlePath(35, y, 2.6), fill: 'chocolate' }))
const smallDrop: Shape = {
  d: 'M17 12 C17 12 9 22 9 27.5 A8 8 0 0 0 25 27.5 C25 22 17 12 17 12Z',
  fill: 'sky',
  stroke: 'chocolate',
  width: 2.5,
}

const zigzag = (x: number): Shape[] => {
  const ys = [41, 36, 32, 28, 24, 20, 16]
  const pts = ys.map((y, i) => `${i % 2 === 0 ? x : x + (i % 4 === 1 ? 4 : -4)} ${y}`)
  return [
    { d: `M${pts.join(' L')}`, stroke: 'chocolate', width: 3 },
    { d: circlePath(x, 41, 2.4), fill: 'chocolate' },
    { d: circlePath(x, 16, 2.4), fill: 'chocolate' },
  ]
}

/** 48×48 answer motifs: 3px chocolate monoline, round ends, ball terminals, flat token fills. */
export const MOTIFS: Record<MotifKey, Shape[]> = {
  wave: down(24, 7, 34, { radius: () => 7, loops: 1.5 }),
  curl: down(24, 9, 30, { radius: () => 6, loops: 2.5, sine: false }),
  coil: down(24, 9, 30, { radius: () => 5, loops: 4, sine: false }),
  question: [
    { d: 'M16 17 C16 9 32 9 32 17 C32 24 24 23 24 30 L24 32', stroke: 'chocolate', width: 3 },
    { d: circlePath(16, 17, 2.4), fill: 'chocolate' },
    { d: circlePath(24, 39.5, 2.8), fill: 'chocolate' },
  ],
  straight3: [...line(15, 8, 15, 40), ...line(24, 8, 24, 40), ...line(33, 8, 33, 40)],
  rod: [
    ...down(24, 6, 36, { radius: () => 7, loops: 3, sine: false }),
    { d: 'M15 18 h18 a6 6 0 0 1 0 12 h-18 a6 6 0 0 1 0 -12Z', fill: 'oat', stroke: 'chocolate', width: 3 },
  ],
  sparkle: [...line(16, 8, 16, 40), star4(33, 16, 10)],
  growth15: growth(0.15),
  growth45: growth(0.45),
  growth75: growth(0.75),
  mixedStrand: [
    ...down(16, 6, 36, { loops: 5, sine: false, radius: (t) => 5 * (1 - smoothstep(0.45, 0.55, t)) }),
    ...down(32, 6, 36, { loops: 5, sine: false, radius: (t) => 5 * (1 - smoothstep(0.45, 0.55, t)) }),
  ],
  curlStrand: [
    ...down(16, 7, 34, { loops: 3.5, sine: false, radius: () => 5 }),
    ...down(32, 7, 34, { loops: 3.5, sine: false, radius: () => 5 }),
  ],
  strandThin: down(24, 7, 34, { radius: () => 5, loops: 1.25, width: 1.5 }),
  strandMid: down(24, 7, 34, { radius: () => 5, loops: 1.25, width: 3.5 }),
  strandThick: down(24, 7, 34, { radius: () => 5, loops: 1.25, width: 6 }),
  bundleS: bundle(7),
  bundleM: bundle(11),
  bundleL: bundle(15),
  sprout: [
    { d: 'M24 26 C16 26 11 20 11 13 C19 13 24 18 24 26Z', fill: 'sage', stroke: 'chocolate', width: 2 },
    { d: 'M24 22 C31 22 37 16 37 9 C29 9 24 14 24 22Z', fill: 'sage', stroke: 'chocolate', width: 2 },
    ...line(24, 41, 24, 22),
  ],
  mend: [
    ...down(16, 7, 34, { radius: () => 5, loops: 1.25 }),
    {
      d: 'M30 8 h6 v6 h6 v6 h-6 v6 h-6 v-6 h-6 v-6 h6Z',
      fill: 'tomato',
      stroke: 'chocolate',
      width: 2,
    },
  ],
  chop: [
    ...down(24, 5, 16, { loops: 2, sine: false, radius: () => 4.5 }),
    { d: 'M9 26 L39 26', stroke: 'chocolate', width: 2, dash: [3, 3] },
    ...line(24, 31, 24, 43),
  ],
  define: [...down(17, 8, 32, { loops: 3.5, sine: false, radius: () => 5 }), star4(35, 13, 9)],
  volume: [
    ...strand({ origin: { x: 24, y: 42 }, angle: -118, length: 32, loops: 1.25, radius: () => 4, sine: true }),
    ...strand({ origin: { x: 24, y: 42 }, angle: -90, length: 32, loops: 1.25, radius: () => 4, sine: true }),
    ...strand({ origin: { x: 24, y: 42 }, angle: -62, length: 32, loops: 1.25, radius: () => 4, sine: true }),
  ],
  dropEmpty: [dropOutline],
  dropHalf: [{ d: 'M13 29 A11 11 0 0 0 35 29Z', fill: 'sky' }, dropOutline],
  dropFull: [{ d: DROP, fill: 'sky' }, dropOutline],
  snap: [
    ...down(24, 6, 13.6, { radius: () => 2.5, loops: 1 }),
    ...down(24, 28.4, 13.6, { radius: () => 2.5, loops: 1 }),
  ],
  frizz: [...zigzag(13), ...zigzag(24), ...zigzag(35)],
  drop1: [smallDrop, ...dots([27])],
  drop2: [smallDrop, ...dots([21, 33])],
  drop3: [smallDrop, ...dots([16, 27, 38])],
}

export type StickerKind = 'star' | 'heart' | 'squiggle' | 'comb' | 'towel' | 'scrunchie' | 'soap' | 'spray' | 'jar'

/** Sticker shapes in their own boxes. */
export const STICKER_BOX: Record<StickerKind, { w: number; h: number }> = {
  star: { w: 24, h: 24 },
  heart: { w: 24, h: 22 },
  squiggle: { w: 44, h: 20 },
  comb: { w: 40, h: 24 },
  towel: { w: 40, h: 28 },
  scrunchie: { w: 36, h: 36 },
  soap: { w: 36, h: 30 },
  spray: { w: 32, h: 36 },
  jar: { w: 32, h: 34 },
}

/** A ring of outward bumps, like a gathered scrunchie. */
function scallopPath(cx: number, cy: number, r: number, bumps: number, bumpR: number): string {
  const pts = Array.from({ length: bumps }, (_, i) => {
    const a = (2 * Math.PI * i) / bumps - Math.PI / 2
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)].map((n) => n.toFixed(2)).join(' ')
  })
  return `M${pts[0]} ${pts.map((_, i) => `A${bumpR} ${bumpR} 0 0 1 ${pts[(i + 1) % bumps]}`).join(' ')}Z`
}

export function stickerShapes(kind: StickerKind, color?: Token): Shape[] {
  switch (kind) {
    case 'star':
      return [{ d: starPath(12, 12.5, 11, 5, 5), fill: color ?? 'mustard', stroke: 'chocolate', width: 2 }]
    case 'heart':
      return [
        {
          d: 'M12 20 C5 15 2 11 2 7.5 C2 4.5 4.5 2 7.5 2 C9.5 2 11 3 12 4.8 C13 3 14.5 2 16.5 2 C19.5 2 22 4.5 22 7.5 C22 11 19 15 12 20Z',
          fill: color ?? 'pink',
          stroke: 'chocolate',
          width: 2,
        },
      ]
    case 'squiggle':
      return strand({ origin: { x: 5, y: 10 }, angle: 0, length: 34, loops: 2, radius: () => 5, sine: true })
    case 'comb':
      return [
        ...Array.from({ length: 8 }, (_, i): Shape => ({
          d: `M${6 + i * 4} 11 L${6 + i * 4} 21`,
          stroke: 'chocolate',
          width: 2,
        })),
        {
          d: 'M5 3 H35 A3 3 0 0 1 38 6 V9 A3 3 0 0 1 35 12 H5 A3 3 0 0 1 2 9 V6 A3 3 0 0 1 5 3Z',
          fill: color ?? 'mustard',
          stroke: 'chocolate',
          width: 2,
        },
      ]
    case 'towel':
      return [
        { d: 'M6 5 H34 A3 3 0 0 1 37 8 V22 A3 3 0 0 1 34 25 H6 A3 3 0 0 1 3 22 V8 A3 3 0 0 1 6 5Z', fill: color ?? 'sky', stroke: 'chocolate', width: 2 },
        { d: 'M3 12 H37', stroke: 'chocolate', width: 2 },
        { d: 'M8 19 H32', stroke: 'chocolate', width: 1.5, dash: [2, 3] },
      ]
    case 'soap':
      return [
        { d: 'M8 11 H28 A6 6 0 0 1 34 17 V22 A6 6 0 0 1 28 28 H8 A6 6 0 0 1 2 22 V17 A6 6 0 0 1 8 11Z', fill: color ?? 'sky', stroke: 'chocolate', width: 2 },
        { d: 'M8 19 H20', stroke: 'chocolate', width: 1.5 },
        { d: circlePath(11, 6.5, 3.2), fill: 'cream', stroke: 'chocolate', width: 1.5 },
        { d: circlePath(18.5, 3.6, 2.2), fill: 'cream', stroke: 'chocolate', width: 1.5 },
        { d: circlePath(27, 6, 2.7), fill: 'cream', stroke: 'chocolate', width: 1.5 },
      ]
    case 'spray':
      return [
        { d: 'M7 17 A4 4 0 0 1 11 13 H19 A4 4 0 0 1 23 17 V31 A3 3 0 0 1 20 34 H10 A3 3 0 0 1 7 31Z', fill: color ?? 'sage', stroke: 'chocolate', width: 2 },
        { d: 'M11 13 V8 H19 V13', fill: color ?? 'sage', stroke: 'chocolate', width: 2 },
        { d: 'M19 9 H24 L22 12', stroke: 'chocolate', width: 2 },
        { d: 'M11 22 H19', stroke: 'chocolate', width: 1.5 },
        { d: 'M28 5 C28 5 26 7.6 26 8.8 A2 2 0 0 0 30 8.8 C30 7.6 28 5 28 5Z', fill: 'sky', stroke: 'chocolate', width: 1.2 },
        { d: 'M28.5 13 C28.5 13 26.8 15.2 26.8 16.2 A1.7 1.7 0 0 0 30.2 16.2 C30.2 15.2 28.5 13 28.5 13Z', fill: 'sky', stroke: 'chocolate', width: 1.2 },
      ]
    case 'jar':
      return [
        { d: 'M6 16 A3 3 0 0 1 9 13 H23 A3 3 0 0 1 26 16 V28 A4 4 0 0 1 22 32 H10 A4 4 0 0 1 6 28Z', fill: color ?? 'pink', stroke: 'chocolate', width: 2 },
        { d: 'M8 9 H24 A1.5 1.5 0 0 1 25.5 10.5 V13 H6.5 V10.5 A1.5 1.5 0 0 1 8 9Z', fill: 'oat', stroke: 'chocolate', width: 2 },
        { d: 'M16 7 C12.5 2 8.5 3.5 10 7 C8.5 10 12.5 10.5 16 7Z', fill: 'tomato', stroke: 'chocolate', width: 1.5 },
        { d: 'M16 7 C19.5 2 23.5 3.5 22 7 C23.5 10 19.5 10.5 16 7Z', fill: 'tomato', stroke: 'chocolate', width: 1.5 },
        { d: 'M10 22 H22', stroke: 'chocolate', width: 1.5, dash: [2, 2.5] },
      ]
    case 'scrunchie':
      return [
        { d: scallopPath(18, 18, 12.5, 10, 4.6), fill: color ?? 'pink', stroke: 'chocolate', width: 2 },
        { d: circlePath(18, 18, 5.5), fill: 'cream', stroke: 'chocolate', width: 2 },
      ]
  }
}
