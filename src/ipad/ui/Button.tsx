import { Chevron } from '../art/Art.tsx'
import { Squircle } from './Squircle.tsx'

export interface ButtonProps {
  /**
   * primary and secondary take the colour scheme's buttons (ipad.css): burgundy and periwinkle outside the tabs, the
   * tab's object colour inside one (오늘's primary is the file's burgundy). inset is a button inside an object: the
   * page colours. ghost is text only.
   */
  kind: 'primary' | 'secondary' | 'inset' | 'ghost'
  /** l: 104 px, m: 88 px, cta: the 오늘 file's [레시피 시작 ›] (36 px text, 120 px), bar: the 첫레시피 file's (36 px text, 104 px). */
  size?: 'l' | 'm' | 'cta' | 'bar'
  /** A button that goes on (레시피 시작, 다 골랐어요, 다음, …): the file's › after the label. */
  forward?: boolean
  /** A button that goes back (the Steps pager's ‹ 이전): the same chevron, turned, before the label. */
  back?: boolean
  onPress(): void
  children: React.ReactNode
  disabled?: boolean
  'data-testid'?: string
}

/** A kind's colours, background and text (exported for 오늘's [레시피 시작 ›] 띠용, which grows in them: Tabs.tsx). */
export const BUTTON_LOOK = {
  primary: 'bg-primary text-on-primary',
  secondary: 'bg-secondary text-on-secondary',
  inset: 'bg-page text-ink',
  ghost: 'bg-transparent text-ink',
} as const

/**
 * The large button's box (ipad.css, the pad tokens; owner, 12/05 round 7): 104 px tall with the label centred and 40 px
 * at each end, which leaves about 40 px of ink gap on all four sides. Other big buttons (the idle screen's) use it too.
 */
export const BUTTON_L = 'min-h-button-h px-pad-button text-heading'
/** A centred label's optical correction (ipad.css, --spacing-optical): a hair higher, so its bottom gap is ~2 px larger. */
export const OPTICAL = 'relative -top-optical'

const SIZE = {
  l: BUTTON_L,
  m: 'min-h-[88px] px-7 text-body',
  cta: 'min-h-[120px] px-12 text-cta',
  bar: 'min-h-button-h px-[60px] text-cta',
} as const

/** A button's box and type, without its colours: its size, the label's font and gap. */
export function buttonFace(kind: ButtonProps['kind'], size: NonNullable<ButtonProps['size']> = 'l'): string {
  // A ghost has no shape, so its tap area's padding is narrower.
  const sizing = kind === 'ghost' ? SIZE[size].replace(/px-\S+/, 'px-6') : SIZE[size]
  return `inline-flex items-center justify-center gap-[0.25em] font-semibold ${sizing}`
}

/** A button's label: the words, with the file's › after (forward) or ‹ before (back), a hair higher (OPTICAL). */
export function ButtonLabel({ forward, back, children }: Pick<ButtonProps, 'forward' | 'back' | 'children'>) {
  return (
    <span className={`inline-flex items-center gap-[0.25em] ${OPTICAL}`}>
      {back && <Chevron back />}
      <span>{children}</span>
      {forward && <Chevron />}
    </span>
  )
}

/** Every button is at least 88 px tall (kiosk tap target). Corners: the one radius (Squircle). */
export function Button({ kind, size = 'l', forward, back, onPress, children, disabled, ...rest }: ButtonProps) {
  return (
    <Squircle
      as="button"
      className={`${buttonFace(kind, size)} ${BUTTON_LOOK[kind]} ${disabled ? 'opacity-40' : 'active:opacity-80'}`}
      onClick={disabled ? undefined : onPress}
      data-testid={rest['data-testid']}
    >
      <ButtonLabel forward={forward} back={back}>
        {children}
      </ButtonLabel>
    </Squircle>
  )
}
