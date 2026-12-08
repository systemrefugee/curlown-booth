// Result-card layout shared by the DOM card and the canvas export, in px from
// the card's top-left. Measured from Pattern_261101 (pages 2–7), where the card
// is 322 wide on a 393 screen. Pure, so it is tested in Node.
import { characterFor, hiddenCurl, type HairLength } from '../character/character.ts'
import { balanceValue, card as copy, levelLabel } from '../content/copy.ts'
import type { CardData } from './types.ts'

export const CARD = {
  width: 322,
  padX: 24,
  /** Paper height down to where the pattern edge begins; the edge hangs 7.34 below (see EDGE_DEPTH). */
  heights: { plain: 419, withBanner: 503 },
  /** WAVY | FINE | DENSE across the inner width, Styrene A 14. */
  head: { baseline: 30.7, size: 14, tracking: 0.07 },
  /**
   * The character: the designer's drawing in the square centered on (cx, cy).
   * Each drawing's viewBox is this square in the artwork (scripts/art/characters.ts).
   */
  art: { cx: 161, cy: 175.5, side: 300 },
  /** L / S (/ XS): square marks at the drawing's lower left, widths as drawn; the 임시 tag follows them. */
  marks: { x: 25.5, y: 276, h: 22.2, gap: 3.4, size: 14, tagSize: 12, tagPadX: 6, w: { long: 19.3, short: 20, extrashort: 31.3 } },
  /** W13 in Styrene A 49.5. */
  code: { baseline: 355.4, size: 49.5, tracking: 0.03 },
  /** The Korean description, SD 초양 14, bottom line on the code's baseline. */
  desc: { x: 151, lastBaseline: 351.4, size: 14, line: 16.7, lines: 2 },
  /** BAL ●●● POR ●●○ DMG ●○○, spread across the inner width. */
  gauges: { baseline: 390.7, size: 11.7, tracking: 0.04, labelGap: 11, dot: 7.6, dotGap: 2.2 },
  /** The scalp note: an oat block under the gauges. */
  banner: { y: 411, h: 72, padX: 14, padY: 11, headSize: 14, bodySize: 12.5, bodyLine: 1.45 },
  /** Per-em ascent and descent: where a baseline falls in a line box. Styrene A; SD 초양; Pyeojin Gothic. */
  metrics: { latin: [1.05, 0.24], text: [0.9, 0.22], heading: [0.95, 0.24] } as Record<'latin' | 'text' | 'heading', [number, number]>,
  /** Canvas font stacks; mirror index.css. */
  latinStack: `'Curlown Latin', 'Curlown Text', 'Pyeojin Gothic', sans-serif`,
  voiceStack: `'Curlown Latin Inline', 'Curlown Voice', 'Curlown Text', 'Pyeojin Gothic', sans-serif`,
  textStack: `'Curlown Latin Inline', 'Curlown Text', 'Pyeojin Gothic', 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif`,
}

export const cardHeight = (c: CardData) => (c.scalpAlert ? CARD.heights.withBanner : CARD.heights.plain)

export type CardEdge = 'wave' | 'curl' | 'spiral'

const HAIR_EDGE: Record<CardData['hair'], CardEdge> = { wavy: 'wave', curly: 'curl', spiral: 'spiral' }
const GROWING_EDGE: Record<HairLength, CardEdge> = { long: 'wave', short: 'curl', extrashort: 'spiral' }

/**
 * The card's bottom edge, as in the artwork: a curl card ends in its curl
 * type's pattern; a ? card's pattern follows the length shown (long a wave,
 * short a scallop, XS a tight spring).
 */
export function cardEdge(c: Pick<CardData, 'hair' | 'curl'>, length: HairLength): CardEdge {
  return hiddenCurl(c) ? GROWING_EDGE[characterFor(c, length).length] : HAIR_EDGE[c.hair]
}

/**
 * The top of a line box of `lineHeight` (px) whose baseline should sit at
 * `baseline`, for a face with these per-em metrics.
 */
export function lineTop(baseline: number, size: number, lineHeight: number, [ascent, descent]: [number, number]): number {
  return baseline - ((lineHeight - (ascent + descent) * size) / 2 + ascent * size)
}

/** Which of the three gauge dots are filled. Balance: left 수분 부족, middle 균형, right 단백질 부족. */
export function gaugeDots(c: CardData): { balance: boolean[]; porosity: boolean[]; damage: boolean[] } {
  const level = (l: CardData['porosity']) => [true, l !== 'low', l === 'high']
  const balance = {
    moisture: [true, false, false],
    balanced: [false, true, false],
    protein: [false, false, true],
    both: [true, false, true],
  }[c.balance]
  return { balance, porosity: level(c.porosity), damage: level(c.damage) }
}

/** The gauges' short Latin label, dots, and what a screen reader says instead. */
export function gaugeRows(c: CardData) {
  const dots = gaugeDots(c)
  return [
    { short: copy.gaugeShort.balance, dots: dots.balance, spoken: `${copy.gauges.balance} ${balanceValue[c.balance]}` },
    { short: copy.gaugeShort.porosity, dots: dots.porosity, spoken: `${copy.gauges.porosity} ${levelLabel[c.porosity]}` },
    { short: copy.gaugeShort.damage, dots: dots.damage, spoken: `${copy.gauges.damage} ${levelLabel[c.damage]}` },
  ]
}

/** One gauge's width: label, gap, three dots. */
export const gaugeWidth = (labelW: number) => labelW + CARD.gauges.labelGap + 3 * CARD.gauges.dot + 2 * CARD.gauges.dotGap

/**
 * Left edges of n items spread across the inner width with equal gaps, the first
 * flush left and the last flush right (CSS justify-content: space-between).
 */
export function spreadX(widths: number[]): number[] {
  const inner = CARD.width - 2 * CARD.padX
  const gap = widths.length > 1 ? (inner - widths.reduce((a, b) => a + b, 0)) / (widths.length - 1) : 0
  let x = CARD.padX
  return widths.map((w) => {
    const at = x
    x += w + gap
    return at
  })
}

/** `C23` → `curlown-card-C23.png`; `?` becomes `X`. */
export function exportFileName(code: string): string {
  return `curlown-card-${code.replace(/·/g, '').replace(/\?/g, 'X')}.png`
}

/** Wraps at spaces to fit maxWidth; the last allowed line takes whatever remains. */
export function wrapLines(text: string, maxWidth: number, maxLines: number, measure: (s: string) => number): string[] {
  const words = text.split(' ')
  const lines: string[] = []
  let current = ''
  for (let i = 0; i < words.length; i++) {
    if (lines.length === maxLines - 1) {
      lines.push([current, ...words.slice(i)].filter(Boolean).join(' '))
      return lines
    }
    const candidate = current ? `${current} ${words[i]}` : words[i]
    if (measure(candidate) <= maxWidth || !current) {
      current = candidate
    } else {
      lines.push(current)
      current = words[i]
    }
  }
  if (current) lines.push(current)
  return lines
}
