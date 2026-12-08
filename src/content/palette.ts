// The brand tokens: the brief's 16 plus clay, the face shading from
// Pattern_261101. Mirrors @theme in index.css; the canvas export reads colors
// from here so the PNG and the DOM always agree.
export const palette = {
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
} as const

export type Token = keyof typeof palette

export type Balance = 'balanced' | 'protein' | 'moisture' | 'both'
export type Level3 = 'low' | 'medium' | 'high'

function channels(hex: string): number[] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
}

// Halves round to even, which is how the brief's tint table was computed.
function roundHalfEven(x: number): number {
  const floor = Math.floor(x)
  if (Math.abs(x - floor - 0.5) < 1e-9) return floor % 2 === 0 ? floor : floor + 1
  return Math.round(x)
}

/** Mixes a token toward cream. strength 1 is the pure hue, 0 is cream. */
export function tint(hue: Token, strength: number): string {
  const base = channels(palette[hue])
  const cream = channels(palette.cream)
  const mixed = base.map((c, i) => roundHalfEven(c * strength + cream[i] * (1 - strength)))
  return '#' + mixed.map((c) => c.toString(16).padStart(2, '0').toUpperCase()).join('')
}

const balanceHue: Record<Balance, Token> = {
  balanced: 'sage',
  protein: 'pink',
  moisture: 'sky',
  both: 'lilac',
}

// Low porosity gets the full hue; higher porosity reads lighter.
const porosityStrength: Record<Level3, number> = { low: 1, medium: 0.7, high: 0.45 }

export function cardColor(balance: Balance, porosity: Level3): string {
  return tint(balanceHue[balance], porosityStrength[porosity])
}
