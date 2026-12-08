// Curly's pen link (strokeLink, curly only) and the data it reads (draw[i].edge), and the draw-time maps' soft
// background. long-a, wavy and spiral keep the booth's pen (penLink), checked in ipadArt.test.ts.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
import { STRANDS, STRAND_TIME } from '../src/ipad/art.generated.ts'
import { boothPen, drawState, strokeLink } from '../src/ipad/strand/look.ts'

test('long-a, wavy and spiral keep the booth pen; only curly carries the stroke on', () => {
  assert.equal(boothPen('a'), true)
  assert.equal(boothPen('wavy'), true)
  assert.equal(boothPen('spiral'), true)
  assert.equal(boothPen('curly'), false)
  for (const name of ['a', 'wavy', 'spiral'] as const) {
    assert.equal(STRANDS[name].draw.some((d) => d.edge), false, `${name} has no leading edges: its pen does not read them`)
  }
})

for (const name of ['curly'] as const) {
  const s = STRANDS[name]
  test(`strand ${name}: a leading edge for every line point, on the loop's draw-time map`, () => {
    s.draw.forEach(({ line, edge, time }, i) => {
      assert.ok(edge, `loop ${i} has no edge`)
      assert.equal(edge.length, (line.length / 5) * 4, `loop ${i}: four numbers per line point`)
      for (let k = 0; k < edge.length; k += 2) {
        const [x, y] = [edge[k], edge[k + 1]]
        assert.ok(x >= time.x && x <= time.x + time.width && y >= time.y && y <= time.y + time.height, `loop ${i} edge ${k / 4} off its map`)
      }
    })
  })

  test(`strand ${name}: the link starts at the pen and lands on the straight part at the front`, () => {
    const barMid = (s.bar.y0 + s.bar.y1) / 2
    const hw1 = (s.bar.y1 - s.bar.y0) / 2
    for (let t = 0.05; t < s.loops.length; t += 0.05) {
      const { drawing, front } = drawState(s, t)
      if (!drawing) continue
      const { d } = strokeLink(s, drawing.loop, drawing.at, front)
      const pts = d.slice(1, -2).split(' L').map((p) => p.split(' ').map(Number))
      assert.ok(pts.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)), `t ${t.toFixed(2)}: not a number`)
      // the outline runs left side out to the bar, then right side back: the middle two points are the landing
      const m = pts.length / 2
      const [l, r] = [pts[m - 1], pts[m]]
      assert.ok((l[0] + r[0]) / 2 >= front - 0.01, `t ${t.toFixed(2)}: lands behind the front`)
      // in the last loop the straight part is all gone and the link runs into the hook instead
      if (front < s.bar.x1 - 1e-6) {
        assert.ok(Math.abs((l[1] + r[1]) / 2 - barMid) < 0.05, `t ${t.toFixed(2)}: lands off the straight part`)
        assert.ok(Math.abs(Math.hypot(l[0] - r[0], l[1] - r[1]) - 2 * hw1) < 0.05, `t ${t.toFixed(2)}: lands not as thick as the straight part`)
      }
      const { time } = s.draw[drawing.loop]
      const [sx, sy] = pts[0]
      assert.ok(sx >= time.x && sx <= time.x + time.width && sy >= time.y && sy <= time.y + time.height, `t ${t.toFixed(2)}: starts off the map`)
    }
  })
}

/** The pixels of an 8-bit greyscale PNG (as extract_art.py writes them: colour type 0, no interlace). */
function grey(file: URL): { w: number; h: number; px: Uint8Array } {
  const png = readFileSync(file)
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20)
  assert.deepEqual([png[24], png[25], png[28]], [8, 0, 0], 'an 8-bit greyscale PNG, not interlaced')
  const idat: Buffer[] = []
  for (let o = 8; o < png.length;) {
    const len = png.readUInt32BE(o), type = png.toString('latin1', o + 4, o + 8)
    if (type === 'IDAT') idat.push(png.subarray(o + 8, o + 8 + len))
    o += 12 + len
  }
  const raw = inflateSync(Buffer.concat(idat))
  const px = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) {
    const f = raw[y * (w + 1)], row = raw.subarray(y * (w + 1) + 1, (y + 1) * (w + 1))
    for (let x = 0; x < w; x++) {
      const a = x ? px[y * w + x - 1] : 0, b = y ? px[(y - 1) * w + x] : 0, c = x && y ? px[(y - 1) * w + x - 1] : 0
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c)
      const pred = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f]
      px[y * w + x] = (row[x] + pred) & 255
    }
  }
  return { w, h, px }
}

// Safari scales a map down with a filter that rings next to a big jump, which showed bits of the outline still to
// come as faint dotted lines; the maps of the iPad's own strands rise to their background instead of jumping to it
for (const name of ['curly', 'wavy', 'spiral'] as const) {
  test(`strand ${name}: the draw-time maps rise smoothly to their background`, () => {
    STRANDS[name].draw.forEach((_, i) => {
      const { w, h, px } = grey(new URL(`../src/ipad/strand-time/${STRAND_TIME[name]}/${String(i).padStart(2, '0')}.png`, import.meta.url))
      let worst = 0
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const v = px[y * w + x]
          if (v !== 255) continue
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy
            if (nx >= 0 && ny >= 0 && nx < w && ny < h) worst = Math.max(worst, 255 - px[ny * w + nx])
          }
        }
      }
      assert.ok(worst <= 8, `loop ${i}: the background jumps by ${worst}`)
    })
  })
}
