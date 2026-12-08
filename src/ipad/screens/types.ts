import type { Action, AppState } from '../state.ts'

export interface ScreenProps {
  state: AppState
  dispatch(a: Action): void
}
