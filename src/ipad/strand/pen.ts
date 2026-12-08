// The loop being drawn, painted on a <canvas> over the strand's <svg> (owner, 12/06 round 15). It was the loop's path
// under an SVG <mask> whose content came through a <filter> (feImage of the draw-time map, feComponentTransfer for
// the cut): on the iPad's Safari that loop never showed while it was drawn (the owner's recording: the finished
// loops stayed, a gap opened after them with the link's hook sliding along it, and the loop popped in whole when its
// pen was done). Here nothing goes through SVG filters or masks: the loop's ink (its path, filled and with the
// hairline, rasterised once per size) and each of its pixels' draw time (the map, decoded once) are kept, and every
// frame writes ink × timeCut(at) straight into the canvas's pixels for the loop's box only. The rest of the strand
// stays SVG; the canvas lies over the svg with its viewBox mapping, on whole pixels where the svg is drawn (penPlace),
// so the loop lands in the very device pixels where the finished loop will be drawn.
import type { StrandArt } from '../art.generated.ts'
import { timeCut } from './look.ts'

/** A loop's draw-time map, decoded: grey per pixel (the index of the line point it belongs to; 255 = never). */
export interface TimeMap {
  w: number
  h: number
  t: Uint8Array
}

/** viewBox → canvas pixel: X = a·x + e, Y = d·y + f, for an <svg> of CSS size w × h (preserveAspectRatio xMidYMid meet) over a cw × ch bitmap. */
export interface ToCanvas {
  a: number
  e: number
  d: number
  f: number
}

export function toCanvas(box: readonly [number, number, number, number], w: number, h: number, cw: number, ch: number, x0 = 0, y0 = 0): ToCanvas {
  const [bx, by, bw, bh] = box
  const k = Math.min(w / bw, h / bh)
  const ox = (w - bw * k) / 2
  const oy = (h - bh * k) / 2
  const sx = cw / w
  const sy = ch / h
  return { a: k * sx, e: x0 + (ox - bx * k) * sx, d: k * sy, f: y0 + (oy - by * k) * sy }
}

/**
 * Where the canvas lies and where the svg's drawing lands on it, so a loop is in the same device pixels on the canvas
 * as in the svg once it is finished (the hand-over). The svg sits wherever layout put it, often between device pixels,
 * and the browsers snap it there differently from a canvas: WebKit (Safari, the iPad) draws the svg from its origin
 * rounded to the device pixel, Blink (Chromium, the checks) rounded to the CSS pixel, while a canvas on a fraction of a
 * pixel is resampled or snapped its own way. So the canvas goes on whole CSS pixels (from the svg's floor, a pixel
 * wider and taller than the svg), its bitmap 1:1 with the device pixels, and the drawing starts (x0, y0) bitmap pixels
 * in, where the svg's snapped origin is; it stays within the svg's snapped box (`clip`), which the svg clips its own
 * drawing to (a loop's top or bottom can touch it). `left` and `top` are the svg's place on the page (CSS px), `w` × `h`
 * its size. (Measured in both engines: work/snap15b.mjs, align15.mjs, edge15.mjs, round 15.)
 */
export interface PenPlace {
  /** The canvas's CSS box, from the svg's origin. */
  left: number
  top: number
  w: number
  h: number
  /** Its bitmap. */
  cw: number
  ch: number
  /** The svg's origin on the bitmap. */
  x0: number
  y0: number
  /** The svg's box on the bitmap: [x0, x1) × [y0, y1). */
  clip: { x0: number; y0: number; x1: number; y1: number }
}
export function penPlace(left: number, top: number, w: number, h: number, dpr: number, snap: 'device' | 'css'): PenPlace {
  const fx = Math.floor(left)
  const fy = Math.floor(top)
  const cssW = Math.ceil(left + w) + 1 - fx
  const cssH = Math.ceil(top + h) + 1 - fy
  const at = (v: number) => (snap === 'css' ? Math.round(v) * dpr : Math.round(v * dpr))
  const x0 = at(left) - fx * dpr
  const y0 = at(top) - fy * dpr
  const clip = { x0, y0, x1: at(left + w) - fx * dpr, y1: at(top + h) - fy * dpr }
  return { left: fx - left, top: fy - top, w: cssW, h: cssH, cw: Math.round(cssW * dpr), ch: Math.round(cssH * dpr), x0, y0, clip }
}
/** Over a box that is scaled on the way (the pager's pop): just the svg's box, its bitmap × the display's scale. */
export function penPlainPlace(w: number, h: number, dpr: number): PenPlace {
  const cw = Math.max(1, Math.round(w * dpr))
  const ch = Math.max(1, Math.round(h * dpr))
  return { left: 0, top: 0, w, h, cw, ch, x0: 0, y0: 0, clip: { x0: 0, y0: 0, x1: cw, y1: ch } }
}
/** How this browser snaps an svg (penPlace): Blink to the CSS pixel, WebKit (every iPad browser) to the device pixel. */
export const SVG_SNAP: 'device' | 'css' = typeof navigator !== 'undefined' && /Chrome\//.test(navigator.userAgent) ? 'css' : 'device'

/** The map's value at (u, v) in map pixels, pixel centres at i + ½: bilinear, as a scaled image is; 255 off the map. */
export function sampleMap(m: TimeMap, u: number, v: number): number {
  const x = u - 0.5
  const y = v - 0.5
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = x - x0
  const fy = y - y0
  const at = (i: number, j: number) => (i < 0 || j < 0 || i >= m.w || j >= m.h ? 255 : m.t[j * m.w + i])
  const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx
  const bottom = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx
  return top * (1 - fy) + bottom * fy
}

/** A canvas box, in whole pixels. */
export interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** The loop's draw-time map's place on the canvas, a pixel wider all round, kept within [cx, cw) × [cy, ch) (the svg's box: it clips its drawing). */
export function loopBox(s: StrandArt, loop: number, m: ToCanvas, cw: number, ch: number, cx = 0, cy = 0): Box {
  const { time } = s.draw[loop]
  const x0 = Math.max(cx, Math.floor(m.a * time.x + m.e) - 1)
  const y0 = Math.max(cy, Math.floor(m.d * time.y + m.f) - 1)
  const x1 = Math.min(cw, Math.ceil(m.a * (time.x + time.width) + m.e) + 1)
  const y1 = Math.min(ch, Math.ceil(m.d * (time.y + time.height) + m.f) + 1)
  return { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) }
}

/**
 * Each canvas pixel's draw time (in line points): read off the loop's map at the pixel's centre. Without the map (not
 * decoded yet), the loop's line from left to right, so the pen still shows something moving the right way.
 */
export function timeAt(s: StrandArt, loop: number, m: ToCanvas, map: TimeMap | undefined): (px: number, py: number) => number {
  const { time, line } = s.draw[loop]
  if (map) {
    const ku = map.w / time.width
    const kv = map.h / time.height
    return (px, py) => {
      const x = (px + 0.5 - m.e) / m.a
      const y = (py + 0.5 - m.f) / m.d
      return sampleMap(map, (x - time.x) * ku, (y - time.y) * kv)
    }
  }
  const n = line.length / 5
  let lo = Infinity
  let hi = -Infinity
  for (let j = 0; j < n; j++) {
    lo = Math.min(lo, line[j * 5])
    hi = Math.max(hi, line[j * 5])
  }
  return (px) => {
    const x = (px + 0.5 - m.e) / m.a
    return Math.min(1, Math.max(0, (x - lo) / (hi - lo || 1))) * (n - 1)
  }
}

/** The loop at one size: its box, and for each pixel it inks (cover > 0) where it is in the box, its cover (0–1) and draw time. */
export interface PenLoop {
  box: Box
  px: Uint32Array
  cover: Float32Array
  time: Float32Array
  /** Its ink when drawn in full: the sum of cover. */
  full: number
}

/** The loop's pixels from its coverage (the box's RGBA, alpha is the ink) and each pixel's draw time. */
export function penLoop(rgba: Uint8ClampedArray, box: Box, time: (px: number, py: number) => number): PenLoop {
  const px: number[] = []
  const cover: number[] = []
  const t: number[] = []
  let full = 0
  for (let j = 0; j < box.h; j++)
    for (let i = 0; i < box.w; i++) {
      const k = j * box.w + i
      const a = rgba[k * 4 + 3]
      if (!a) continue
      px.push(k)
      cover.push(a / 255)
      t.push(time(box.x + i, box.y + j))
      full += a / 255
    }
  return { box, px: Uint32Array.from(px), cover: Float32Array.from(cover), time: Float32Array.from(t), full }
}

/**
 * Writes the loop drawn up to `at` (drawState's: line points, fractional) into `out`, the box's RGBA: its colour,
 * alpha = cover × the cut (timeCut, exactly what the SVG mask's transfer was: 1 up to the pen, 0 after it, with a
 * soft edge 0.6 of a line point wide). Pixels it does not ink are left as they are (clear). Returns the ink.
 */
export function paintPen(p: PenLoop, at: number, rgb: readonly [number, number, number], out: Uint8ClampedArray): number {
  const { slope, intercept } = timeCut(at)
  const [r, g, b] = rgb
  let ink = 0
  for (let n = 0; n < p.px.length; n++) {
    const cut = Math.min(1, Math.max(0, (slope * p.time[n]) / 255 + intercept))
    const a = p.cover[n] * cut
    const o = p.px[n] * 4
    out[o] = r
    out[o + 1] = g
    out[o + 2] = b
    out[o + 3] = Math.round(a * 255)
    ink += a
  }
  return ink
}

// ---------- in the page ----------

/** Decoded maps (null: it failed to load), and the callers waiting for the ones still loading. */
const MAPS = new Map<string, TimeMap | null>()
const LOADING = new Map<string, Set<() => void>>()

/**
 * The map at `url`, decoded (once per page), or undefined while it loads; `ready` is called when it has. A map that
 * fails to load stays undefined: the pen then draws from left to right (timeAt).
 */
export function timeMap(url: string, ready?: () => void): TimeMap | undefined {
  if (MAPS.has(url)) return MAPS.get(url) ?? undefined
  const waiting = LOADING.get(url)
  if (waiting) {
    if (ready) waiting.add(ready)
    return undefined
  }
  LOADING.set(url, new Set(ready ? [ready] : []))
  const img = new Image()
  img.decoding = 'async'
  img.src = url
  const done = (map: TimeMap | null) => {
    MAPS.set(url, map)
    const calls = LOADING.get(url) ?? []
    LOADING.delete(url)
    for (const c of calls) c()
  }
  img
    .decode()
    .then(() => {
      const c = document.createElement('canvas')
      c.width = img.naturalWidth
      c.height = img.naturalHeight
      const g = c.getContext('2d', { willReadFrequently: true })
      if (!g) return done(null)
      g.drawImage(img, 0, 0)
      const w = c.width
      const h = c.height
      const d = g.getImageData(0, 0, w, h).data
      // its pixels let go at once: iOS Safari counts canvas memory until a collection comes round
      c.width = c.height = 0
      const t = new Uint8Array(w * h)
      for (let i = 0; i < t.length; i++) t[i] = d[i * 4]
      done({ w, h, t })
    })
    .catch(() => done(null))
  return undefined
}

/** The canvas's colour (currentColor) as RGB. */
function colourOf(el: Element): [number, number, number] {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 1
  const c = cv.getContext('2d')
  if (!c) return [0, 0, 0]
  c.fillStyle = '#000'
  c.fillStyle = getComputedStyle(el).color
  const v = String(c.fillStyle)
  if (v.startsWith('#')) return [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16)]
  const n = v.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0]
  return [n[0], n[1], n[2]]
}

/** What the canvas shows: the strand, the loop, how far it is drawn (drawState's at), and its map if decoded. */
export interface PenFrame {
  s: StrandArt
  name: string
  loop: number
  at: number
  map: TimeMap | undefined
}

/**
 * The canvas over one strand's svg. size() is told the svg's layout size (CSS px); draw() shows a frame, or nothing,
 * first laying the canvas where the svg is now (penPlace: on whole pixels, the drawing where the svg's lands). A loop
 * is rasterised once per place (and again when its map arrives); a frame only writes the loop's own box.
 */
export class PenCanvas {
  private css = { w: 0, h: 0 }
  private place: PenPlace | null = null
  private placed = ''
  private loops = new Map<string, { p: PenLoop; img: ImageData }>()
  private shown: { key: string; box: Box } | null = null
  private rgb: [number, number, number] | null = null
  private last: PenFrame | null = null
  /** The ink drawn in the last frame, and in full (for the checks: data-ink, data-full). */
  ink = 0
  private canvas: HTMLCanvasElement
  private svg: Element
  constructor(canvas: HTMLCanvasElement, svg: Element) {
    this.canvas = canvas
    this.svg = svg
  }

  size(w: number, h: number) {
    if (w === this.css.w && h === this.css.h) return
    this.css = { w, h }
    this.draw(this.last)
  }

  /** Lays the canvas over the svg as it is now (a new place clears the canvas and its loops). */
  private settle() {
    const dpr = window.devicePixelRatio || 1
    const { w, h } = this.css
    const r = this.svg.getBoundingClientRect()
    // scaled on the way (the pager's pop, 300 ms): its place on the page is not its layout's, so no pixel to match
    const scaled = Math.abs(r.width - w) > 0.01 || Math.abs(r.height - h) > 0.01
    const p = scaled ? penPlainPlace(w, h, dpr) : penPlace(r.left, r.top, w, h, dpr, SVG_SNAP)
    // the svg's size too: the drawing's scale (and so every loop's pixels) follows it
    const key = `${w} ${h} ${p.left} ${p.top} ${p.w} ${p.h} ${p.cw} ${p.ch} ${p.x0} ${p.y0} ${p.clip.x1} ${p.clip.y1}`
    if (key === this.placed) return
    this.placed = key
    this.place = p
    const s = this.canvas.style
    s.left = `${p.left}px`
    s.top = `${p.top}px`
    s.width = `${p.w}px`
    s.height = `${p.h}px`
    this.canvas.width = p.cw
    this.canvas.height = p.ch
    this.loops.clear()
    this.shown = null
  }

  draw(f: PenFrame | null) {
    this.last = f
    if (!this.css.w || !this.css.h) return
    if (f) this.settle()
    const g = this.canvas.getContext('2d')
    if (!g) return
    const key = f ? `${f.name}|${f.loop}|${f.map ? 'map' : 'line'}` : ''
    if (this.shown && (!f || this.shown.key !== key)) {
      const b = this.shown.box
      g.clearRect(b.x, b.y, b.w, b.h)
      this.shown = null
    }
    this.canvas.removeAttribute('data-loop')
    if (!f) {
      this.ink = 0
      this.canvas.setAttribute('data-ink', '0')
      return
    }
    let l = this.loops.get(key)
    if (!l) {
      const p = this.rasterise(f)
      if (!p) return
      this.rgb ??= colourOf(this.canvas)
      const img = g.createImageData(Math.max(1, p.box.w), Math.max(1, p.box.h))
      l = { p, img }
      this.loops.set(key, l)
    }
    this.ink = paintPen(l.p, f.at, this.rgb ?? colourOf(this.canvas), l.img.data)
    if (l.p.box.w && l.p.box.h) g.putImageData(l.img, l.p.box.x, l.p.box.y)
    this.shown = { key, box: l.p.box }
    this.canvas.setAttribute('data-loop', String(f.loop))
    this.canvas.setAttribute('data-box', `${l.p.box.x},${l.p.box.y},${l.p.box.w},${l.p.box.h}`)
    this.canvas.setAttribute('data-ink', this.ink.toFixed(1))
    this.canvas.setAttribute('data-full', l.p.full.toFixed(1))
  }

  /** The loop's ink at this size: its path filled, with the svg's 0.8 hairline, as the svg draws a finished loop. */
  private rasterise(f: PenFrame): PenLoop | null {
    const p = this.place
    if (!p) return null
    const { w, h } = this.css
    const m = toCanvas(f.s.box, w, h, w * (p.cw / p.w), h * (p.ch / p.h), p.x0, p.y0)
    const box = loopBox(f.s, f.loop, m, p.clip.x1, p.clip.y1, p.clip.x0, p.clip.y0)
    if (!box.w || !box.h) return { box, px: new Uint32Array(), cover: new Float32Array(), time: new Float32Array(), full: 0 }
    const c = document.createElement('canvas')
    c.width = box.w
    c.height = box.h
    const g = c.getContext('2d', { willReadFrequently: true })
    if (!g) return null
    g.setTransform(m.a, 0, 0, m.d, m.e - box.x, m.f - box.y)
    const path = new Path2D(f.s.loops[f.loop].d)
    g.fillStyle = '#000'
    g.strokeStyle = '#000'
    g.lineWidth = 0.8
    g.lineJoin = 'round'
    g.fill(path)
    g.stroke(path)
    const rgba = g.getImageData(0, 0, box.w, box.h).data
    c.width = c.height = 0 // as the maps' (timeMap)
    return penLoop(rgba, box, timeAt(f.s, f.loop, m, f.map))
  }
}
