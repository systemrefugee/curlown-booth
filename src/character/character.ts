// Which of the designer's drawings a result card shows. Pure.
//
// The drawings are the designer's own (BI정리/SVG, cut out by
// scripts/art/characters.ts), one per curl type and length. They are drawn
// exactly as supplied: thickness and density never reshape the hair.
import type { CardData, HairType } from '../diagnosis/types.ts'

/** Length isn't diagnosed; the card has L / S marks, and 자라는 중 adds XS. Long by default. */
export type HairLength = 'long' | 'short' | 'extrashort'

export type CharacterKey = `${HairType}-${'long' | 'short'}` | `growing-${HairLength}`

export const CHARACTER_KEYS: CharacterKey[] = [
  'wavy-long',
  'wavy-short',
  'curly-long',
  'curly-short',
  'spiral-long',
  'spiral-short',
  'growing-long',
  'growing-short',
  'growing-extrashort',
]

export interface Character {
  key: CharacterKey
  /** The length actually drawn. */
  length: HairLength
  /** The lengths the card offers, in mark order. */
  lengths: HairLength[]
}

const CURL_LENGTHS: HairLength[] = ['long', 'short']
const GROWING_LENGTHS: HairLength[] = ['long', 'short', 'extrashort']

/** A ? card: the curl is still hidden (자라는 중, or 잘 모르겠어요 on the curl question). */
export const hiddenCurl = (card: Pick<CardData, 'curl'>) => card.curl === '?'

/**
 * A ? card has the designer's straight-hair drawings (app_?22_*) in three
 * lengths; every other card draws its curl type in two. A length the card
 * doesn't offer (XS on a curl card) shows the short drawing.
 */
export function characterFor(card: Pick<CardData, 'hair' | 'curl'>, length: HairLength): Character {
  const hidden = hiddenCurl(card)
  const lengths = hidden ? GROWING_LENGTHS : CURL_LENGTHS
  const drawn = lengths.includes(length) ? length : 'short'
  const key = (hidden ? `growing-${drawn}` : `${card.hair}-${drawn}`) as CharacterKey
  return { key, length: drawn, lengths }
}
