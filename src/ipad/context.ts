import { createContext } from 'react'
import { DEFAULTS, type Settings } from './settings.ts'

export interface AppContextValue {
  settings: Settings
  setSettings(s: Settings): void
  /** Opens the staff panel (3 s press on the logo). */
  openStaff(): void
  /** The label reports its stamp picker opening and closing, for App's ghost-tap guard (tapGuard.ts). */
  setPickerOpen(open: boolean): void
}

export const AppContext = createContext<AppContextValue>({
  settings: DEFAULTS,
  setSettings: () => {},
  openStaff: () => {},
  setPickerOpen: () => {},
})
