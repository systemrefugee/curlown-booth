import type { MotifKey } from '../content/quiz'
import { illustrate, MOTIFS, paint, type Shape } from './motifPaths'

/** Renders shared path data as SVG; the canvas export draws the same shapes. */
export function Shapes({ shapes }: { shapes: Shape[] }) {
  return (
    <>
      {shapes.map((s, i) => (
        <path
          key={i}
          d={s.d}
          fill={s.fill ? paint(s.fill) : 'none'}
          stroke={s.stroke ? paint(s.stroke) : 'none'}
          strokeWidth={s.width}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={s.dash?.join(' ')}
        />
      ))}
    </>
  )
}

/** An answer motif in the illustration palette: sky fills, chocolate lines. */
export function Motif({ name, size = 48 }: { name: MotifKey; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false" className="shrink-0">
      <Shapes shapes={illustrate(MOTIFS[name])} />
    </svg>
  )
}

