// Whole-print progress from three stages, each weighted by how long it took last time.

export const PRINT_STAGES = ['calibrate', 'send', 'paper'] as const
export type PrintStage = (typeof PRINT_STAGES)[number]
export type StageMs = Record<PrintStage, number>
export interface StageProgress { stage: PrintStage; fraction: number; failure?: string }

// send: ~540 image packets per label × niimbluelib's 10 ms spacing; calibrate and paper: guesses
export const FIRST_PRINT_STAGE_MS: StageMs = { calibrate: 3000, send: 5500, paper: 1500 }

// time alone never fills calibration's share past this
const CALIBRATE_FILL_CAP = 0.9

export function createJobProgress(lastStageMs: StageMs, now: () => number) {
  const startedAt: Partial<Record<PrintStage, number>> = {}
  let latest: StageProgress | undefined
  let lastReportAt = 0
  let shown = 0
  const msOf = (stages: readonly PrintStage[]) => stages.reduce((sum, s) => sum + lastStageMs[s], 0)
  const totalMs = msOf(PRINT_STAGES)

  return {
    report(p: StageProgress) {
      lastReportAt = now()
      startedAt[p.stage] ??= lastReportAt
      latest = p
    },
    /** The whole job's share done, 0–1; it never goes back. */
    shareDone(): number {
      if (!latest) return shown
      const { stage } = latest
      let fraction = latest.fraction
      if (stage === 'calibrate' && fraction < 1)
        fraction = Math.max(fraction, Math.min(CALIBRATE_FILL_CAP, (now() - startedAt.calibrate!) / lastStageMs.calibrate))
      const msBefore = msOf(PRINT_STAGES.slice(0, PRINT_STAGES.indexOf(stage)))
      shown = Math.max(shown, (msBefore + lastStageMs[stage] * fraction) / totalMs)
      return shown
    },
    /** How long each stage took in this job; undefined unless every stage reported. */
    stageMs(): StageMs | undefined {
      const { calibrate, send, paper } = startedAt
      if (calibrate === undefined || send === undefined || paper === undefined) return undefined
      return { calibrate: send - calibrate, send: paper - send, paper: lastReportAt - paper }
    },
  }
}
