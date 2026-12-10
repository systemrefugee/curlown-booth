// Whole-print progress from two stages, the image sent and the label on paper, each weighted by how long it took last time.

export type PrintStage = 'send' | 'paper'
export type StageMs = Record<PrintStage, number>
export interface StageProgress { stage: PrintStage; fraction: number }

// send: ~540 image packets per label × niimbluelib's 10 ms spacing; paper: the rest of the on-screen ~7 s (a guess)
export const FIRST_PRINT_STAGE_MS: StageMs = { send: 5500, paper: 1500 }

export function createJobProgress(lastStageMs: StageMs, now: () => number) {
  const startedAt: Partial<Record<PrintStage, number>> = {}
  let lastPaperAt = 0
  let shown = 0
  return {
    /** The whole job's share done, 0–1; it never goes back. */
    report({ stage, fraction }: StageProgress): number {
      const at = now()
      startedAt[stage] ??= at
      if (stage === 'paper') lastPaperAt = at
      const before = stage === 'paper' ? lastStageMs.send : 0
      shown = Math.max(shown, (before + lastStageMs[stage] * fraction) / (lastStageMs.send + lastStageMs.paper))
      return shown
    },
    /** How long each stage took in this job; undefined unless both stages reported. */
    stageMs(): StageMs | undefined {
      if (startedAt.send === undefined || startedAt.paper === undefined) return undefined
      return { send: startedAt.paper - startedAt.send, paper: lastPaperAt - startedAt.paper }
    },
  }
}
