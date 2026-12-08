// Label geometry measured from the designer's master (BI정리/label-design-261118-2.ai, 632 × 1015 pt
// artboards, 1 pt = 1 printer dot). Baselines and origins are the master's glyph origins; letter-spacing
// values were fitted against Chrome's advances (exhibition/print-prototype-plan.md, plans/2026-11-18-booth-print.md).

export const LAYOUT = {
  canvas: { width: 632, height: 1015 },
  fonts: { latin: "'Styrene A Trial', 'Styrene A'", korean: "'Pyeojin Gothic'" },
  number: { x: 518.6, baseline: 72.54, size: 21, letterSpacing: 1.579 },
  triad: {
    baseline: 152.31, size: 22, letterSpacing: 1.655,
    start: 52.5, span: 520.1, barAdvance: 8.55,
    bar: { dx: 1.88, y: 135.8, width: 1.5, height: 22 },
  },
  code: { baseline: 303.15, size: 115, letterSpacing: 6.026, center: 437.85 }, // W13 and S22 agree; C22 sits 0.9 left in the master
  sentence: { baseline: 351.04, size: 23.27, maxWidth: 301.5, center: 437.9 },
  recipeTitle: { x: 50.93, baseline: 728.03, size: 22, letterSpacing: 1.655 }, // left edge of 제품 below (W13 artboard); C22/S22 sit 1.6 right
  values: { x: 111.37, method2X: 109.81, baselines: [766.31, 804.31, 842.31, 873.31], size: 23.27, maxRight: 405 },
  qr: { x: 447.7, y: 711.3, size: 131.7 },
  silhouette: { x0: 55, y0: 195, x1: 286, y1: 425 },
  curlLine: { x0: 300, y0: 368, x1: 575, y1: 410 },
  /** Regions cleared from the master before the per-type parts are drawn. */
  blank: [
    [514, 50, 592, 80], // number digits ("NO." stays)
    [40, 128, 592, 162], // triad words and bars
    [55, 195, 600, 425], // silhouette, code, sentence, curl line
    [45, 706, 300, 736], // RECIPE FOR <code>
    [106, 745, 406, 882], // recipe values
    [446, 709, 581, 845], // QR box
  ] as [number, number, number, number][],
} as const

/** Outer bars fixed, words and bars spaced evenly between them (the master's distribution). */
export function triadLayout(wordWidths: [number, number, number]): { words: number[]; bars: number[] } {
  const { start, span, barAdvance } = LAYOUT.triad
  const sum = wordWidths.reduce((a, b) => a + b, 0)
  const gap = (span - sum - 3 * barAdvance) / 6
  const bars: number[] = [start]
  const words: number[] = []
  let x = start
  for (const w of wordWidths) {
    x += barAdvance + gap
    words.push(x)
    x += w + gap
    bars.push(x)
  }
  return { words, bars }
}

/** Left x of the code so that its ink advance (without trailing letter-spacing) is centred. */
export function codeStartX(advance: number): number {
  const { center, letterSpacing } = LAYOUT.code
  return center - (advance - letterSpacing) / 2
}

/** 23.27 pt unless the sentence is wider than the master allows, then shrink to fit (the master used 23.0 for S22). */
export function sentenceSize(widthAt2327: number): number {
  const { size, maxWidth } = LAYOUT.sentence
  return widthAt2327 <= maxWidth ? size : (size * maxWidth) / widthAt2327
}

/** QR placement for an n-module code: whole-dot module size and origin, centred in the master's box. */
export function qrPlacement(modules: number): { x: number; y: number; module: number } {
  const { x, y, size } = LAYOUT.qr
  const module = Math.floor(size / modules)
  const span = modules * module
  return { x: Math.round(x + (size - span) / 2), y: Math.round(y + (size - span) / 2), module }
}

/**
 * QR module rectangles with ink-spread compensation: a black module loses one dot on its right edge when the
 * module to its right is white, and one on its bottom edge when the module below is white. Black areas stay
 * joined; isolated modules print 3 × 3 and spread back to about 4 (measured spread ~0.4 dot per edge).
 */
export function qrModuleRects(
  isBlack: (row: number, col: number) => boolean,
  n: number,
  at: { x: number; y: number; module: number },
): { x: number; y: number; w: number; h: number }[] {
  const out: { x: number; y: number; w: number; h: number }[] = []
  const black = (r: number, c: number) => r >= 0 && c >= 0 && r < n && c < n && isBlack(r, c)
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      if (!black(r, c)) continue
      const w = at.module - (black(r, c + 1) ? 0 : 1)
      const h = at.module - (black(r + 1, c) ? 0 : 1)
      out.push({ x: at.x + c * at.module, y: at.y + r * at.module, w, h })
    }
  return out
}

export function valueFits(x: number, width: number): boolean {
  return x + width <= LAYOUT.values.maxRight
}
