/** Mean |Δluma| (0–255) on the 160-px frame that counts as motion. */
export const MOTION_THRESHOLD = 6

const luma = (data: Uint8ClampedArray, i: number) => (77 * data[i] + 150 * data[i + 1] + 29 * data[i + 2]) / 256

export function meanLuma(rgba: Uint8ClampedArray): number {
  const n = rgba.length >> 2
  if (!n) return 0
  let sum = 0
  for (let i = 0; i < rgba.length; i += 4) sum += luma(rgba, i)
  return sum / n
}

/** Mean absolute luma difference between two RGBA arrays of the same size. */
export function lumaDiff(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  const n = Math.min(a.length, b.length) >> 2
  if (!n) return 0
  let sum = 0
  for (let i = 0; i < n * 4; i += 4) sum += Math.abs(luma(a, i) - luma(b, i))
  return sum / n
}

/** Decode every 120 ms within 3 s of motion, otherwise once a second. */
export function decodeEvery(now: number, lastMotionAt: number): 120 | 1000 {
  return now - lastMotionAt <= 3000 ? 120 : 1000
}

const SAMPLE_SLACK = 250 // samples arrive about every 200 ms

/** A sample is dead when no frame came or it is identical to the last one (this includes a pipeline sending the same black frame).
 *  Dark frames that still change are a live camera in a dark venue or under a covered lens, not a failure. */
export const isDeadSample = (_meanLuma: number, diff: number): boolean => diff === 0

/** Decides when the stream is dead: a whole window of frozen or missing frames. */
export class Health {
  private samples: { t: number; dead: boolean }[] = []

  private windowMs: number

  constructor(windowMs = 3000) {
    this.windowMs = windowMs
  }

  push(now: number, meanLuma: number, diff: number): void {
    this.samples.push({ t: now, dead: isDeadSample(meanLuma, diff) })
    const keep = now - this.windowMs * 2
    while (this.samples.length && this.samples[0].t < keep) this.samples.shift()
  }

  shouldRestart(now: number): boolean {
    const from = now - this.windowMs
    const win = this.samples.filter((s) => s.t >= from)
    if (!win.length || win[0].t > from + SAMPLE_SLACK) return false
    return win.every((s) => s.dead)
  }

  reset(_now: number): void {
    this.samples = []
  }
}
