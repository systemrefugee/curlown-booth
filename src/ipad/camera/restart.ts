/** Backoff for every restart of the stream: 2 s, 5 s, 10 s, then 30 s. Resets only after a sustained healthy period. */
export class RestartPolicy {
  static readonly DELAYS = [2000, 5000, 10000, 30000]
  attempt = 0
  private healthySince: number | null = null
  private healthyMs: number

  constructor(healthyMs = 30000) {
    this.healthyMs = healthyMs
  }

  /** The wait before the next restart; each call moves on to the next step. */
  nextDelay(): number {
    const d = RestartPolicy.DELAYS[Math.min(this.attempt, RestartPolicy.DELAYS.length - 1)]
    this.attempt++
    return d
  }

  /** Feed one health sample; the backoff resets once good samples have lasted healthyMs. */
  observe(now: number, good: boolean): void {
    if (!good) {
      this.healthySince = null
      return
    }
    this.healthySince ??= now
    if (now - this.healthySince >= this.healthyMs) this.attempt = 0
  }

  /** A new stream starts counting its healthy time from scratch. */
  streamRestarted(): void {
    this.healthySince = null
  }
}

/** Rejects with Error('timeout') if p has not settled within ms. p keeps running; the caller must ignore its late result. */
export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms)
    p.then(
      (v) => (clearTimeout(t), resolve(v)),
      (e) => (clearTimeout(t), reject(e)),
    )
  })
}
