// "가지고 있어요" (owner, 12/05 round 3): the visitor marks a product they already have, and the recipes use it.

/**
 * The check mark, like a stamp: empty, a dotted circle (the empty stamp of the label and the 케어 수첩); checked, a
 * filled circle with a check. The circle is currentColor; the check is `check` (the page's lemon on an ink circle).
 */
export function CheckMark({ checked, size, check = 'var(--color-on-ink)' }: { checked: boolean; size: number; check?: string }) {
  const c = size / 2
  const w = Math.max(3, size / 14)
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden className="shrink-0">
      {checked ? (
        <>
          <circle cx={c} cy={c} r={c} fill="currentColor" />
          <path
            d={`M${size * 0.28} ${size * 0.52} L${size * 0.44} ${size * 0.67} L${size * 0.73} ${size * 0.36}`}
            fill="none"
            stroke={check}
            strokeWidth={w * 1.3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <circle cx={c} cy={c} r={c - w / 2 - 1} fill="none" stroke="currentColor" strokeWidth={w} strokeDasharray={`0.1 ${size / 6.2}`} strokeLinecap="round" />
      )}
    </svg>
  )
}

/**
 * The toggle on a product: a checkbox (a button with role checkbox, not a native input), 88 px tall, labelled
 * 가지고 있어요. Once checked, a small line says what it did.
 */
export function OwnToggle({ checked, onChange }: { checked: boolean; onChange(on: boolean): void }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        className="-ml-2 flex min-h-[88px] items-center gap-5 px-2 text-heading font-semibold text-ink active:opacity-70"
        onClick={() => onChange(!checked)}
        data-testid="own-toggle"
      >
        <CheckMark checked={checked} size={60} />
        <span>가지고 있어요</span>
      </button>
      <p className="min-h-[30px] text-caption text-ink" aria-live="polite" data-testid="own-note">
        {checked ? '레시피 재료에 넣었어요' : ''}
      </p>
    </div>
  )
}

/** The compact toggle beside a product row (내 재료함): the mark alone in an 88 px square, named for the product. */
export function OwnToggleCompact({ checked, name, onChange, testid }: { checked: boolean; name: string; onChange(on: boolean): void; testid?: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={`가지고 있어요: ${name}`}
      className="flex h-[88px] w-[88px] shrink-0 items-center justify-center text-ink active:opacity-70"
      onClick={() => onChange(!checked)}
      data-testid={testid}
    >
      <CheckMark checked={checked} size={56} />
    </button>
  )
}

/** "내 제품": the visitor's own product in a recipe (a small filled mark and the words), in the surrounding colour. */
export function MineMark({ check, className = '' }: { check?: string; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-caption font-semibold ${className}`} data-testid="mine">
      <CheckMark checked size={26} check={check} />
      내 제품
    </span>
  )
}
