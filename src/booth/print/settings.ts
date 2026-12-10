// The designer's working NiimBlue settings (screenshots, 2026-11-18), except where noted.
// See exhibition/print-prototype-plan.md §2.

export interface LabelProfile {
  id: string
  /** Canvas in printer dots (1 px = 1 dot). */
  width: number
  height: number
  /** NiimBlue print-dialog offset, mode Inner: the image is redrawn at (x, y) inside the same canvas. */
  offset: { x: number; y: number }
}

export const PROFILES: Record<string, LabelProfile> = {
  // 54 × 86 mm genuine NIIMBOT roll on the B21 Pro (300 dpi; 632 × 1015 px = 53.5 × 85.9 mm).
  // y was -20 (screenshot): the first print sat ~22 dots high; y 0 sat too low on the second; -10 splits them.
  '54x86': { id: '54x86', width: 632, height: 1015, offset: { x: -30, y: -10 } },
}

export const ACTIVE_PROFILE = '54x86'

export const PRINT = {
  printTask: 'D110M_V4',
  density: 3,
  speed: 0, // "Low (higher quality)"
  labelType: 2, // LabelType.Black; the roll's RFID type overrides it (labelTypeInUse)
  totalPages: 1,
  threshold: 110,
  direction: 'top',
} as const

export const PRINT_TIMEOUT_MS = 20000

/**
 * Where the labels become black and white (scripts/labels). The label files are already 1-bit, so PRINT.threshold
 * (NiimBlue's) leaves them as they are; lightness is set here, on the anti-aliased edges of the text and master art.
 * Luminance below this is ink: lower = lighter, thinner strokes.
 */
export const LABEL_THRESHOLD = 110

export function labelTypeInUse(rollLabelType: number | undefined, fallback: number): { labelType: number; fromRoll: boolean } {
  return rollLabelType === undefined ? { labelType: fallback, fromRoll: false } : { labelType: rollLabelType, fromRoll: true }
}
