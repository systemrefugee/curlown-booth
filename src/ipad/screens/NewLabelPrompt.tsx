import { describe } from '../../booth/result.ts'
import { Styrene } from '../art/Styrene.tsx'
import { Popup } from '../ui/Popup.tsx'
import type { ScreenProps } from './types.ts'

/**
 * A different label was scanned during a visit (state.prompt): ask before starting again (owner, 12/05 evening). [네]
 * starts over with it, [아니요] goes back to the visit and keeps that label quiet while it stays at the camera
 * (scanGate.ts, declinedScan). Over everything but the staff panel (ui/Popup.tsx: a translucent burgundy over the
 * screen since 12/05 round 5, the base colours, squircle [네] [아니요]).
 */
export function NewLabelPrompt({ state, dispatch }: ScreenProps) {
  const key = state.prompt
  if (!key) return null
  return (
    <Popup
      testid="new-label-prompt"
      yes={{ label: '네', onPress: () => dispatch({ type: 'promptYes' }), testid: 'prompt-yes' }}
      no={{ label: '아니요', onPress: () => dispatch({ type: 'promptNo' }), testid: 'prompt-no' }}
    >
      <p className="text-center text-title font-semibold leading-snug">
        새로운 라벨이 감지되었어요.
        <br />
        처음부터 보여드릴까요?
      </p>
      <p className="mt-6 text-heading">
        <Styrene text={describe(key).code} data-testid="prompt-code" />
      </p>
    </Popup>
  )
}
