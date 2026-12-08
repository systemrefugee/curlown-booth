// The v2 "Pattern" pieces, drawn from the designer's Pattern_261101 artwork:
// paper edges whose rhythm is a curl type, hand-cut blob buttons, the sky
// paperclip, the curl arrow, rating dots, the CURLOWN wordmark, and the
// letterspaced Latin row (WAVY | FINE | DENSE). Paths are the artwork's own,
// in its 393pt phone units.
import type { CSSProperties, ReactNode } from 'react'
import { brand } from '../content/copy'

// ——— paper edges ———

export type EdgePattern = 'wave' | 'curl' | 'spiral' | 'label'

/** Every edge is this deep; only its period changes. Mirrors index.css. */
export const EDGE_DEPTH = 7.34
export const EDGE_PERIOD: Record<EdgePattern, number> = { wave: 67.74, curl: 24.19, spiral: 10.93, label: 75.28 }

/** Classes for a bottom edge (or a top edge with `top`). The element needs a background color. */
export const edgeClass = (pattern: EdgePattern, top = false) => `${top ? 'edge-top' : 'edge'} edge-${pattern}`


// ——— blob buttons ———

/** The artwork's buttons are 52.52 tall: a rounded point at each end, a slight wobble along the top and bottom. */
const BLOB_H = 52.52
const BLOB_LEFT = {
  w: 24.9,
  d: 'M0.64 26.26C0.64 30.86 0 35.68 2.15 39.39C4.37 43.23 8.94 45.05 12.77 47.27C16.48 49.42 20.3 52.52 24.9 52.52L24.9 0C20.3 0 16.48 3.1 12.77 5.25C8.94 7.47 4.37 9.29 2.15 13.13C0 16.84 0.64 21.66 0.64 26.26Z',
}
const BLOB_MIDDLE = {
  w: 100.54,
  d: 'M0 0C16.76 0 16.76 2 33.51 2C50.27 2 50.27 0 67.03 0C83.79 0 83.79 2 100.54 2L100.54 50.52C83.78 50.52 83.78 52.52 67.02 52.52C50.27 52.52 50.27 50.52 33.51 50.52C16.76 50.52 16.76 52.52 0 52.52Z',
}
const BLOB_RIGHT = {
  w: 26.26,
  d: 'M0 50.52C4.6 50.52 9.41 51.16 13.13 49.01C16.96 46.79 18.79 42.22 21.01 38.39C23.16 34.67 26.26 30.86 26.26 26.26C26.26 21.66 23.16 17.85 21.01 14.13C18.79 10.3 16.96 5.73 13.13 3.51C9.41 1.37 4.6 2 0 2Z',
}

/** The share of the button height each pointed end takes. Labels pad by about this much. */
export const BLOB_END = BLOB_RIGHT.w / BLOB_H

/**
 * A blob filling its positioned parent, in currentColor: two fixed ends and a
 * middle that stretches to any width, so long labels never distort the points.
 */
export function BlobShape({ height, className }: { height: number; className?: string }) {
  const s = height / BLOB_H
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute inset-0 flex ${className ?? ''}`}>
      <svg width={BLOB_LEFT.w * s} viewBox={`0 0 ${BLOB_LEFT.w} ${BLOB_H}`} preserveAspectRatio="none" className="h-full shrink-0 fill-current">
        <path d={BLOB_LEFT.d} />
      </svg>
      {/* Overlaps both ends by 1px so no hairline seam shows at fractional widths. */}
      <svg viewBox={`0 0 ${BLOB_MIDDLE.w} ${BLOB_H}`} preserveAspectRatio="none" className="-mx-px h-full min-w-0 flex-1 fill-current">
        <path d={BLOB_MIDDLE.d} />
      </svg>
      <svg width={BLOB_RIGHT.w * s} viewBox={`0 0 ${BLOB_RIGHT.w} ${BLOB_H}`} preserveAspectRatio="none" className="h-full shrink-0 fill-current">
        <path d={BLOB_RIGHT.d} />
      </svg>
    </span>
  )
}

// ——— paperclip ———

const CLIP = [
  'M13.94 28.96C13.48 28.37 13.01 27.31 12.79 26.25C12.64 25.54 12.37 24.87 11.97 24.27L14.82 22.33C15.2 22.9 15.73 23.35 16.33 23.67C17.24 24.16 18.08 24.82 18.51 25.36C19.45 26.55 19.26 28.33 18.05 29.38C16.83 30.43 14.97 30.27 13.94 28.96',
  'M14.82 22.33C13.82 20.87 12.89 19.36 12.1 17.83C11.71 17.06 11.35 16.29 11.06 15.52C10.78 14.76 10.55 13.98 10.49 13.32C10.46 12.99 10.47 12.7 10.52 12.52C10.54 12.43 10.57 12.36 10.59 12.32C10.58 12.31 10.65 12.23 10.68 12.18C10.72 12.13 10.76 12.06 10.8 12.02C11.14 11.66 11.32 11.57 11.79 11.58C12.02 11.57 12.33 11.67 12.63 11.76C12.95 11.88 13.28 12.03 13.61 12.22C14.28 12.59 14.95 13.08 15.59 13.61L17.78 10.96C17.02 10.33 16.21 9.73 15.29 9.21C14.83 8.95 14.33 8.72 13.79 8.52C13.5 8.43 13.24 8.33 12.92 8.27L12.46 8.18L11.96 8.14C11.29 8.11 10.54 8.2 9.84 8.52C9.16 8.83 8.57 9.31 8.15 9.82C8.04 9.95 7.96 10.08 7.86 10.21C7.77 10.35 7.68 10.45 7.58 10.65C7.38 11 7.25 11.37 7.17 11.72C7 12.43 7.01 13.06 7.06 13.64C7.18 14.8 7.49 15.78 7.84 16.73C8.19 17.67 8.6 18.55 9.04 19.4C9.92 21.11 10.92 22.72 11.97 24.27Z',
  'M15.59 13.61C16.89 14.68 18.11 15.95 19.27 17.27C20.43 18.6 21.52 20 22.57 21.44C24.67 24.32 26.59 27.36 28.31 30.49L31.33 28.83C29.54 25.57 27.55 22.42 25.36 19.41C24.26 17.9 23.1 16.43 21.86 15.01C20.61 13.59 19.3 12.21 17.78 10.96Z',
  'M28.31 30.49C29.17 32.05 29.98 33.64 30.72 35.26C31.46 36.87 32.13 38.51 32.66 40.15C32.93 40.98 33.16 41.8 33.32 42.61C33.49 43.41 33.58 44.22 33.56 44.89C33.53 45.22 33.48 45.5 33.41 45.68C33.39 45.72 33.37 45.75 33.36 45.79C33.35 45.81 33.33 45.82 33.32 45.85C33.31 45.87 33.3 45.86 33.3 45.88C33.29 45.88 33.3 45.88 33.29 45.89L33.24 45.92L33.16 45.98C32.7 46.31 32.15 46.52 31.49 46.57L31.78 50C32.93 49.91 34.18 49.51 35.19 48.76L35.38 48.62L35.47 48.55C35.51 48.52 35.55 48.48 35.59 48.44C35.74 48.29 35.91 48.14 36.03 47.98C36.15 47.81 36.27 47.64 36.37 47.47C36.46 47.3 36.54 47.13 36.61 46.95C36.87 46.28 36.95 45.66 36.99 45.07C37.04 43.92 36.89 42.9 36.7 41.92C36.5 40.94 36.23 40.01 35.94 39.1C35.35 37.27 34.63 35.53 33.85 33.82C33.07 32.12 32.23 30.46 31.33 28.83Z',
  'M31.49 46.57C30.83 46.62 30.09 46.54 29.34 46.35C28.59 46.16 27.83 45.87 27.08 45.52C25.57 44.83 24.12 43.89 22.73 42.86C19.96 40.77 17.43 38.26 15.16 35.55L12.52 37.76C14.93 40.64 17.61 43.31 20.66 45.62C22.2 46.76 23.82 47.82 25.63 48.65C26.54 49.07 27.49 49.43 28.5 49.69C29.52 49.94 30.62 50.09 31.78 50Z',
  'M15.16 35.55C12.89 32.83 10.85 29.9 9.09 26.83C7.34 23.75 5.85 20.52 4.82 17.19L1.53 18.21C2.66 21.85 4.25 25.28 6.1 28.54C7.97 31.79 10.11 34.88 12.52 37.76Z',
  'M4.82 17.19C4.3 15.53 3.9 13.83 3.7 12.15C3.49 10.48 3.47 8.79 3.81 7.31C3.98 6.58 4.25 5.91 4.61 5.37C4.65 5.3 4.69 5.23 4.74 5.17L4.89 4.99C4.98 4.86 5.11 4.77 5.21 4.65C5.32 4.55 5.45 4.47 5.56 4.37L6 4.12C6.59 3.82 7.24 3.61 7.96 3.54C8.68 3.49 9.43 3.51 10.21 3.66L10.82 0.27C9.8 0.07 8.71 0.02 7.62 0.11C6.51 0.22 5.39 0.55 4.37 1.09C4.12 1.23 3.87 1.37 3.63 1.53C3.38 1.71 3.13 1.88 2.91 2.09C2.69 2.31 2.46 2.51 2.28 2.74L1.99 3.09C1.9 3.21 1.82 3.33 1.74 3.45C1.09 4.43 0.7 5.5 0.46 6.53C-0.01 8.62 0.04 10.64 0.28 12.58C0.52 14.52 0.97 16.39 1.53 18.21Z',
  'M10.21 3.66C11.75 3.93 13.32 4.58 14.83 5.36C16.33 6.15 17.78 7.12 19.17 8.18C21.95 10.3 24.5 12.79 26.82 15.47L29.43 13.21C26.97 10.39 24.28 7.75 21.26 5.44C19.75 4.29 18.15 3.22 16.43 2.31C16 2.09 15.57 1.86 15.11 1.67L14.44 1.36L13.74 1.1C13.29 0.9 12.79 0.77 12.32 0.62C12.07 0.54 11.82 0.49 11.57 0.43C11.32 0.37 11.08 0.3 10.82 0.27Z',
  'M26.82 15.47C29.14 18.16 31.26 21.03 33.1 24.07C33.57 24.82 34 25.59 34.44 26.37C34.86 27.15 35.28 27.92 35.68 28.72C36.48 30.32 37.22 31.94 37.89 33.59L41.08 32.28C40.37 30.55 39.59 28.85 38.76 27.18C38.35 26.35 37.9 25.52 37.46 24.7C36.99 23.88 36.53 23.07 36.04 22.27C34.09 19.07 31.87 16.05 29.43 13.21Z',
  'M37.89 33.59C39.23 36.88 40.32 40.27 41 43.71C41.33 45.42 41.55 47.15 41.59 48.85C41.62 49.7 41.58 50.53 41.49 51.35C41.4 52.16 41.25 52.95 41 53.67L44.27 54.76C44.61 53.75 44.8 52.73 44.91 51.74C45.02 50.74 45.06 49.74 45.03 48.77C44.99 46.82 44.74 44.92 44.38 43.05C43.64 39.33 42.49 35.74 41.08 32.28Z',
  'M41 53.67C40.52 55.11 39.7 56.25 38.54 56.72C37.33 57.26 35.67 57.35 34.03 57.18C32.38 57.02 30.69 56.62 29.05 56.1C27.39 55.58 25.77 54.92 24.21 54.16L22.7 57.25C24.41 58.09 26.18 58.8 28.01 59.38C29.83 59.96 31.72 60.41 33.7 60.6C34.69 60.7 35.7 60.74 36.75 60.65C37.79 60.55 38.87 60.34 39.94 59.87C40.21 59.76 40.47 59.6 40.73 59.46C40.99 59.31 41.24 59.12 41.49 58.94C41.71 58.75 41.94 58.56 42.15 58.35C42.34 58.13 42.55 57.92 42.73 57.69C43.44 56.78 43.93 55.77 44.27 54.76Z',
  'M17.63 55.65C18.3 56.14 19.47 56.56 20.58 56.67C21.32 56.74 22.03 56.93 22.7 57.25L24.21 54.16C23.61 53.87 23.11 53.41 22.73 52.86C22.17 52.03 21.51 51.28 21.01 50.92C20.46 50.53 19.82 50.42 19.16 50.52C18.82 50.56 18.48 50.66 18.14 50.81C17.8 50.95 17.46 51.15 17.16 51.41C16.85 51.68 16.62 51.99 16.48 52.35C16.34 52.7 16.29 53.11 16.33 53.51C16.42 54.32 16.89 55.13 17.63 55.65',
]
const CLIP_W = 45.2
const CLIP_H = 60.8

/** The sky paperclip that pins paper at a corner. Decorative. `height` is the artwork's 60.8 by default. */
export function Paperclip({ height = CLIP_H, className, style }: { height?: number; className?: string; style?: CSSProperties }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={(height * CLIP_W) / CLIP_H}
      height={height}
      viewBox={`0 0 ${CLIP_W} ${CLIP_H}`}
      className={`pointer-events-none fill-sky ${className ?? ''}`}
      style={style}
    >
      {CLIP.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  )
}

// ——— curl arrow ———

/** The spiral with an arrow head beside 다시 진단하기: a curl that comes round again. */
export function CurlArrow({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" width={(size * 15) / 20} height={size} viewBox="0 0 15 20" className={className}>
      <path
        d="M7.54 14.82C8.94 16.52 11.49 14.63 10.91 12.68C10.11 10 7.4 9.7 5.99 10.56C2.28 12.82 2.68 18.13 7.39 19.17C10.43 19.84 13.54 17.09 14.28 14.06C15.01 11.03 13.57 7.68 11.03 5.87C8.26 3.91 4.3 3.78 1.41 5.56"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.33}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M2.07 0.48L3.01 0.74L1.73 5.36L6.44 6.3L6.25 7.26L0.51 6.12Z" fill="currentColor" />
    </svg>
  )
}

// ——— dots ———

/** ●●○: `value` of three. The label beside it carries the meaning; the dots are decorative. */
export function Dots({ value, max = 3, size = 7.5, className }: { value: number; max?: number; size?: number; className?: string }) {
  return (
    <span aria-hidden="true" className={`inline-flex items-center gap-[2.5px] ${className ?? ''}`}>
      {Array.from({ length: max }, (_, i) => (
        <span
          key={i}
          className={`rounded-full border-chocolate ${i < value ? 'bg-chocolate' : 'border-[1.1px]'}`}
          style={{ width: size, height: size }}
        />
      ))}
    </span>
  )
}

// ——— type ———

/** CURLOWN in Styrene A Medium, tracked as in the artwork. Reads as 컬로운. */
export function Wordmark({ size = 34.4, className }: { size?: number; className?: string }) {
  return (
    <span
      role="img"
      aria-label="컬로운"
      className={`latin inline-block leading-none font-medium whitespace-nowrap ${className ?? ''}`}
      style={{ fontSize: size, letterSpacing: '0.072em', marginRight: '-0.072em' }}
    >
      CURLOWN
    </span>
  )
}

/** `your own curl recipe.`, lowercase, under the wordmark. */
export function Tagline({ size = 12.8, className }: { size?: number; className?: string }) {
  return (
    <span lang="en" className={`latin inline-block leading-none whitespace-nowrap ${className ?? ''}`} style={{ fontSize: size, letterSpacing: '0.077em' }}>
      {brand.tagline}
    </span>
  )
}

/**
 * WAVY | FINE | DENSE: Latin words spread across the full width with thin bars
 * between, as on the card's head. Decorative when the Korean carries the meaning.
 */
export function LatinRow({ items, size = 14, className, hidden = true }: { items: ReactNode[]; size?: number; className?: string; hidden?: boolean }) {
  return (
    <span
      {...(hidden ? { 'aria-hidden': true } : {})}
      className={`latin flex items-center justify-between uppercase leading-none whitespace-nowrap ${className ?? ''}`}
      style={{ fontSize: size, letterSpacing: '0.07em' }}
    >
      {items.flatMap((item, i) => [
        ...(i > 0 ? [<span key={`bar${i}`} className="font-light opacity-90">|</span>] : []),
        <span key={i}>{item}</span>,
      ])}
    </span>
  )
}
