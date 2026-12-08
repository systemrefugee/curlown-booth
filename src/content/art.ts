// Art registry. Files are imported so Vite hashes them and applies the deploy
// base. Illustrations are the designer's drawings in the illustration palette
// (scripts/art/recolor.ts writes them from src/assets/art/designer); the app never
// filters, outlines, or edits them further.
import type { Token } from './palette'
import clutterUrl from '../assets/art/clutter.svg'
import hairEverywhereUrl from '../assets/art/hair-everywhere.svg'
import upDoUrl from '../assets/art/up-do.svg'
import brewingUrl from '../assets/art/brewing.svg'
import wordmarkUrl from '../assets/art/wordmark.svg'
import symbolUrl from '../assets/art/symbol.svg'

export interface ArtEntry {
  url: string
  /** Intrinsic artboard size in pt. */
  width: number
  height: number
  /** viewBox that trims each artboard to its own clip rect. */
  trim: [number, number, number, number]
  /** Korean alt text, or null when decorative. */
  alt: string | null
  /** Surface the art's own background matches. */
  panel?: Token
}

export const art = {
  clutter: {
    url: clutterUrl,
    width: 841.89,
    height: 595.276,
    trim: [0, 0, 841.89, 595.276],
    alt: '컬로운 로고 둘레에 빗과 리본, 핀이 흩어진 그림',
    panel: 'chocolate',
  },
  hairEverywhere: {
    url: hairEverywhereUrl,
    width: 348.53,
    height: 228.71,
    trim: [0, 0, 348.53, 228.71],
    alt: '머리카락 속에 컬로운 로고와 빗, 핀이 가득한 옆모습 소녀 그림',
    panel: 'chocolate',
  },
  upDo: {
    url: upDoUrl,
    width: 228.71,
    height: 332.2,
    trim: [0, 0, 228.71, 332.2],
    alt: '컬로운 로고가 담긴 커다란 올림머리 소녀 그림',
    panel: 'sage',
  },
  brewing: {
    url: brewingUrl,
    width: 675.67,
    height: 615.28,
    // A portrait crop around the girl, at the proportions the app's layouts use.
    trim: [146, 0, 384, 615.28],
    alt: '곱슬머리 소녀가 비밀 레시피 책을 보며 냄비를 젓는 그림',
    panel: 'pink',
  },
  wordmark: {
    url: wordmarkUrl,
    width: 253.8,
    height: 75.7596,
    trim: [0, 0, 253.8, 75.7596],
    alt: '컬로운',
  },
  symbol: {
    url: symbolUrl,
    width: 108.294,
    height: 134.96,
    trim: [0, 0, 108.294, 134.96],
    alt: null,
  },
} satisfies Record<string, ArtEntry>

export type ArtId = keyof typeof art
