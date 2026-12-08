// Step timers keyed by `${recipeId}:${stepIndex}`, stored as end times so they
// keep running while the cook moves between steps or into 요리 모드.

export type Timers = Record<string, number>

export function startTimer(timers: Timers, key: string, durationMs: number, now: number): Timers {
  return { ...timers, [key]: now + durationMs }
}

export function stopTimer(timers: Timers, key: string): Timers {
  const { [key]: _removed, ...rest } = timers
  return rest
}

/** Milliseconds left, clamped at zero, or null when the timer isn't running. */
export function remainingMs(timers: Timers, key: string, now: number): number | null {
  const end = timers[key]
  return end === undefined ? null : Math.max(0, end - now)
}

export function isDone(timers: Timers, key: string, now: number): boolean {
  return remainingMs(timers, key, now) === 0
}
