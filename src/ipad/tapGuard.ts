// Ghost taps: a quick double tap whose second tap lands on whatever the first one opened (건너뛰기 → 단계별로 보기,
// the picker's last option → 다 골랐어요). App drops every click for GUARD_MS after the screen, the detail, the stamp
// picker or the staff panel changes. Pure timing logic, so node tests can drive it with fake times.

export const GUARD_MS = 400

export interface TapGuard {
  /** The view changed at `now` (ms): taps until now + ms are dropped. */
  changed(now: number): void
  /** True when a tap at `now` (ms) must be dropped. */
  blocks(now: number): boolean
}

export function createTapGuard(ms = GUARD_MS): TapGuard {
  let until = -Infinity
  return {
    changed(now) {
      until = Math.max(until, now + ms)
    },
    blocks(now) {
      return now < until
    },
  }
}

/**
 * Drops clicks while the guard blocks: in the capture phase, before any handler sees them. Only clicks: every button
 * acts on click, and pointer events must pass, or a swallowed pointerup would leave the wordmark's 3 s staff hold
 * running. Returns the uninstaller.
 */
export function installTapGuard(
  target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>,
  guard: TapGuard,
  now: () => number = () => performance.now(),
): () => void {
  const drop = (e: Event) => {
    if (!guard.blocks(now())) return
    e.preventDefault()
    e.stopImmediatePropagation()
  }
  // The options object, not a bare `true`: Node's EventTarget (the unit tests) ignores a boolean on remove.
  target.addEventListener('click', drop, { capture: true })
  return () => target.removeEventListener('click', drop, { capture: true })
}
