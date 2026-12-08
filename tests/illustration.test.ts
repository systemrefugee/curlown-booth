import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ILLUSTRATION, FIELDS } from '../src/content/illustration.ts'
import { palette } from '../src/content/palette.ts'
import { illustrate, paint, stickerShapes } from '../src/ui/motifPaths.ts'

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

/** Every fill and stroke color in an SVG, as lowercase #rrggbb. */
function colors(svg: string): Set<string> {
  const out = new Set<string>()
  for (const m of svg.matchAll(/(?:fill|stroke)(?:="|:)(#[0-9a-fA-F]{6})/g)) out.add(m[1].toLowerCase())
  for (const m of svg.matchAll(/(?:fill|stroke)="rgb\(([\d.]+)%, ?([\d.]+)%, ?([\d.]+)%\)"/g)) {
    out.add('#' + [m[1], m[2], m[3]].map((v) => Math.round(Number(v) * 2.55).toString(16).padStart(2, '0')).join(''))
  }
  return out
}

test('the illustration palette is Pattern_261101: chocolate, pink skin, clay shade, cream, one sky accent', () => {
  assert.deepEqual(ILLUSTRATION, { ink: '#502C1D', skin: '#D2B4BA', shade: '#CC9085', paper: '#EDEBE8', accent: '#A9C8DB' })
  assert.deepEqual(FIELDS, ['chocolate', 'cream', 'oat'])
  assert.equal(ILLUSTRATION.ink, palette.chocolate)
  assert.equal(ILLUSTRATION.skin, palette.pink)
  assert.equal(ILLUSTRATION.shade, palette.clay)
  assert.equal(ILLUSTRATION.accent, palette.sky)
})

test('each illustration uses only the three illustration colors and its brand fields', () => {
  const allowed = new Set([...Object.values(ILLUSTRATION), ...FIELDS.map((f) => palette[f])].map((c) => c.toLowerCase()))
  for (const file of ['clutter', 'hair-everywhere', 'up-do', 'brewing']) {
    const extra = [...colors(read(`src/assets/art/${file}.svg`))].filter((c) => !allowed.has(c))
    assert.deepEqual(extra, [], file)
  }
})


test('decorative stickers go sky with chocolate lines; cream stays cream, chocolate stays chocolate', () => {
  const { ink, paper, accent } = ILLUSTRATION
  assert.deepEqual(illustrate(stickerShapes('star')).map((s) => [s.fill, s.stroke]), [[accent, ink]])
  assert.deepEqual(illustrate(stickerShapes('heart')).map((s) => [s.fill, s.stroke]), [[accent, ink]])
  assert.deepEqual(illustrate(stickerShapes('scrunchie')).map((s) => s.fill), [accent, paper])
  for (const s of illustrate(stickerShapes('squiggle'))) assert.ok(s.fill === undefined || s.fill === ink)
  const kinds = ['star', 'heart', 'squiggle', 'comb', 'towel', 'scrunchie', 'soap', 'spray', 'jar'] as const
  const used = new Set(kinds.flatMap((k) => illustrate(stickerShapes(k)).flatMap((s) => [s.fill, s.stroke])).filter(Boolean))
  assert.deepEqual([...used].sort(), [accent, paper, ink].sort())
})

test('paint resolves brand tokens and passes illustration hexes through', () => {
  assert.equal(paint('sky'), palette.sky)
  assert.equal(paint(ILLUSTRATION.accent), ILLUSTRATION.accent)
})
