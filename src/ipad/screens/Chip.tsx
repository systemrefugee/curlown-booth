import { OPTICAL } from '../ui/Button.tsx'
import { STAMP_COMBOS } from '../ui/CircleButton.tsx'
import { Squircle } from '../ui/Squircle.tsx'

/**
 * A selectable choice button (keypad and staff panel). At least 88 px tall.
 *
 * With `pair` (the keypad, owner 12/05 round 7) the key has a fixed colour pair of the five (STAMP_COMBOS): until it is
 * picked it is only its burgundy label on the page, picked it fills with its pair, with a short colour fade (none with
 * reduced motion). Its box, padding and label never move, so nothing shifts when a key fills. Without `pair` (the staff
 * panel) it keeps the old look: periwinkle, burgundy when picked.
 */
export function Chip({
  selected,
  onPress,
  children,
  className = '',
  small,
  pair,
  'data-testid': testId,
}: {
  selected?: boolean
  onPress(): void
  children: React.ReactNode
  className?: string
  small?: boolean
  pair?: number
  'data-testid'?: string
}) {
  const look =
    pair === undefined
      ? selected
        ? 'bg-burgundy text-cream'
        : 'bg-periwinkle text-burgundy'
      : `transition-colors duration-150 ease-out motion-reduce:transition-none ${selected ? STAMP_COMBOS[pair] : 'bg-transparent text-burgundy'}`
  return (
    <Squircle
      as="button"
      onClick={onPress}
      data-testid={testId}
      data-pair={pair === undefined ? undefined : String(pair)}
      data-selected={selected || undefined}
      aria-pressed={pair === undefined ? undefined : !!selected}
      className={`flex min-h-[96px] items-center justify-center px-6 ${small ? 'font-normal text-body' : 'font-medium text-heading'} active:opacity-80 ${look} ${className}`}
    >
      <span className={OPTICAL}>{children}</span>
    </Squircle>
  )
}
