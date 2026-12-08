// Cuts the result-card characters out of the designer's full-screen exports,
// unchanged: no path is edited, scaled, or recolored.
//
//   node scripts/art/characters.ts      (npm run characters)
//
// The designer exports each result screen from Illustrator at 1179 × 2556
// (BI정리/SVG/app_<code>_<length>.svg) and keeps the card in one place on
// every artboard. This keeps only the character (hair, skin, clay shading,
// and the spirals' stroked strands) in document order, and crops it to the
// card's drawing square, so the app draws it exactly where the artwork does.
//
// Files are matched by name: the code's letter picks the drawing (w wavy,
// c curly, s spiral, ? or q for 자라는 중), the suffix the length (long,
// short, extrashort). The code's digits are only the artwork's sample.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'

const SOURCE = process.argv[2] ?? 'src/assets/character/designer'
const OUT = 'src/character/art'

/** The card's drawing square (CARD.art) in artboard units: card at (106.43, 634.77), 3 units per px. */
export const CROP = { x: 139.43, y: 711.27, side: 900 }

const LETTER: Record<string, string> = { w: 'wavy', c: 'curly', s: 'spiral', '?': 'growing', q: 'growing' }
const LENGTHS = ['long', 'short', 'extrashort']

/** The character's colors: chocolate hair, pink skin, clay shading. Everything else is page or card. */
const CHARACTER = new Set(['#502c1d', '#d2b4ba', '#cc9085'])

const color = (style: string, prop: 'fill' | 'stroke') => new RegExp(`(?:^|;)\\s*${prop}:\\s*(#[0-9a-f]{6}|none)`, 'i').exec(style)?.[1]?.toLowerCase()

/** Where a path starts: Illustrator writes an absolute M first. */
function start(d: string): { x: number; y: number } {
  const m = /^\s*M\s*([-\d.]+)[ ,]*([-\d.]+)/.exec(d)
  if (!m) throw new Error(`path without a leading M: ${d.slice(0, 40)}`)
  return { x: Number(m[1]), y: Number(m[2]) }
}

function extract(svg: string): string[] {
  const kept: string[] = []
  for (const m of svg.matchAll(/<path\b[^>]*\/>/g)) {
    const tag = m[0]
    const style = /\bstyle="([^"]*)"/.exec(tag)?.[1] ?? ''
    const fill = color(style, 'fill')
    const stroke = color(style, 'stroke')
    const drawn = (fill && CHARACTER.has(fill)) || (fill === 'none' && stroke && CHARACTER.has(stroke))
    if (!drawn) continue
    // Inside the card's drawing area: leaves out the buttons and the curl arrow below the card.
    const p = start(/\bd="([^"]*)"/.exec(tag)![1])
    if (p.y < CROP.y || p.y > CROP.y + CROP.side || p.x < CROP.x || p.x > CROP.x + CROP.side) continue
    kept.push(tag)
  }
  return kept
}

mkdirSync(OUT, { recursive: true })
const done = new Set<string>()
for (const file of readdirSync(SOURCE).sort()) {
  const m = /^app_([wcs?q])\d*_([a-z]+)\.svg$/i.exec(file)
  if (!m) continue
  const hair = LETTER[m[1].toLowerCase()]
  const length = m[2].toLowerCase()
  if (!LENGTHS.includes(length)) throw new Error(`${file}: unknown length ${length}`)
  const key = `${hair}-${length}`
  if (done.has(key)) throw new Error(`${file}: a second file for ${key}`)
  const paths = extract(readFileSync(`${SOURCE}/${file}`, 'utf8'))
  if (paths.length === 0) throw new Error(`${file}: no character found`)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${CROP.x} ${CROP.y} ${CROP.side} ${CROP.side}">\n${paths.join('\n')}\n</svg>\n`
  writeFileSync(`${OUT}/${key}.svg`, svg)
  done.add(key)
  console.log(`${key} ← ${file}: ${paths.length} paths`)
}
const expected = ['wavy', 'curly', 'spiral'].flatMap((h) => [`${h}-long`, `${h}-short`]).concat(LENGTHS.map((l) => `growing-${l}`))
const missing = expected.filter((k) => !done.has(k))
if (missing.length) throw new Error(`missing drawings: ${missing.join(', ')}`)
