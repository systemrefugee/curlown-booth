// Puts the illustrations in the illustration palette (src/content/illustration.ts).
//
//   node scripts/art/recolor.ts      (npm run art)
//
// Reads the designer's files in src/assets/art/designer and writes the app's copies
// to src/assets/art. Each file's first filled shapes are its flat background
// fields and take the v2 field colors listed in `fields` (FIELDS: chocolate,
// cream, oat); every other color maps to the illustration colors: the dark
// browns to ink, cream to paper, and every accent (sky, pink, lilac, sage,
// mustard, tomato) to the one sky accent.
import { readFileSync, writeFileSync } from 'node:fs'
import { ILLUSTRATION } from '../../src/content/illustration.ts'
import { palette } from '../../src/content/palette.ts'

const DIR = 'src/assets/art'
const JOBS = [
  // Lock screen: its stickers go sky on the chocolate field.
  { file: 'clutter', fields: [palette.chocolate], accentsToInk: false },
  // The designer's recolored artboards (40, 38, 41). Their few leftover pastel
  // specks sit inside dark shapes, so they join the ink. v2 sets the light
  // fields (lilac, sage, pink) to oat, the page color, so the drawings sit on
  // the page; cream would swallow their cream faces.
  { file: 'hair-everywhere', fields: [palette.oat, palette.chocolate], accentsToInk: false },
  { file: 'up-do', fields: [palette.oat], accentsToInk: true },
  { file: 'brewing', fields: [palette.oat], accentsToInk: true },
]
const DARK = new Set(['#502c1d', '#421b10', '#4b2e20'])
const CREAM = '#edebe8'
const SKY = new Set(['#a9c8db', '#afc7d9'])

const pct = (v: string) => Math.round(Number(v) * 2.55)
const hex = (r: number, g: number, b: number) => '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')

function recolor(svg: string, fields: string[], accentsToInk: boolean): { svg: string; changed: Record<string, number> } {
  const changed: Record<string, number> = {}
  const target = (from: string) => {
    if (DARK.has(from)) return ILLUSTRATION.ink
    if (from === CREAM) return ILLUSTRATION.paper
    if (SKY.has(from) || !accentsToInk) return ILLUSTRATION.accent
    return ILLUSTRATION.ink
  }
  let shape = 0
  const out = svg.replace(/<(path|rect|polygon|polyline|circle|ellipse)\b[^>]*>/g, (tag) => {
    const colorRe = /((?:fill|stroke)(?:="|:))(#[0-9a-fA-F]{6}|rgb\(([\d.]+)%, ?([\d.]+)%, ?([\d.]+)%\))/g
    if (!colorRe.test(tag)) return tag
    const field = fields[shape++]
    return tag.replace(colorRe, (_m, prefix: string, color: string, r?: string, g?: string, b?: string) => {
      const from = r ? hex(pct(r), pct(g!), pct(b!)) : color.toLowerCase()
      const to = field ?? target(from)
      const key = `${from}→${to}`
      changed[key] = (changed[key] ?? 0) + 1
      return `${prefix}${to}`
    })
  })
  return { svg: out, changed }
}

for (const job of JOBS) {
  const src = readFileSync(`${DIR}/designer/${job.file}.svg`, 'utf8')
  const { svg, changed } = recolor(src, job.fields, job.accentsToInk)
  writeFileSync(`${DIR}/${job.file}.svg`, svg)
  console.log(job.file, Object.entries(changed).map(([k, n]) => `${k} ×${n}`).join(', '))
}
