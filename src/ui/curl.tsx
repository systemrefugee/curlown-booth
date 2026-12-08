import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { palette } from '../content/palette'
import {
  circlePath,
  polylineLength,
  progressSplit,
  spiral,
  toPath,
  trochoid,
  type Point,
} from './curlGeometry'
import { useReducedMotion } from './motion'

type Tone = 'onLight' | 'onDark'
const ink = (tone: Tone) => (tone === 'onDark' ? palette.cream : palette.chocolate)

/** The brand stroke: thick rounded monoline with ball terminals at 1.6× the stroke width. */
export function CurlStroke({
  points,
  width = 4,
  color,
  terminals = true,
  className,
  dashLength,
}: {
  points: Point[]
  width?: number
  color: string
  terminals?: boolean
  className?: string
  dashLength?: number
}) {
  const start = points[0]
  const end = points[points.length - 1]
  const r = (width * 1.6) / 2
  return (
    <>
      <path
        d={toPath(points)}
        fill="none"
        stroke={color}
        strokeWidth={width}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        style={dashLength ? ({ '--dash-length': dashLength } as CSSProperties) : undefined}
      />
      {terminals && (
        <>
          <path d={circlePath(start.x, start.y, r)} fill={color} />
          <path d={circlePath(end.x, end.y, r)} fill={color} />
        </>
      )}
    </>
  )
}

const PROGRESS = { width: 345, height: 28, pad: 8, cy: 14, radius: 9 }

/** Progress as a returning curl: straight at 0, fully looped (9 loops, ball ends) at 1. Chocolate behind the head, sand ahead. */
export function CurlProgress({ progress, className }: { progress: number; className?: string }) {
  const loops = 9
  const reduced = useReducedMotion()
  const [shown, setShown] = useState(progress)
  const from = useRef(progress)

  useEffect(() => {
    if (reduced) {
      setShown(progress)
      from.current = progress
      return
    }
    const start = performance.now()
    const origin = from.current
    let frame = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 450)
      const eased = 1 - Math.pow(1 - t, 3)
      const value = origin + (progress - origin) * eased
      from.current = value
      setShown(value)
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [progress, reduced])

  const { done, rest, head } = progressSplit({ ...PROGRESS, loops, progress: shown })
  return (
    <svg
      viewBox={`0 0 ${PROGRESS.width} ${PROGRESS.height}`}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d={toPath(rest)}
        fill="none"
        stroke={palette.sand}
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d={circlePath(rest[rest.length - 1].x, rest[rest.length - 1].y, 3.2)} fill={palette.sand} />
      {done.length > 1 && (
        <path
          d={toPath(done)}
          fill="none"
          stroke={palette.chocolate}
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      <path d={circlePath(done[0].x, done[0].y, 3.2)} fill={palette.chocolate} />
      <path d={circlePath(head.x, head.y, 5)} fill={palette.chocolate} />
    </svg>
  )
}

/** 48px, two loops, drawn on under H2s and tab-page H1s; wider for pull quotes. */
export function CurlUnderline({
  tone = 'onLight',
  className,
  width = 48,
  loops = 2,
}: {
  tone?: Tone
  className?: string
  width?: number
  loops?: number
}) {
  const points = trochoid({ width, pad: 4, cy: 9, loops, radius: () => 5 })
  return (
    <svg width={width} height={18} viewBox={`0 0 ${width} 18`} aria-hidden="true" focusable="false" className={className}>
      <CurlStroke
        points={points}
        width={3}
        color={ink(tone)}
        className="anim-draw"
        dashLength={Math.ceil(polylineLength(points))}
      />
    </svg>
  )
}


/** Full-width gentle wave for the home footer. */
export function CurlDivider({ className }: { className?: string }) {
  const points = trochoid({ width: 345, pad: 6, cy: 10, loops: 6, radius: () => 4 })
  return (
    <svg viewBox="0 0 345 20" className={className} aria-hidden="true" focusable="false">
      <CurlStroke points={points} color={palette.chocolate} />
    </svg>
  )
}

/** 72px spiral for empty states. */
export function CurlSpiral({ size = 72, className }: { size?: number; className?: string }) {
  const points = spiral({ cx: 36, cy: 36, turns: 2.4, r0: 3, r1: 28 })
  return (
    <svg width={size} height={size} viewBox="0 0 72 72" aria-hidden="true" focusable="false" className={className}>
      <CurlStroke points={points} color={palette.chocolate} />
    </svg>
  )
}
