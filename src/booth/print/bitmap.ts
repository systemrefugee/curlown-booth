// The bitmap NiimBlue would send, built without a DOM so it can be tested and reused by the
// label generator. Order matches NiimBlue's PrintPreview: post-process (threshold), then offset.

import { PRINT, type LabelProfile } from './settings.ts'

export interface Bitmap {
  width: number
  height: number
  /** RGBA, row-major. */
  data: Uint8ClampedArray
}

const WHITE = [255, 255, 255, 255]
const BLACK = [0, 0, 0, 255]

/** Flatten onto white, then black where 0.299R + 0.587G + 0.114B < level, else white. */
export function threshold(src: Bitmap, level: number): Bitmap {
  const out = new Uint8ClampedArray(src.data.length)
  for (let i = 0; i < src.data.length; i += 4) {
    const a = src.data[i + 3] / 255
    const r = src.data[i] * a + 255 * (1 - a)
    const g = src.data[i + 1] * a + 255 * (1 - a)
    const b = src.data[i + 2] * a + 255 * (1 - a)
    out.set(0.299 * r + 0.587 * g + 0.114 * b < level ? BLACK : WHITE, i)
  }
  return { width: src.width, height: src.height, data: out }
}

/** Same-size white canvas with the image drawn at (dx, dy), like putImageData in NiimBlue's Inner mode. */
export function shiftInner(src: Bitmap, dx: number, dy: number): Bitmap {
  const { width: w, height: h } = src
  const out = new Uint8ClampedArray(w * h * 4).fill(255)
  for (let y = 0; y < h; y++) {
    const ty = y + dy
    if (ty < 0 || ty >= h) continue
    for (let x = 0; x < w; x++) {
      const tx = x + dx
      if (tx < 0 || tx >= w) continue
      const s = (y * w + x) * 4
      out.set(src.data.subarray(s, s + 4), (ty * w + tx) * 4)
    }
  }
  return { width: w, height: h, data: out }
}

export function prepare(src: Bitmap, profile: LabelProfile): Bitmap {
  return shiftInner(threshold(src, PRINT.threshold), profile.offset.x, profile.offset.y)
}
