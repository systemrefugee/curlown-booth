/**
 * The 오늘 file's four circle colour combos, in its order (the mood circles): periwinkle with burgundy text, lavender
 * with burgundy, pink with lemon, burgundy with lavender. A set of circle buttons takes them in turn from the first,
 * so every set rotates the same way (owner, 12/05 evening). The popups' [네] [아니요] take the first two (ui/Popup.tsx,
 * 12/05 round 5).
 */
export const COMBOS = ['bg-periwinkle text-burgundy', 'bg-lavender text-burgundy', 'bg-pink text-cream', 'bg-burgundy text-lavender'] as const

/**
 * The chosen stamps' colours: the four COMBOS, then pink with a burgundy letter (owner, 12/05 round 6). Each visit deals
 * three whose backgrounds differ (state.ts, dealCombos, COMBO_BG), so 2 and 4 never show together.
 */
export const STAMP_COMBOS = [...COMBOS, 'bg-pink text-burgundy'] as const

/**
 * A circle button, like the file's mood circles: for short answers and small choice sets. `index` is its place in its
 * set (the combo rotates with it). At least 88 px across.
 */
export function CircleButton({
  index,
  size,
  onPress,
  children,
  className = '',
  'data-testid': testId,
}: {
  index: number
  /** Diameter in px (min 88). */
  size: number
  onPress(e: React.MouseEvent<HTMLButtonElement>): void
  children: React.ReactNode
  className?: string
  'data-testid'?: string
}) {
  const d = Math.max(88, size)
  return (
    <button
      type="button"
      onClick={onPress}
      data-testid={testId}
      className={`flex shrink-0 flex-col items-center justify-center rounded-full ${COMBOS[index % COMBOS.length]} active:opacity-80 ${className}`}
      style={{ width: d, height: d }}
    >
      {children}
    </button>
  )
}
