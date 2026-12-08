import { GLYPHS } from './glyphs.generated.ts'
import { layout } from './styreneLayout.ts'

/**
 * A fixed English string (a code, a stamp name, minutes, a date…) in Styrene A Medium, composed from outlines
 * (styreneLayout.ts; the trial font is never shipped). Like <Word>: sized by the font size around it (a text-* class on it
 * or its parent), in the text colour, its baseline on the line's baseline. Screen readers and the checks read
 * aria-label: the text, or `label` when the drawing differs (MY C-TYPE IS…).
 */
export function Styrene({
  text,
  label,
  className,
  block,
  tracking = 0,
  'data-testid': testid,
}: {
  text: string
  label?: string
  className?: string
  block?: boolean
  tracking?: number
  'data-testid'?: string
}) {
  const l = layout(text, tracking)
  const h = l.top - l.bottom
  return (
    <svg
      viewBox={`0 ${-l.top} ${l.advance} ${h}`}
      width={`${l.advance}em`}
      height={`${h}em`}
      className={className}
      // inline styles, so Tailwind's preflight (svg { display: block; vertical-align: middle }) can't move it
      style={{ display: block ? 'block' : 'inline-block', verticalAlign: `${l.bottom}em`, overflow: 'visible' }}
      role="img"
      aria-label={label ?? text}
      focusable="false"
      data-testid={testid}
    >
      {l.chars.map((c, i) => {
        const d = GLYPHS[c]?.d
        return d ? <path key={i} d={d} transform={`translate(${l.x[i]} 0)`} fill="currentColor" /> : null
      })}
    </svg>
  )
}

/**
 * The trial font has no slash: the Steps pager's 1/5 is two numbers and this stroke, drawn at Styrene's stem weight
 * (0.135 em) and cap height, slanted like a solidus.
 */
export function Slash({ className }: { className?: string }) {
  // a parallelogram from the baseline (left) to the cap height (right), with a little room on each side
  const w = 0.42
  return (
    <svg viewBox={`0 -0.71 ${w} 0.71`} width={`${w}em`} height="0.71em" className={className} style={{ display: 'inline-block', verticalAlign: 0 }} aria-hidden focusable="false">
      <path d="M0.03 0H0.16L0.39 -0.71H0.26Z" fill="currentColor" />
    </svg>
  )
}

/** A label's triad (WAVY | FINE | DENSE): the words in outlines between thin bars, as on the printed label. */
export function Triad({ words, className, 'data-testid': testid }: { words: readonly string[]; className?: string; 'data-testid'?: string }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-[0.7em] gap-y-2 ${className ?? ''}`} role="group" aria-label={words.join(' · ')} data-testid={testid}>
      {words.map((w, i) => (
        <span key={w} className="flex items-center gap-x-[0.7em]">
          {i > 0 && <span className="h-[1em] w-[2px] bg-current" aria-hidden />}
          <Styrene text={w} />
        </span>
      ))}
    </div>
  )
}
