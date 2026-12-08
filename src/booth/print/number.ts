// The per-print number ("NO. 0042"): digits blanked in the pre-rendered labels and stamped at print
// time from a digit strip rendered by the label generator (public/labels/digits.png + digits.json).

import type { Bitmap } from './bitmap.ts'
import { LAYOUT } from './labelLayout.ts'

export interface DigitAtlas {
  cellW: number
  cellH: number
  /** Baseline y inside a cell. */
  baseline: number
  /** Advance of each digit 0–9, letter-spacing included. */
  advances: number[]
  /** 10 cells side by side, black glyphs on white. */
  bitmap: Bitmap
}

/** Copy the black pixels of four zero-padded digits onto the label at the master's number position. */
export function stampNumber(label: Bitmap, atlas: DigitAtlas, n: number): Bitmap {
  const out: Bitmap = { width: label.width, height: label.height, data: new Uint8ClampedArray(label.data) }
  const digits = String(((n % 10000) + 10000) % 10000).padStart(4, '0')
  const top = Math.round(LAYOUT.number.baseline - atlas.baseline)
  let x = LAYOUT.number.x
  for (const ch of digits) {
    const d = Number(ch)
    const left = Math.round(x)
    for (let cy = 0; cy < atlas.cellH; cy++)
      for (let cx = 0; cx < atlas.cellW; cx++) {
        const s = (cy * atlas.bitmap.width + d * atlas.cellW + cx) * 4
        if (atlas.bitmap.data[s] !== 0) continue
        const tx = left + cx, ty = top + cy
        if (tx < 0 || ty < 0 || tx >= out.width || ty >= out.height) continue
        out.data.set([0, 0, 0, 255], (ty * out.width + tx) * 4)
      }
    x += atlas.advances[d]
  }
  return out
}
