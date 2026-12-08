// The booth app's orientation setting and its screen lock.

// auto is 'any', not unlock(): unlocking returns an installed app to the manifest's orientation
export const ORIENTATIONS = ['portrait', 'landscape', 'any'] as const satisfies readonly OrientationLockType[]
export type Orientation = (typeof ORIENTATIONS)[number]

export const ORIENTATION_LABEL: Record<Orientation, string> = { portrait: '세로', landscape: '가로', any: '자동' }

/** False where the browser lacks the lock or refuses it, as Chrome on Android does outside an installed app or a fullscreen page. */
export async function lockOrientation(orientation: Orientation, screenOrientation: Pick<ScreenOrientation, 'lock'> = screen.orientation): Promise<boolean> {
  try {
    await screenOrientation.lock(orientation)
    return true
  } catch {
    return false
  }
}
