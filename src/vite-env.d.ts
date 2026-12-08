/// <reference types="vite/client" />

// TypeScript's DOM lib leaves out Screen Orientation's lock(), which Chrome ships
type OrientationLockType = 'any' | 'natural' | 'landscape' | 'portrait' | 'portrait-primary' | 'portrait-secondary' | 'landscape-primary' | 'landscape-secondary'
interface ScreenOrientation {
  lock(orientation: OrientationLockType): Promise<void>
}
