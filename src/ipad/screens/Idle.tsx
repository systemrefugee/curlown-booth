import { useContext, useEffect, useState } from 'react'
import { AppContext } from '../context.ts'
import { useLongPress } from '../press.ts'
import { SmallSymbol, Pattern, Wordmark } from '../art/Art.tsx'
import { CUE_TEXT } from '../camera/guide.ts'
import { Button, BUTTON_L, OPTICAL } from '../ui/Button.tsx'
import { IDLE_PREVIEW } from '../ui/layout.ts'
import { Squircle } from '../ui/Squircle.tsx'
import { useCameraBus } from './cameraBus.ts'
import type { ScreenProps } from './types.ts'

const PATTERNS = 8
const SWITCH_MS = 8000

/** The guidance line sits this far above the camera preview (CameraLayer, IDLE_PREVIEW). */
const OVER_PREVIEW = 20
/** The wordmark's 48 px ink sits in the middle of its 88 px tap box: this much of the box is under the ink. */
const WORDMARK_PAD = (88 - 48) / 2

/**
 * Step 0. Burgundy, the eight patterns cross-fading (one every 8 s over 2 s), no strand. At the bottom, right above the
 * camera, its live preview (CameraLayer); over it the guidance line, over that the buttons.
 */
export function Idle({ dispatch }: ScreenProps) {
  const { openStaff } = useContext(AppContext)
  const { guide } = useCameraBus()
  const press = useLongPress(openStaff)
  const [cur, setCur] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setCur((c) => (c + 1) % PATTERNS), SWITCH_MS)
    return () => clearInterval(t)
  }, [])

  return (
    <div data-testid="screen-idle" className="absolute inset-0 overflow-hidden bg-burgundy text-cream">
      {Array.from({ length: PATTERNS }, (_, i) => (
        <div key={i} className="absolute inset-0 transition-opacity duration-[2000ms] ease-linear" style={{ opacity: i === cur ? 0.5 : 0 }}>
          <Pattern index={i} className="h-full w-full" />
        </div>
      ))}

      {/* One column: the wordmark on top, the buttons and the guidance line at the bottom, just above the camera's live
          preview (CameraLayer), and the headline in the room between, so it always sits halfway between the wordmark
          and the buttons however far the preview pushes them up (owner, 12/06). */}
      <div className="absolute inset-0 z-10 flex flex-col items-center px-16 pt-14" style={{ paddingBottom: IDLE_PREVIEW.bottom + IDLE_PREVIEW.h + OVER_PREVIEW }}>
        {/* the staff gesture: touch-action none, so a small finger drift does not scroll and cancel the 3 s hold */}
        <div data-testid="wordmark" className="flex min-h-[88px] items-center px-12" style={{ touchAction: 'none' }} {...press} onContextMenu={(e) => e.preventDefault()}>
          <Wordmark className="h-12 text-cream" />
        </div>

        {/* The headline halfway between the wordmark's ink and the buttons: its room starts at the 88 px box's bottom,
            WORDMARK_PAD under the ink, so it reaches up by that much */}
        <div className="pointer-events-none flex min-h-0 w-full flex-1 items-center justify-center" style={{ marginTop: -WORDMARK_PAD }}>
          <h1 className="text-center text-display font-semibold leading-[1.5]" data-testid="idle-title">
            내 <SmallSymbol />-타입,
            <br />
            여기서 이어 보기
          </h1>
        </div>

        {/* At the bottom: the two buttons side by side, the same width (the wider label sets it; owner, 12/05 round 7),
            just above the guidance line, one object gap over it (owner, 12/05 round 8); the line just above the camera's
            live preview (owner, 12/06). The iPad's camera is below the screen (it stands upside down). */}
        <div className="flex flex-col items-center gap-6">
        <div className="inline-grid auto-cols-fr grid-flow-col gap-6" data-testid="idle-buttons">
          <Squircle
            as="button"
            onClick={() => dispatch({ type: 'openKeypad' })}
            data-testid="open-keypad"
            className={`inline-flex items-center justify-center bg-cream font-semibold text-burgundy active:opacity-80 ${BUTTON_L}`}
          >
            <span className={OPTICAL}>코드로 입력</span>
          </Squircle>
          <Button kind="secondary" onPress={() => dispatch({ type: 'sample' })} data-testid="sample">
            라벨 없이 둘러보기
          </Button>
        </div>
        {/* What the camera makes of the label held up (camera/guide.ts): with nothing in view, the base prompt. */}
        <p className="text-center text-heading" data-testid="idle-hint" data-cue={guide} aria-live="polite">
          {CUE_TEXT[guide]}
        </p>
        </div>
      </div>
    </div>
  )
}
