import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { CHARACTER_KEYS, characterFor } from '../src/character/character.ts'
import { cardEdge } from '../src/diagnosis/cardLayout.ts'
import { scoreDiagnosis } from '../src/diagnosis/score.ts'
import { examples, variants } from '../src/content/sample.ts'
import { characterCaption, drawingCaption } from '../src/content/copy.ts'
import { ILLUSTRATION } from '../src/content/illustration.ts'

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const drawing = (key: string) => read(`src/character/art/${key}.svg`)
const card = (curl: 'W' | 'C' | 'S', thickness: 1 | 2 | 3, density: 1 | 2 | 3) =>
  scoreDiagnosis({ ...variants.basic.answers, pattern: curl, thickness, density })

test('the curl type picks the drawing and the length picks its file', () => {
  assert.equal(characterFor(card('W', 2, 2), 'short').key, 'wavy-short')
  assert.equal(characterFor(card('C', 2, 2), 'long').key, 'curly-long')
  assert.equal(characterFor(card('S', 2, 2), 'short').key, 'spiral-short')
  assert.equal(characterFor(card('S', 2, 2), 'long').key, 'spiral-long')
})

test('thickness and density never reshape the hair: one drawing per type and length', () => {
  for (const curl of ['W', 'C', 'S'] as const) {
    const keys = new Set([1, 2, 3].flatMap((t) => [1, 2, 3].map((d) => characterFor(card(curl, t as 1, d as 1), 'long').key)))
    assert.equal(keys.size, 1, curl)
  }
})

test('a curl card offers L and S; XS falls back to the short drawing', () => {
  const c = characterFor(card('C', 2, 2), 'extrashort')
  assert.deepEqual(c.lengths, ['long', 'short'])
  assert.equal(c.length, 'short')
  assert.equal(c.key, 'curly-short')
})

test('a ? card (자라는 중, or 잘 모르겠어요) draws the hidden curl in L, S, or XS', () => {
  const growing = scoreDiagnosis({ ...variants.growing.answers, pattern: 'S' })
  assert.equal(growing.curl, '?')
  assert.deepEqual(characterFor(growing, 'long').lengths, ['long', 'short', 'extrashort'])
  assert.equal(characterFor(growing, 'long').key, 'growing-long')
  assert.equal(characterFor(growing, 'short').key, 'growing-short')
  assert.equal(characterFor(growing, 'extrashort').key, 'growing-extrashort')
  const unknown = scoreDiagnosis({ ...variants.basic.answers, pattern: 'unknown' })
  assert.equal(characterFor(unknown, 'short').key, 'growing-short')
})

test('the card edge is the curl type, or for a ? card the length, as in the artwork', () => {
  assert.equal(cardEdge(card('W', 1, 3), 'long'), 'wave')
  assert.equal(cardEdge(card('C', 2, 2), 'short'), 'curl')
  assert.equal(cardEdge(card('S', 2, 2), 'long'), 'spiral')
  const growing = scoreDiagnosis(variants.growing.answers)
  assert.equal(cardEdge(growing, 'long'), 'wave')
  assert.equal(cardEdge(growing, 'short'), 'curl')
  assert.equal(cardEdge(growing, 'extrashort'), 'spiral')
})

test('there is one drawing file per key, and nothing else', () => {
  const files = readdirSync(new URL('../src/character/art', import.meta.url)).sort()
  assert.deepEqual(files, [...CHARACTER_KEYS].map((k) => `${k}.svg`).sort())
})

test("every drawing is the designer's paths, verbatim, in the card's drawing square", () => {
  const source: Record<string, string> = {
    'wavy-long': 'app_w13_long',
    'wavy-short': 'app_w13_short',
    'curly-long': 'app_c22_long',
    'curly-short': 'app_c31_short',
    'spiral-long': 'app_s22_long',
    'spiral-short': 'app_s22_short',
    'growing-long': 'app_q22_long',
    'growing-short': 'app_q22_short',
    'growing-extrashort': 'app_q22_extrashort',
  }
  for (const key of CHARACTER_KEYS) {
    const svg = drawing(key)
    const original = read(`src/assets/character/designer/${source[key]}.svg`)
    assert.match(svg, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="139.43 711.27 900 900">/, key)
    const paths = svg.match(/<path\b[^>]*\/>/g) ?? []
    assert.ok(paths.length > 10, key)
    for (const p of paths) assert.ok(original.includes(p), `${key}: a path not in ${source[key]}`)
  }
})

test('the drawings use only the character colors: chocolate hair, pink skin, clay shading', () => {
  const allowed = new Set([ILLUSTRATION.ink, ILLUSTRATION.skin, ILLUSTRATION.shade].map((c) => c.toLowerCase()))
  for (const key of CHARACTER_KEYS) {
    for (const m of drawing(key).matchAll(/(?:fill|stroke):(#[0-9a-f]{6})/gi)) assert.ok(allowed.has(m[1].toLowerCase()), `${key}: ${m[1]}`)
  }
})

test('example cards keep their codes and draw the right file', () => {
  const expected = { W11: 'wavy-short', C23: 'curly-long', S32: 'spiral-long', S21: 'spiral-short', G23: 'growing-long' } as const
  assert.deepEqual(Object.keys(examples), Object.keys(expected))
  for (const [id, key] of Object.entries(expected)) {
    const ex = examples[id as keyof typeof examples]
    assert.equal(characterFor(scoreDiagnosis(ex.answers), ex.length).key, key, id)
  }
})

test('captions name the code, the drawing, and the card meaning', () => {
  const caption = (id: keyof typeof examples) => {
    const c = scoreDiagnosis(examples[id].answers)
    return characterCaption(c, characterFor(c, examples[id].length))
  }
  assert.equal(caption('W11'), 'W11 · 물결 짧은 머리 · 수분 부족 · 저다공성')
  assert.equal(caption('G23'), '?23 · 숨은 컬 긴 머리 · 균형 · 저다공성')
  assert.equal(drawingCaption('spiral-short'), 'S · 강곱슬 · 짧은 머리')
  assert.equal(drawingCaption('growing-extrashort'), '? · 숨은 컬 · 아주 짧은 머리')
})
