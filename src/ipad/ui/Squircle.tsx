import { createElement, useLayoutEffect, useRef, useState } from 'react'
import { squirclePath } from './squircle.ts'

/**
 * The one corner radius (owner, 12/05 evening: the corners looked different from box to box). Every squircle uses it:
 * cards, buttons, tiles, chips, sheets, the hero. squirclePath clamps it to half the short side, so anything shorter
 * than 80 px gets fully round ends.
 */
export const RADIUS = 40

export interface SquircleProps {
  as?: 'div' | 'button'
  className?: string
  style?: React.CSSProperties
  onClick?(): void
  children?: React.ReactNode
  'data-testid'?: string
  'aria-pressed'?: boolean
  'aria-label'?: string
  /** Other data attributes (for the checks) pass through too. */
  [data: `data-${string}`]: string | boolean | undefined
}

/**
 * A box with Apple-style continuous corners: it measures itself and clips to squirclePath. Never use border-radius for
 * shapes. Boxes are filled, never outlined (owner, 12/05): things are told apart by spacing.
 */
export function Squircle({ as = 'div', className, style, onClick, children, ...rest }: SquircleProps) {
  const r = RADIUS
  const ref = useRef<HTMLElement>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setSize((o) => (o && o.w === el.offsetWidth && o.h === el.offsetHeight ? o : { w: el.offsetWidth, h: el.offsetHeight }))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const d = size && size.w > 0 && size.h > 0 ? squirclePath(size.w, size.h, r) : null
  return createElement(
    as,
    {
      ref,
      className,
      onClick,
      ...rest,
      ...(as === 'button' ? { type: 'button' } : {}),
      // Positioned, so absolute children (pattern art) sit inside; callers that are absolute/fixed (class or style) keep their own.
      style: {
        ...(/\b(absolute|fixed|sticky)\b/.test(className ?? '') ? {} : { position: 'relative' }),
        ...style,
        ...(d ? { clipPath: `path('${d}')` } : {}),
      },
    },
    children,
  )
}
