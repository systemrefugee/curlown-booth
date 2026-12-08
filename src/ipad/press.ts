// Long-press logic without React so it can be tested with fake timers. useLongPress wraps it for components.
import { useEffect, useMemo, useRef } from 'react'

export interface PressTimerOptions {
  ms: number
  /** How far (px) the pointer may drift before the press is cancelled. */
  slop: number
  onFire(): void
  setTimeout: typeof setTimeout
  clearTimeout: typeof clearTimeout
}

export function pressTimer(opts: PressTimerOptions) {
  // Called as bare functions: browsers throw "Illegal invocation" when setTimeout is called with this = opts.
  const { setTimeout: start, clearTimeout: stop } = opts
  let timer: ReturnType<typeof setTimeout> | undefined
  let x0 = 0
  let y0 = 0
  const cancel = () => {
    if (timer !== undefined) stop(timer)
    timer = undefined
  }
  return {
    down(x: number, y: number) {
      cancel()
      x0 = x
      y0 = y
      timer = start(() => {
        timer = undefined
        opts.onFire()
      }, opts.ms)
    },
    move(x: number, y: number) {
      if (timer !== undefined && Math.hypot(x - x0, y - y0) > opts.slop) cancel()
    },
    up: cancel,
  }
}

/** Pointer handlers that call onFire after a 3 s hold (the staff gesture). Spread them on the target element. */
export function useLongPress(onFire: () => void, ms = 3000) {
  const fire = useRef(onFire)
  fire.current = onFire
  const p = useMemo(
    () =>
      pressTimer({
        ms,
        slop: 24,
        onFire: () => fire.current(),
        setTimeout: ((fn: () => void, t?: number) => window.setTimeout(fn, t)) as typeof setTimeout,
        clearTimeout: ((id?: number) => window.clearTimeout(id)) as typeof clearTimeout,
      }),
    [ms],
  )
  // A screen change mid-hold unmounts the target: the press must not fire afterwards.
  useEffect(() => () => p.up(), [p])
  return useMemo(() => {
    return {
      onPointerDown: (e: React.PointerEvent) => p.down(e.clientX, e.clientY),
      onPointerMove: (e: React.PointerEvent) => p.move(e.clientX, e.clientY),
      onPointerUp: () => p.up(),
      onPointerLeave: () => p.up(),
      onPointerCancel: () => p.up(),
    }
  }, [p])
}
