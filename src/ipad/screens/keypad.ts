// Pure logic of the code keypad: the four chosen rows → a label key.
import { labelKey, type CurlKey, type LabelKey, type Length, type Level } from '../../booth/result.ts'

export interface KeypadChoice {
  curl?: CurlKey
  thickness?: Level
  density?: Level
  length?: Length
}

/** The label key once all four rows are chosen, otherwise null. Q and N (the two meanings of "?") pass through. */
export function keyFrom(choice: KeypadChoice): LabelKey | null {
  return labelKey({
    curl: choice.curl ?? null,
    thickness: choice.thickness ?? null,
    density: choice.density ?? null,
    length: choice.length ?? null,
  })
}


/**
 * The curl keys' colour pairs, fixed (owner, 12/05 round 7; indexes into STAMP_COMBOS: 0 periwinkle, 1 lavender, 2 pink
 * with lemon, 3 burgundy with lavender, 4 pink with burgundy). A key shows it once picked. No pair or background repeats
 * within a row; 자라는 중 sits under W in the same periwinkle, which the owner is fine with (12/05 round 8: the two are
 * never picked together). The bottom row's [열기] keeps the primary burgundy, outside the rotation. 굵기, 숱 and 길이 are
 * sliders since round 8 (SLIDERS).
 */
export const KEY_PAIRS = {
  curl: { W: 0, C: 1, S: 2, '?': 3 },
  hidden: { Q: 0, N: 1 },
} as const

/**
 * 굵기, 숱 and 길이 as sliders (owner, 12/05 round 8, after a reference of three pill tracks with a burgundy knob): a
 * track in its colour across the row, its stops left to right, 1 2 3 for 굵기 and 숱, short then long for 길이 (S on the
 * left, L on the right: the chips had L first). The knob shows once a stop is picked.
 */
export const SLIDERS = {
  thickness: { colour: 'bg-lavender', stops: [1, 2, 3] as Level[] },
  density: { colour: 'bg-periwinkle', stops: [1, 2, 3] as Level[] },
  length: { colour: 'bg-pink', stops: ['S', 'L'] as Length[] },
} as const

/** The track's height and the knob's diameter (about 1.45 times the track, as in the reference), px. */
export const TRACK = 44
export const KNOB = 64

/**
 * Where stop i of n sits across a slider `width` px wide: its centre, px from the left. The first and last stops are a
 * knob's radius in from the ends, so the knob never leaves the row; the track runs from (KNOB - TRACK) / 2 in, so its
 * round ends sit under the knob there.
 */
export function stopX(i: number, n: number, width: number): number {
  return KNOB / 2 + (n > 1 ? (i / (n - 1)) * (width - KNOB) : 0)
}

/** The stop nearest to x (px from the slider's left): a tap anywhere on the track, or a dragged knob let go. */
export function nearestStop(x: number, n: number, width: number): number {
  if (n <= 1 || width <= KNOB) return 0
  const i = Math.round(((x - KNOB / 2) / (width - KNOB)) * (n - 1))
  return Math.min(n - 1, Math.max(0, i))
}

/** Where a dragged knob's centre may go: between the first and last stops. */
export const knobX = (x: number, width: number) => Math.min(width - KNOB / 2, Math.max(KNOB / 2, x))
