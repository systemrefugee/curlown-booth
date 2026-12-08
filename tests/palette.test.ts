import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cardColor, palette, tint } from '../src/content/palette.ts'

test('palette holds the 16 brief tokens plus clay from Pattern_261101', () => {
  assert.deepEqual(palette, {
    cream: '#EDEBE8',
    oat: '#DCD3C4',
    stone: '#BBB6AB',
    sand: '#AF9F85',
    cocoa: '#765C44',
    chocolate: '#502C1D',
    ink: '#161313',
    pink: '#D2B4BA',
    clay: '#CC9085',
    lilac: '#C4B1C6',
    sage: '#A8B49B',
    mustard: '#D6AD56',
    tomato: '#B64038',
    sky: '#A9C8DB',
    slate: '#6E879A',
    denim: '#546678',
    charcoal: '#363E46',
  })
})

test('tint at full strength returns the hue unchanged', () => {
  assert.equal(tint('sage', 1), '#A8B49B')
})

test('cardColor matches the plan table for every balance and porosity', () => {
  const table = {
    balanced: ['#A8B49B', '#BDC4B2', '#CED2C5'],
    protein: ['#D2B4BA', '#DAC4C8', '#E1D2D3'],
    moisture: ['#A9C8DB', '#BDD2DF', '#CEDBE2'],
    both: ['#C4B1C6', '#D0C2D0', '#DBD1D9'],
  } as const
  for (const [balance, [low, medium, high]] of Object.entries(table)) {
    const b = balance as keyof typeof table
    assert.equal(cardColor(b, 'low'), low, `${b} low`)
    assert.equal(cardColor(b, 'medium'), medium, `${b} medium`)
    assert.equal(cardColor(b, 'high'), high, `${b} high`)
  }
})
