// Composing a string from the Styrene A glyph set (glyphs.generated.ts): each character's outline at its pen
// position, the pen moved by the glyph's advance plus the pair kerning with the next character. words.py checked that
// this equals HarfBuzz's shaping for every string in phrases.ts. Pure, so the node tests can check it.
import { GLYPHS, KERN } from './glyphs.generated.ts'
import { STYRENE } from './words.generated.ts'

export interface Layout {
  chars: string[]
  /** The pen position of each character, em. */
  x: number[]
  advance: number
  /** Ink extremes, em, y down (top at least the cap height, bottom at most the baseline). */
  top: number
  bottom: number
  /** Characters the glyph set does not have (drawn as nothing; the tests keep this empty). */
  missing: string[]
}

// the generator's numbers have at most 4 decimals: keep the sums there too, so they equal its positions exactly
const r4 = (v: number) => Math.round(v * 1e4) / 1e4

/** `tracking` (em) is added after every character but the last, like CSS letter-spacing on top of the shaping. */
export function layout(text: string, tracking = 0): Layout {
  const chars = [...text]
  const x: number[] = []
  const missing: string[] = []
  let pen = 0
  let top: number = STYRENE.capHeight
  let bottom = 0
  chars.forEach((c, i) => {
    x.push(pen)
    const g = GLYPHS[c]
    if (!g) {
      missing.push(c)
      return
    }
    top = Math.max(top, g.top)
    bottom = Math.min(bottom, g.bottom)
    const next = chars[i + 1]
    pen = r4(pen + g.advance + (next === undefined ? 0 : (KERN[c + next] ?? 0) + tracking))
  })
  return { chars, x, advance: pen, top, bottom, missing }
}
