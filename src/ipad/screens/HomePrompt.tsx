import { Popup } from '../ui/Popup.tsx'
import type { ScreenProps } from './types.ts'

/**
 * [처음으로] asks before the visit ends (state.homeAsk; owner, 12/05 round 4): [네] is the goodbye, [아니요] goes back to
 * where the visitor was. The same popup as the new label's (ui/Popup.tsx). The idle timeout never asks, and the
 * new-label popup wins (state.ts).
 */
export function HomePrompt({ state, dispatch }: ScreenProps) {
  if (!state.homeAsk || state.prompt) return null
  return (
    <Popup
      testid="home-prompt"
      yes={{ label: '네', onPress: () => dispatch({ type: 'home' }), testid: 'home-yes' }}
      no={{ label: '아니요', onPress: () => dispatch({ type: 'homeNo' }), testid: 'home-no' }}
    >
      <p className="text-center text-title font-semibold leading-snug">처음으로 돌아갈까요?</p>
    </Popup>
  )
}
