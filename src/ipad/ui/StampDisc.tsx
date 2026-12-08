import { Styrene } from '../art/Styrene.tsx'
import { STAMP_COMBOS } from './CircleButton.tsx'

/**
 * A stamp at any size (owner, 12/06 round 16, the stamp page): filled, a plain circle in its combo (state.ts,
 * Visit.combos) with its letter in the combo's text colour, as on the label and the 내 컬 card; outline, a dotted circle
 * with its letter, both in the text colour around it (the light ink for an option the visitor is not on, or a goal not
 * reached yet); or empty, the empty stamp, a dotted circle alone. The letter is Styrene outlines, 0.36 of the circle.
 */
export function StampDisc({
  letter,
  combo,
  size,
  tone,
  className,
}: {
  letter: string | null
  combo: number
  size: number
  tone: 'filled' | 'outline' | 'empty'
  className?: string
}) {
  const c = size / 2
  const w = Math.max(2.5, size / 50)
  const filled = tone === 'filled' && letter
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center rounded-full ${filled ? STAMP_COMBOS[combo] : ''} ${className ?? ''}`}
      style={{ width: size, height: size }}
      data-tone={tone}
    >
      {!filled && (
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0" aria-hidden>
          <circle cx={c} cy={c} r={c - w / 2 - 1} fill="none" stroke="currentColor" strokeWidth={w} strokeDasharray={`0.1 ${size / 12.5}`} strokeLinecap="round" />
        </svg>
      )}
      {letter && tone !== 'empty' && (
        <span className="relative" style={{ fontSize: size * 0.36 }}>
          <Styrene text={letter} block />
        </span>
      )}
    </span>
  )
}
