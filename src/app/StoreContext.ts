import { createContext, useContext, type Dispatch } from 'react'
import type { Action, AppState } from './store'

export const StoreContext = createContext<{ state: AppState; dispatch: Dispatch<Action> } | null>(null)

/** The one store, shared by the review panel, the live phone, and the board. */
export function useStore() {
  const store = useContext(StoreContext)
  if (!store) throw new Error('useStore must be used inside StoreContext')
  return store
}
