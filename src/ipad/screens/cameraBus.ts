// The one CameraService and its latest status, shared by CameraLayer (owner) and StaffLayer and Idle (readers).
// App.tsx passes the layers no camera props, so they meet here. useSyncExternalStore reads it.
import { useSyncExternalStore } from 'react'
import type { CameraService, CameraStatus } from '../camera/CameraService.ts'
import type { Cue } from '../camera/guide.ts'

export interface CameraBusState {
  service: CameraService | null
  status: CameraStatus
  /** True while the staff panel is open: the camera preview moves into it. */
  staffOpen: boolean
  /** What idle's guidance line says (camera/guide.ts): CameraLayer sets it, Idle shows it. */
  guide: Cue
}

let state: CameraBusState = { service: null, status: { state: 'starting' }, staffOpen: false, guide: 'base' }
const listeners = new Set<() => void>()

export function setCameraBus(patch: Partial<CameraBusState>): void {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
const getState = () => state

export function useCameraBus(): CameraBusState {
  return useSyncExternalStore(subscribe, getState)
}
