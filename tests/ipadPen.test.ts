// The loop being drawn, painted on a canvas (src/ipad/strand/pen.ts; owner, 12/06 round 15: drawn through an SVG mask
// fed by an feImage filter, it never showed on the iPad). The pure parts: the viewBox mapping, the map's sampling, and
// the pen's pixels from a real draw-time map.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
import { STRANDS, STRAND_TIME } from '../src/ipad/art.generated.ts'
import { drawState, timeCut } from '../src/ipad/strand/look.ts'
import { loopBox, paintPen, penLoop, penPlace, penPlainPlace, sampleMap, timeAt, toCanvas, type TimeMap } from '../src/ipad/strand/pen.ts'

/** An 8-bit greyscale PNG's pixels (extract_art.py's maps: colour type 0, no interlace). */
function grey(file: URL): TimeMap {
  const png = readFileSync(file)
  const w = png.readUInt32BE(16),
    h = png.readUInt32BE(20)
  const idat: Buffer[] = []
  for (let o = 8; o < png.length;) {
    const len = png.readUInt32BE(o),
      type = png.toString('latin1', o + 4, o + 8)
    if (type === 'IDAT') idat.push(png.subarray(o + 8, o + 8 + len))
    o += 12 + len
  }
  const raw = inflateSync(Buffer.concat(idat))
  const t = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) {
    const f = raw[y * (w + 1)],
      row = raw.subarray(y * (w + 1) + 1, (y + 1) * (w + 1))
    for (let x = 0; x < w; x++) {
      const a = x ? t[y * w + x - 1] : 0,
        b = y ? t[(y - 1) * w + x] : 0,
        c = x && y ? t[(y - 1) * w + x - 1] : 0
      const p = a + b - c,
        pa = Math.abs(p - a),
        pb = Math.abs(p - b),
        pc = Math.abs(p - c)
      const pred = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f]
      t[y * w + x] = (row[x] + pred) & 255
    }
  }
  return { w, h, t }
}

test('the canvas maps the viewBox as the svg does (xMidYMid meet), into its bitmap', () => {
  // a 200 x 20 drawing in a 100 x 100 box at 2x: scaled by 0.5, centred down; 1 drawing unit = 1 bitmap pixel
  const m = toCanvas([10, 5, 200, 20], 100, 100, 200, 200)
  assert.deepEqual([m.a * 10 + m.e, m.d * 5 + m.f], [0, 90])
  assert.deepEqual([m.a * 210 + m.e, m.d * 25 + m.f], [200, 110])
  // the strand in its bled row: width and height in the drawing's ratio, so no offsets
  const s = STRANDS.curly
  const w = 1300.5
  const h = (w * s.box[3]) / s.box[2]
  const r = toCanvas(s.box, w, h, Math.round(w * 2), Math.round(h * 2))
  assert.ok(Math.abs(r.a * s.box[0] + r.e) < 1e-9 && Math.abs(r.a * (s.box[0] + s.box[2]) + r.e - Math.round(w * 2)) < 1e-9)
})

test("the canvas lies on whole CSS pixels and draws from where each engine snaps the svg (penPlace)", () => {
  // the steps pager's strand as laid out at 1024 wide (rect15.mjs): its svg at (-50.265625, 152.359375), 1208.875 x 56.53125
  const [l, t, w, h] = [-50.265625, 152.359375, 1208.875, 56.53125]
  const wk = penPlace(l, t, w, h, 2, 'device')
  // the canvas at (-51, 152) on the page, 1211 x 58 CSS px, 1:1 with the device pixels
  assert.deepEqual([l + wk.left, t + wk.top, wk.w, wk.h, wk.cw, wk.ch], [-51, 152, 1211, 58, 2422, 116])
  // WebKit draws the svg from (-100.53, 304.72) rounded to the device pixel: (-101, 305), 1 bitmap px in each way
  assert.deepEqual([wk.x0, wk.y0], [1, 1])
  // and clips it there: down to 417.78 → 418, 113 rows
  assert.deepEqual(wk.clip, { x0: 1, y0: 1, x1: 1 + (Math.round((l + w) * 2) - Math.round(l * 2)), y1: 114 })
  // Blink from its origin rounded to the CSS pixel: (-50, 152), so 2 bitmap px in, and none down
  const bl = penPlace(l, t, w, h, 2, 'css')
  assert.deepEqual([bl.x0, bl.y0, bl.clip.y1], [2, 0, 2 * (Math.round(t + h) - 152)])
  // on whole pixels already: the canvas is the svg's box less nothing, and draws from its corner
  const at = penPlace(152, 585, 720, 100, 2, 'device')
  assert.deepEqual([at.left, at.top, at.x0, at.y0, at.clip.x1, at.clip.y1], [0, 0, 0, 0, 1440, 200])
  // a box scaled on the way: just the svg's box
  assert.deepEqual(penPlainPlace(100.5, 20.25, 2), { left: 0, top: 0, w: 100.5, h: 20.25, cw: 201, ch: 41, x0: 0, y0: 0, clip: { x0: 0, y0: 0, x1: 201, y1: 41 } })
})

test('the map is sampled bilinearly at pixel centres, and is never (255) off the map', () => {
  const m: TimeMap = { w: 2, h: 2, t: Uint8Array.from([0, 100, 200, 50]) }
  assert.equal(sampleMap(m, 0.5, 0.5), 0)
  assert.equal(sampleMap(m, 1.5, 1.5), 50)
  assert.equal(sampleMap(m, 1, 0.5), 50)
  assert.equal(sampleMap(m, 1, 1), 87.5)
  assert.equal(sampleMap(m, -5, 0.5), 255)
  assert.equal(sampleMap(m, 0.5, 9), 255)
})

for (const name of ['curly', 'wavy', 'spiral', 'a'] as const) {
  test(`strand ${name}: the pen's pixels grow with the pen, never back, and are the whole loop when it is done`, () => {
    const s = STRANDS[name]
    // the canvas at the map's own resolution (4 px a point), the strand at its place
    const W = s.box[2] * 2
    const H = s.box[3] * 2
    const m = toCanvas(s.box, W, H, W * 2, H * 2)
    for (const loop of [0, Math.floor(s.loops.length / 2)]) {
      const map = grey(new URL(`../src/ipad/strand-time/${STRAND_TIME[name]}/${String(loop).padStart(2, '0')}.png`, import.meta.url))
      const box = loopBox(s, loop, m, Math.round(W * 2), Math.round(H * 2))
      const time = timeAt(s, loop, m, map)
      const n = s.draw[loop].line.length / 5
      // the loop's ink: here, wherever its map holds one of its line points (the canvas fills the path, which the map covers)
      const rgba = new Uint8ClampedArray(box.w * box.h * 4)
      for (let j = 0; j < box.h; j++) for (let i = 0; i < box.w; i++) if (time(box.x + i, box.y + j) <= n - 1) rgba[(j * box.w + i) * 4 + 3] = 255
      const p = penLoop(rgba, box, time)
      assert.ok(p.full > 1000, `loop ${loop}: ${p.full} px of ink`)
      const out = new Uint8ClampedArray(box.w * box.h * 4)
      let last = 0
      for (let k = 1; k <= 40; k++) {
        const t = loop + k / 40
        const d = drawState(s, t)
        const at = d.drawing?.at ?? n
        const ink = paintPen(p, at, [79, 12, 40], out)
        assert.ok(ink >= last - 1e-6, `loop ${loop}: ink went back at ${t} (${ink} < ${last})`)
        if (d.drawing) assert.ok(ink > 0, `loop ${loop}: no ink with the pen at ${at.toFixed(2)} of ${n}`)
        last = ink
      }
      assert.ok(Math.abs(paintPen(p, n, [79, 12, 40], out) - p.full) < 1e-3, `loop ${loop}: drawn in full when its pen is done`)
      // the cut is the SVG mask's: timeCut's transfer on the map's grey, clamped
      const { slope, intercept } = timeCut(n / 2)
      const k = p.px.length >> 1
      paintPen(p, n / 2, [79, 12, 40], out)
      assert.equal(out[p.px[k] * 4 + 3], Math.round(255 * Math.min(1, Math.max(0, (slope * p.time[k]) / 255 + intercept))))
      assert.deepEqual([...out.subarray(p.px[k] * 4, p.px[k] * 4 + 3)], [79, 12, 40])
    }
  })
}

test('without its map (not decoded yet), the pen goes left to right along the loop', () => {
  const s = STRANDS.curly
  const m = toCanvas(s.box, s.box[2], s.box[3], s.box[2], s.box[3])
  const time = timeAt(s, 2, m, undefined)
  const { line } = s.draw[2]
  const xs = Array.from({ length: line.length / 5 }, (_, j) => line[j * 5])
  const lo = Math.min(...xs),
    hi = Math.max(...xs)
  const px = (x: number) => m.a * x + m.e
  assert.ok(time(px(lo) - 2, 0) === 0 && time(px(hi) + 2, 0) === line.length / 5 - 1)
  assert.ok(time(px((lo + hi) / 2), 0) > 0 && time(px((lo + hi) / 2), 0) < line.length / 5 - 1)
})

test('the strand draws no SVG filter, feImage or mask: nothing the iPad leaves blank', () => {
  const src = readFileSync(new URL('../src/ipad/strand/CurlStrand.tsx', import.meta.url), 'utf8').replace(
    /\/\/.*|\/\*[\s\S]*?\*\/|\{\/\*[\s\S]*?\*\/\}/g,
    '',
  )
  for (const bad of ['<filter', '<feImage', '<mask', 'mask=', 'filter=']) assert.ok(!src.includes(bad), `CurlStrand.tsx has ${bad}`)
  assert.ok(src.includes('<canvas'), 'the pen is a canvas')
})
