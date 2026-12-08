// iPad brand art (symbol_261126_1.ai, label-design-261118-3-outlinedai.ai) and the pen-drawn strand.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { ICONS, SILHOUETTES, STRANDS, STRAND_TIME } from '../src/ipad/art.generated.ts'
import { drawState, glideMs, penEase, penLink, strandFor, timeCut } from '../src/ipad/strand/look.ts'
import { BLEED_FROM, BLEED_HOOK, bleed } from '../src/ipad/ui/bleed.ts'
import * as booth from '../src/booth/look.ts'
import { STRAND as BOOTH_STRAND, STRAND_DRAW as BOOTH_DRAW } from '../src/booth/art.generated.ts'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

test('each curl draws its own strand; ? types draw long-a', () => {
  assert.deepEqual(
    (['W', 'C', 'S', 'Q', 'N'] as const).map(strandFor),
    ['wavy', 'curly', 'spiral', 'a', 'a'],
  )
})

test('the eight designer icons, glyphs only', () => {
  assert.deepEqual(Object.keys(ICONS).sort(), ['discovery', 'exclamation', 'loop', 'question', 'return', 'spiral', 'symbol', 'wave'])
  for (const [name, art] of Object.entries(ICONS)) assert.ok(art.paths.length >= 1, `${name} has no paths`)
})

test('six label silhouettes, curl × length', () => {
  assert.deepEqual(Object.keys(SILHOUETTES).sort(), ['C-L', 'C-S', 'S-L', 'S-S', 'W-L', 'W-S'])
  for (const [id, art] of Object.entries(SILHOUETTES)) assert.ok(art.paths.length >= 1, `${id} has no paths`)
})

test('eight pattern tiles', () => {
  const files = readdirSync(new URL('../src/ipad/art/patterns/', import.meta.url)).filter((f) => f.endsWith('.svg')).sort()
  assert.deepEqual(files, ['p1.svg', 'p2.svg', 'p3.svg', 'p4.svg', 'p5.svg', 'p6.svg', 'p7.svg', 'p8.svg'])
})

for (const [name, s] of Object.entries(STRANDS)) {
  test(`strand ${name}: every loop has its drawing order and draw-time map`, () => {
    assert.ok(s.loops.length > 0)
    assert.equal(s.draw.length, s.loops.length)
    for (let i = 0; i < s.loops.length; i++) {
      const png = new URL(`../src/ipad/strand-time/${STRAND_TIME[name as keyof typeof STRANDS]}/${String(i).padStart(2, '0')}.png`, import.meta.url)
      assert.ok(existsSync(png), `missing ${png.pathname}`)
    }
  })

  test(`strand ${name}: straight at 0, fully curled at the end, drawn by a pen in between`, () => {
    const start = drawState(s, 0)
    assert.deepEqual([start.done, start.drawing], [0, null])
    const end = drawState(s, s.loops.length)
    assert.equal(end.drawing, null)
    assert.equal(end.done, s.loops.length)
    assert.ok(penLink(s, 0, 5).d.startsWith('M'))
  })
}

// wavy, curly and spiral are the designer's own long strands, divided into loops by scripts/ipad/extract_art.py
const OWN = { wavy: 9, curly: 14, spiral: 25 } as const

test('wavy, curly and spiral draw their own strands: 9 waves, 14 curls, 25 coils', () => {
  for (const [name, loops] of Object.entries(OWN) as [keyof typeof OWN, number][]) {
    const s = STRANDS[name]
    assert.equal(s.loops.length, loops, name)
    assert.equal(STRAND_TIME[name], name)
    const maps = readdirSync(new URL(`../src/ipad/strand-time/${name}/`, import.meta.url)).filter((f) => f.endsWith('.png'))
    assert.equal(maps.length, loops, `${name}: one draw-time map per loop`)
    assert.notDeepEqual(s.loops[0].d, STRANDS.a.loops[0].d, `${name} is not long-a`)
    assert.notEqual(s.tail, STRANDS.a.tail, `${name} is not long-a`)
  }
})

for (const name of Object.keys(OWN) as (keyof typeof OWN)[]) {
  const s = STRANDS[name]

  test(`strand ${name}: loops run left to right, meet, and end where the straight run meets the hook`, () => {
    s.loops.forEach(({ x0, x1 }, i) => {
      assert.ok(x0 < x1, `loop ${i}: x0 ${x0} < x1 ${x1}`)
      if (i) assert.ok(Math.abs(x0 - s.loops[i - 1].x1) <= 0.1, `loop ${i} starts where loop ${i - 1} ends`)
    })
    assert.equal(s.loops.at(-1)!.x1, s.bar.x1)
    assert.ok(s.bar.y0 < s.bar.y1)
  })

  test(`strand ${name}: each loop's pen line stays on its draw-time map and picks up where the last one left off`, () => {
    s.draw.forEach(({ line, time, hole }, i) => {
      const n = line.length / 5
      assert.ok(Number.isInteger(n) && n > 1 && n < 250, `loop ${i}: ${n} points (draw time is 8 bits)`)
      for (let j = 0; j < n; j++) {
        const [x, y] = [line[j * 5], line[j * 5 + 1]]
        assert.ok(x >= time.x && x <= time.x + time.width && y >= time.y && y <= time.y + time.height, `loop ${i} point ${j} off its map`)
      }
      if (i) {
        const prev = s.draw[i - 1].line
        const gap = Math.hypot(line[0] - prev[prev.length - 5], line[1] - prev[prev.length - 4])
        assert.ok(gap < 8, `loop ${i} starts ${gap.toFixed(1)} pt from where loop ${i - 1} ended`)
      }
      // the map is the tile at 4 px per point (PNG width and height from its header)
      const png = readFileSync(new URL(`../src/ipad/strand-time/${name}/${String(i).padStart(2, '0')}.png`, import.meta.url))
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [Math.round(time.width * 4), Math.round(time.height * 4)], `loop ${i} map size`)
      assert.equal(hole.length % 2, 0)
      // only curly's curls have a counter; waves and coils have none
      if (name === 'curly') assert.ok(hole.length >= 6, `curl ${i} has its hole`)
      else assert.equal(hole.length, 0, `${name} loop ${i} has no hole`)
    })
  })
}

// long-a is path for path the booth tester's strand (only the colour changed), so the iPad must draw it exactly as
// the booth does: same geometry, same drawing order, same draw-time maps, same pen.
test('long-a is the booth tester\'s strand, loop for loop', () => {
  const { draw, ...geometry } = STRANDS.a
  assert.equal(STRANDS.a.loops.length, 17)
  assert.deepEqual(geometry, BOOTH_STRAND)
  assert.deepEqual(draw, BOOTH_DRAW.loops)
})

test('long-a draws with the booth tester\'s draw-time maps, byte for byte', () => {
  const boothDir = new URL('../src/booth/strand-time/', import.meta.url)
  const ipadDir = new URL(`../src/ipad/strand-time/${STRAND_TIME.a}/`, import.meta.url)
  const names = readdirSync(boothDir).filter((f) => f.endsWith('.png')).sort()
  assert.equal(names.length, 17)
  assert.deepEqual(readdirSync(ipadDir).sort(), names)
  for (const f of names) assert.ok(readFileSync(new URL(f, ipadDir)).equals(readFileSync(new URL(f, boothDir))), `${f} differs from the booth's`)
})

test('long-a is drawn by the same pen as in the booth tester', () => {
  for (let k = -10; k <= 350; k++) {
    const t = k / 20
    assert.deepEqual(drawState(STRANDS.a, t), booth.drawState(t), `drawState at t = ${t}`)
  }
  STRANDS.a.draw.forEach(({ line }, loop) => {
    for (let upTo = 0; upTo <= line.length / 5; upTo++) {
      assert.deepEqual(penLink(STRANDS.a, loop, upTo), booth.penLink(loop, upTo), `penLink(${loop}, ${upTo})`)
    }
  })
})

test('the pen moves as in the booth tester', () => {
  for (const x of [0, 0.25, 0.5, 1]) assert.equal(penEase(x), booth.penEase(x))
  for (const n of [0, 1, 3.5, 17]) assert.equal(glideMs(n), booth.glideMs(n))
  for (const at of [0, 12.3, 140]) assert.deepEqual(timeCut(at), booth.timeCut(at))
})

test('the booth tester keeps its own art', () => {
  const committed = execFileSync('git', ['show', 'HEAD:src/booth/art.generated.ts'], { cwd: ROOT })
  assert.ok(readFileSync(new URL('../src/booth/art.generated.ts', import.meta.url)).equals(committed))
})

test("the bled strand: both ends off the row's edges, the loops on it (owner, 12/06 round 10)", () => {
  const xs = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number).filter((_, i) => i % 2 === 0)
  for (const [name, s] of Object.entries(STRANDS)) {
    const from = BLEED_FROM[name as keyof typeof BLEED_FROM]
    const to = s.bar.x1 - BLEED_HOOK
    const b = bleed(s, from)
    // the row shows [from, to]: the drawing starts left of it and ends right of it
    assert.ok(b.left < 0 && b.left + b.width > 1, name)
    assert.ok(Math.abs(b.left + ((from - s.box[0]) / (to - from))) < 1e-9, name)
    // the tail's flick starts off the left edge; the hook lies wholly off the right one
    assert.ok(Math.min(...xs(s.tail)) < from, `${name} tail`)
    assert.ok(Math.min(...xs(s.hook)) > to, `${name} hook ${Math.min(...xs(s.hook))} > ${to}`)
    // the first loop is on screen, near the left edge (on wavy, curly and spiral after the tail's own curl, which
    // the edge doesn't cut); the last one starts on it
    assert.ok(s.loops[0].x0 > from && s.loops[0].x0 - from < 150, `${name} first loop at ${s.loops[0].x0 - from}`)
    assert.ok(s.loops[s.loops.length - 1].x0 < to, `${name} last loop`)
    // the loops' dip under the straight run is a few units
    assert.ok(b.drop >= 0 && b.drop * (to - from) < 6, `${name} drop`)
  }
})
