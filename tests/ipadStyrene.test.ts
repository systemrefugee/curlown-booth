import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { allLabelKeys, describe } from '../src/booth/result.ts'
import { STAMP_QUESTIONS } from '../src/ipad/content/stamps.ts'
import { latinPhrases } from '../src/ipad/art/phrases.ts'
import { layout } from '../src/ipad/art/styreneLayout.ts'
import { GLYPHS } from '../src/ipad/art/glyphs.generated.ts'

// written by scripts/ipad/words.py after HarfBuzz shaped every string the same way (npm run ipad:words)
const FIXTURE: Record<string, { x: number[]; advance: number }> = JSON.parse(readFileSync(new URL('./fixtures/styrene-phrases.json', import.meta.url), 'utf8'))

test('every fixed English string has outlines and composes exactly as HarfBuzz shaped it', () => {
  const phrases = latinPhrases()
  // the generator checked this same list: a new string in the data needs npm run ipad:words
  assert.deepEqual(phrases, Object.keys(FIXTURE).sort(), 'phrases.ts and the checked fixture differ: run npm run ipad:words')
  for (const p of phrases) {
    const l = layout(p)
    assert.deepEqual(l.missing, [], p)
    assert.deepEqual(l.x, FIXTURE[p].x, p)
    assert.equal(l.advance, FIXTURE[p].advance, p)
  }
})

test('every reachable code renders: the label, the stamps and their names', () => {
  const phrases = new Set(latinPhrases())
  assert.ok(![...phrases].some((p) => p.startsWith('RECIPE FOR')), 'RECIPE FOR left the label (12/05 round 5)')
  for (const k of allLabelKeys()) {
    const { code, triad } = describe(k)
    assert.ok(phrases.has(code), k)
    for (const w of triad) assert.ok(phrases.has(w), `${k} ${w}`)
  }
  for (const q of Object.values(STAMP_QUESTIONS)) {
    assert.ok(phrases.has(q.title))
    for (const o of q.options) assert.ok(phrases.has(o.letter) && phrases.has(o.en), o.en)
  }
  for (const code of ['?11', 'W33', 'C22', 'S13']) assert.ok(phrases.has(code), code)
})

test('composition: kerning is added to the first glyph, tracking between glyphs only', () => {
  const plain = layout('W22')
  const tracked = layout('W22', 0.3)
  assert.equal(tracked.x[1], plain.x[1] + 0.3)
  assert.equal(tracked.advance, Math.round((plain.advance + 0.6) * 1e4) / 1e4)
  assert.ok(layout('?').top > GLYPHS['?'].top - 1e-9)
  assert.deepEqual(layout('a/·').missing, ['a', '/', '·'])
})
