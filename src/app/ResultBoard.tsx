import { boardLabel, stage } from '../content/copy'
import { VARIANT_IDS, variants } from '../content/sample'
import { ResultScreen } from '../diagnosis/ResultScreen'
import { scoreDiagnosis } from '../diagnosis/score'
import { HomeIndicator, SCREEN, StatusBar } from './PhoneFrame'

/** Four plain 393×852 result frames side by side for review. Inert: no motion, timers, or input. */
export function ResultBoard({ availableWidth, availableHeight }: { availableWidth: number; availableHeight: number }) {
  const GAP = 32
  const LABEL = 40
  const rowWidth = VARIANT_IDS.length * SCREEN.width + (VARIANT_IDS.length - 1) * GAP
  const fitHeight = (availableHeight - 48 - LABEL) / SCREEN.height
  const fitWidth = (availableWidth - 48) / rowWidth
  const scale = Math.max(0.75, Math.min(1, fitHeight, fitWidth))

  return (
    <section aria-labelledby="board-summary" className="no-scrollbar w-full overflow-x-auto py-6">
      <p id="board-summary" className="sr-only">
        {stage.boardSummary}
      </p>
      <div className="mx-auto flex w-max gap-8 px-6">
        {VARIANT_IDS.map((id) => {
          const result = scoreDiagnosis(variants[id].answers)
          return (
            <figure key={id} className="flex flex-col items-start">
              <figcaption className="mb-3 text-body font-semibold text-chocolate">{boardLabel(id, result)}</figcaption>
              <div
                inert
                aria-hidden="true"
                className="flex flex-col overflow-hidden rounded-[24px] border-[1.5px] border-chocolate"
                style={{ width: SCREEN.width, height: SCREEN.height, zoom: scale }}
              >
                <StatusBar surface="oat" />
                <div className="min-h-0 flex-1">
                  <ResultScreen result={result} mode="board" />
                </div>
                <HomeIndicator surface="oat" />
              </div>
            </figure>
          )
        })}
      </div>
    </section>
  )
}
