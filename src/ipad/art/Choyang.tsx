import type { CSSProperties } from 'react'
import { CHOYANG, CHOYANG_GLYPHS, CHOYANG_LINES } from './choyang.generated.ts'

/**
 * A 읽을거리 title in SD Choyang (owner, 12/06 round 14), drawn from outlines (choyang.generated.ts: the licensed font is
 * never shipped), line by line as the owner's file sets it (content/readingLook.ts). Like <Word>: sized by the font
 * size around it (a text-* class on it or its parent), in the text colour.
 *
 * The box runs from the first line's ascent to the last line's descent (the font's own metrics), so the first
 * baseline is CHOYANG.ascent em below its top and the last CHOYANG.descent em above its bottom; it is as wide as the
 * widest line (its steps included). `pitch` is the line pitch, `step` how much further right each line starts, both
 * in em; `align` puts the lines at the box's left, right or middle. Screen readers and the checks read the title.
 */
export function Choyang({
  lines,
  pitch,
  step = 0,
  align = 'left',
  className,
  style,
  'data-testid': testid,
}: {
  lines: readonly string[]
  pitch: number
  step?: number
  align?: 'left' | 'right' | 'center'
  className?: string
  style?: CSSProperties
  'data-testid'?: string
}) {
  const art = lines.map((t) => CHOYANG_LINES[t])
  const w = Math.max(...art.map((l, i) => (l?.advance ?? 0) + (align === 'left' ? i * step : 0)))
  const h = CHOYANG.ascent + (lines.length - 1) * pitch + CHOYANG.descent
  return (
    <svg
      viewBox={`0 ${-CHOYANG.ascent} ${w} ${h}`}
      width={`${w}em`}
      height={`${h}em`}
      className={className}
      // inline, so Tailwind's preflight (svg { display: block; vertical-align: middle }) can't move it
      style={{ display: 'block', overflow: 'visible', ...style }}
      role="img"
      aria-label={lines.join(' ')}
      focusable="false"
      data-testid={testid}
    >
      {lines.map((t, i) => {
        const l = art[i]
        if (!l) return null
        const x = align === 'left' ? i * step : align === 'right' ? w - l.advance : (w - l.advance) / 2
        return (
          <g key={i} transform={`translate(${x} ${i * pitch})`}>
            {[...t].map((c, k) => {
              const d = CHOYANG_GLYPHS[c]
              return d ? <path key={k} d={d} transform={`translate(${l.x[k]} 0)`} fill="currentColor" /> : null
            })}
          </g>
        )
      })}
    </svg>
  )
}
