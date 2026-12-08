// v2 "Pattern" primitives (Pattern_261101): square-cut cream paper on oat, hand-cut
// blob buttons, chocolate as the one strong
// color. Selection always shows by fill and shape or a mark, never by color alone.
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { common } from '../content/copy'
import { BUTTON_HEIGHT, buttonMetrics } from './buttonMetrics'
import { BackIcon, BookmarkIcon, CheckIcon, CloseIcon } from './icons'
import { BlobShape, CurlArrow, edgeClass, Paperclip, type EdgePattern } from './pattern'

/** Solid fills; hover darkens slightly toward chocolate. */
export const fill = {
  cream: 'bg-cream hover:bg-[color:color-mix(in_srgb,var(--color-cream),var(--color-chocolate)_7%)]',
  oat: 'bg-oat hover:bg-[color:color-mix(in_srgb,var(--color-oat),var(--color-chocolate)_8%)]',
  stone: 'bg-stone hover:bg-[color:color-mix(in_srgb,var(--color-stone),var(--color-chocolate)_10%)]',
  chocolate: 'bg-chocolate hover:bg-[color:color-mix(in_srgb,var(--color-chocolate),var(--color-ink)_25%)]',
}

type ButtonVariant = 'primary' | 'secondary' | 'onDark' | 'secondaryOnDark'

/** [blob color + its hover, label color]. Stone carries chocolate text: cream on stone is 1.7:1. */
const buttonVariant: Record<ButtonVariant, [string, string]> = {
  primary: ['text-chocolate group-hover:text-[color:color-mix(in_srgb,var(--color-chocolate),var(--color-ink)_25%)]', 'text-cream'],
  secondary: ['text-stone group-hover:text-[color:color-mix(in_srgb,var(--color-stone),var(--color-chocolate)_12%)]', 'text-chocolate'],
  onDark: ['text-cream group-hover:text-oat', 'text-chocolate'],
  secondaryOnDark: ['text-stone group-hover:text-[color:color-mix(in_srgb,var(--color-stone),var(--color-cream)_25%)]', 'text-chocolate'],
}

const press = 'transition-[background-color,color,transform] duration-150 active:scale-[0.97]'

// Small buttons are 40px to look right, with an invisible 2px margin above and below to stay a 44px target.
const smallHitArea = "before:absolute before:inset-x-0 before:-inset-y-[2px] before:content-['']"

/** A hand-cut blob from the artwork's buttons, with a Pyeojin SemiBold label. */
export function Button({
  variant = 'primary',
  size = 'lg',
  full = false,
  className,
  style,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: keyof typeof BUTTON_HEIGHT; full?: boolean }) {
  const m = buttonMetrics(BUTTON_HEIGHT[size])
  const [shape, label] = buttonVariant[variant]
  return (
    <button
      type="button"
      className={`group relative inline-flex items-center justify-center leading-none font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-55 ${press} ${
        size === 'md' ? smallHitArea : ''
      } ${full ? 'w-full' : ''} ${label} ${className ?? ''}`}
      style={{ height: m.height, paddingInline: m.padX, fontSize: m.fontSize, ...style }}
      {...rest}
    >
      <BlobShape height={m.height} className={`transition-[color] duration-150 ${shape}`} />
      <span className="relative inline-flex items-center gap-2">{children}</span>
    </button>
  )
}

export function IconButton({
  label,
  tone = 'onLight',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; tone?: 'onLight' | 'onDark' }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={`inline-flex size-11 shrink-0 items-center justify-center rounded-full ${press} ${
        tone === 'onDark' ? 'text-cream hover:bg-cream/15' : 'text-chocolate hover:bg-chocolate/8'
      } ${className ?? ''}`}
      {...rest}
    >
      {children}
    </button>
  )
}

/** A quiet SemiBold link-button; `curl` adds the artwork's curl arrow, as on 다시 진단하기. */
export function TextButton({
  tone = 'onLight',
  curl = false,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'onLight' | 'onDark'; curl?: boolean }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 items-center justify-center gap-1.5 px-3 text-[16.5px] font-semibold ${press} ${
        curl ? '' : 'underline decoration-[1.25px] underline-offset-[5px]'
      } ${tone === 'onDark' ? 'text-cream hover:text-oat' : 'text-chocolate hover:text-cocoa'} ${className ?? ''}`}
      {...rest}
    >
      {curl && <CurlArrow size={19} className="-mt-1" />}
      {children}
    </button>
  )
}

export type CardTone = 'paper' | 'oat' | 'stone' | 'chocolate'

const cardTone: Record<CardTone, string> = {
  paper: 'bg-cream',
  oat: 'bg-oat',
  stone: 'bg-stone',
  chocolate: 'bg-chocolate text-cream surface-dark',
}

/**
 * Square-cut paper. `edge` cuts the bottom in a pattern (it hangs ~8px below the
 * box); `clip` pins a sky paperclip over the top-left corner.
 */
export function Card({
  tone = 'paper',
  edge,
  clip = false,
  as: Tag = 'div',
  className,
  children,
}: {
  tone?: CardTone
  edge?: EdgePattern
  clip?: boolean
  as?: 'div' | 'article' | 'section'
  className?: string
  children: ReactNode
}) {
  return (
    <Tag className={`relative p-5 ${edge ? edgeClass(edge) : ''} ${cardTone[tone]} ${className ?? ''}`}>
      {clip && <Paperclip height={44} className="absolute -top-4 left-2" />}
      {children}
    </Tag>
  )
}

export type ChipTone = 'paper' | 'oat' | 'stone' | 'chocolate' | 'sky'

const chipTone: Record<ChipTone, string> = {
  paper: 'bg-cream text-chocolate',
  oat: 'bg-oat text-chocolate',
  stone: 'bg-stone text-chocolate',
  chocolate: 'bg-chocolate text-cream',
  sky: 'bg-sky text-chocolate',
}

/** An informational tag: a small square-cut label, no outline. */
export function Chip({ tone = 'oat', children }: { tone?: ChipTone; children: ReactNode }) {
  return (
    <span className={`inline-flex h-6 items-center px-2 text-[12.5px] leading-none font-semibold whitespace-nowrap ${chipTone[tone]}`}>
      {children}
    </span>
  )
}

/** Each screen's single H1. It takes focus on every screen change (no ring for programmatic focus). */
export function ScreenTitle({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <h1 tabIndex={-1} data-screen-title="" className={className}>
      {children}
    </h1>
  )
}

/** A pressable filter tag. Pressed is chocolate with a check, like the card's L / S marks. */
export function ToggleChip({
  pressed,
  onClick,
  children,
  id,
  popup = false,
}: {
  pressed: boolean
  onClick: () => void
  children: ReactNode
  id?: string
  /** Opens a picker sheet instead of toggling; it shows its current value but isn't "pressed". */
  popup?: boolean
}) {
  return (
    <button
      type="button"
      id={id}
      {...(popup ? { 'aria-haspopup': 'dialog' as const } : { 'aria-pressed': pressed })}
      onClick={onClick}
      className={`inline-flex min-h-10 shrink-0 items-center gap-1 px-3.5 text-[14px] font-semibold whitespace-nowrap ${press} ${
        pressed ? `${fill.chocolate} text-cream` : `${fill.cream} text-chocolate`
      }`}
    >
      {pressed && <CheckIcon />}
      {children}
    </button>
  )
}

/** An on/off switch with a visible label; the knob's side and the fill both show the state. */
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className="inline-flex min-h-11 items-center gap-3 pr-1 text-[15px] font-semibold"
    >
      <span>{label}</span>
      <span
        aria-hidden="true"
        className={`relative h-7 w-12 shrink-0 border-[1.5px] border-chocolate transition-[background-color] duration-150 ${
          checked ? 'bg-chocolate' : 'bg-cream'
        }`}
      >
        <span
          className={`absolute top-[3.5px] size-[18px] motion-safe:transition-[left] motion-safe:duration-150 ${
            checked ? 'left-[23px] bg-cream' : 'left-[3.5px] bg-chocolate'
          }`}
        />
      </span>
    </button>
  )
}

/** Equal-width segments on cream paper; the active one is chocolate. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="grid gap-1 bg-cream p-1"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={`min-h-10 px-2 text-[14px] font-semibold whitespace-nowrap transition-[background-color,color] duration-150 ${
            o.value === value ? 'bg-chocolate text-cream' : 'text-chocolate hover:bg-oat'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** A text-link-styled back button with a chevron, for detail pages. */
export function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-11 items-center gap-1 pr-4 pl-1 text-[15px] font-semibold transition-[color] hover:text-cocoa"
    >
      <BackIcon />
      {label}
    </button>
  )
}

/** A horizontally scrolling row of toggle chips that bleeds to the page edges. */
export function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="no-scrollbar -mx-6 flex gap-1.5 overflow-x-auto px-6 py-1">
      {children}
    </div>
  )
}

/** A Korean H2 with an action on the right. */
export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <h2 className="text-h2">{title}</h2>
      {action}
    </div>
  )
}

/** A status note: a slip of cream paper with a tight spring edge, pinned by the sky clip. */
export function Banner({ children, onClose, closeLabel }: { children: ReactNode; onClose: () => void; closeLabel: string }) {
  return (
    <div role="status" className={`flex items-start gap-2 bg-cream py-2 pr-2 pl-5 text-chocolate ${edgeClass('spiral')}`}>
      <Paperclip height={36} className="absolute -top-3 -left-1.5" />
      <div className="flex-1 py-[10px] text-[15px] font-semibold">{children}</div>
      <IconButton label={closeLabel} onClick={onClose}>
        <CloseIcon />
      </IconButton>
    </div>
  )
}

/** Bookmark toggle; the outline and filled icons cross-fade when motion is allowed. */
export function SaveButton({
  title,
  pressed,
  onToggle,
  tone = 'onLight',
}: {
  title: string
  pressed: boolean
  onToggle: () => void
  tone?: 'onLight' | 'onDark'
}) {
  return (
    <IconButton label={common.save(title)} aria-pressed={pressed} onClick={onToggle} tone={tone}>
      <span className="relative grid size-6 place-items-center">
        {[false, true].map((filled) => (
          <span
            key={String(filled)}
            className={`absolute inset-0 grid place-items-center motion-safe:transition-[opacity,scale,filter] motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.2,0,0,1)] ${
              filled === pressed ? 'scale-100 opacity-100 blur-none' : 'scale-25 opacity-0 blur-[4px]'
            }`}
          >
            <BookmarkIcon filled={filled} />
          </span>
        ))}
      </span>
    </IconButton>
  )
}
