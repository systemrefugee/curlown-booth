import { test } from 'node:test'
import assert from 'node:assert/strict'
import { KEY_PAIRS, keyFrom, knobX, KNOB, nearestStop, SLIDERS, stopX, TRACK } from '../src/ipad/screens/keypad.ts'
import { COMBO_BG } from '../src/ipad/state.ts'
import { allLabelKeys, parseKey } from '../src/booth/result.ts'

test('a complete choice gives the label key', () => {
  assert.equal(keyFrom({ curl: 'W', thickness: 1, density: 3, length: 'L' }), 'W13-L')
  assert.equal(keyFrom({ curl: 'S', thickness: 3, density: 2, length: 'S' }), 'S32-S')
})

test('an incomplete choice gives null', () => {
  assert.equal(keyFrom({}), null)
  assert.equal(keyFrom({ curl: 'C', thickness: 2, density: 2 }), null)
  assert.equal(keyFrom({ thickness: 2, density: 2, length: 'L' }), null)
  assert.equal(keyFrom({ curl: 'C', density: 2, length: 'L' }), null)
  assert.equal(keyFrom({ curl: 'C', thickness: 2, length: 'L' }), null)
})

test('Q and N pass through', () => {
  assert.equal(keyFrom({ curl: 'Q', thickness: 2, density: 1, length: 'S' }), 'Q21-S')
  assert.equal(keyFrom({ curl: 'N', thickness: 1, density: 1, length: 'L' }), 'N11-L')
})

test('every key the keypad can build is a valid label key', () => {
  for (const key of allLabelKeys()) assert.equal(keyFrom(parseKey(key)), key)
})

test('keypad colours: a fixed pair per key, no pair or background twice in a row (owner, 12/05 round 7)', () => {
  for (const [row, keys] of Object.entries(KEY_PAIRS)) {
    const pairs = Object.values(keys) as number[]
    assert.equal(new Set(pairs).size, pairs.length, `${row}: a pair twice`)
    // every row has four keys or fewer, so their backgrounds can differ too (2 and 4 are both pink)
    assert.ok(pairs.length <= 4)
    assert.equal(new Set(pairs.map((p) => COMBO_BG[p])).size, pairs.length, `${row}: a background twice`)
    // the pairs are the five (STAMP_COMBOS); [열기] is the primary burgundy, outside them
    for (const p of pairs) assert.ok(p >= 0 && p < COMBO_BG.length)
  }
})

test('keypad colours: only 자라는 중 has the colour of the key above it (W; owner, 12/05 round 8: never picked together)', () => {
  // the keys' horizontal spans (fractions of the row), top to bottom; the hidden row shows only after ?
  const span = (n: number, i: number) => [i / n, (i + 1) / n] as const
  const rows = (['curl', 'hidden'] as const).map((r) => {
    const pairs = Object.values(KEY_PAIRS[r]) as number[]
    return pairs.map((p, i) => ({ bg: COMBO_BG[p], span: span(pairs.length, i), name: `${r}-${Object.keys(KEY_PAIRS[r])[i]}` }))
  })
  const [curl, hidden] = rows
  const clashes = hidden.flatMap((k) => curl.filter((u) => u.bg === k.bg && u.span[0] < k.span[1] && k.span[0] < u.span[1]).map((u) => `${u.name}/${k.name}`))
  assert.deepEqual(clashes, ['curl-W/hidden-Q'])
})

test('keypad: 굵기, 숱 and 길이 are sliders (owner, 12/05 round 8): lavender, periwinkle, pink; 길이 short on the left', () => {
  assert.deepEqual(Object.keys(KEY_PAIRS), ['curl', 'hidden'])
  assert.deepEqual(
    Object.entries(SLIDERS).map(([k, v]) => [k, v.colour, v.stops.join()]),
    [
      ['thickness', 'bg-lavender', '1,2,3'],
      ['density', 'bg-periwinkle', '1,2,3'],
      ['length', 'bg-pink', 'S,L'],
    ],
  )
  // the knob about 1.45 times the track
  assert.ok(Math.abs(KNOB / TRACK - 1.45) < 0.05)
})

test('slider stops: the ends a knob radius in, the rest evenly between', () => {
  assert.deepEqual([0, 1, 2].map((i) => stopX(i, 3, 896)), [32, 448, 864])
  assert.deepEqual([0, 1].map((i) => stopX(i, 2, 896)), [32, 864])
})

test('slider: a tap or a let-go lands on the nearest stop', () => {
  const W = 896
  // three stops at 32, 448, 864: the halfway points are 240 and 656
  assert.deepEqual([0, 32, 239, 241, 448, 655, 657, 864, 896].map((x) => nearestStop(x, 3, W)), [0, 0, 0, 1, 1, 1, 2, 2, 2])
  // two stops: the middle splits them
  assert.deepEqual([0, 447, 449, 896].map((x) => nearestStop(x, 2, W)), [0, 0, 1, 1])
  // past either end it stays on the end stop
  assert.equal(nearestStop(-50, 3, W), 0)
  assert.equal(nearestStop(2000, 3, W), 2)
})

test('slider: a dragged knob stays between the first and last stops', () => {
  assert.deepEqual([-10, 10, 32, 500, 864, 900].map((x) => knobX(x, 896)), [32, 32, 32, 500, 864, 864])
})

test('slider: the code from the sliders is the code from the old keys', () => {
  // the sliders give the same values the keys gave (1-3 and S/L), so keyFrom builds the same keys
  for (const t of SLIDERS.thickness.stops)
    for (const d of SLIDERS.density.stops)
      for (const l of SLIDERS.length.stops) assert.equal(keyFrom({ curl: 'S', thickness: t, density: d, length: l }), `S${t}${d}-${l}`)
})
