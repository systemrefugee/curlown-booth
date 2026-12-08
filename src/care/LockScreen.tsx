import type { KeyboardEvent } from 'react'
import { useStore } from '../app/StoreContext'
import { care } from '../content/copy'
import { Art } from '../ui/art'
import { CloseIcon } from '../ui/icons'
import { IconButton } from '../ui/primitives'
import { formatDay, reminderFor } from './schedule'

// Shown when today has nothing scheduled, so the preview always has a notification.
const FALLBACK = { recipeId: 'washday', text: '오늘은 워시데이예요. 기본 워시데이 레시피 열어볼까요?' }

/** A mock iOS lock screen with the care reminder as a push notification. */
export function LockScreen() {
  const { state, dispatch } = useStore()
  const reminder = reminderFor(state.schedule, state.today) ?? FALLBACK
  const split = reminder.text.indexOf('. ')
  const title = reminder.text.slice(0, split + 1)
  const body = reminder.text.slice(split + 2)
  const close = () => dispatch({ type: 'HIDE_LOCK_SCREEN' })

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={care.lock.label}
      className="absolute inset-0 z-40 flex flex-col items-center overflow-hidden bg-chocolate text-cream"
      onKeyDown={(e: KeyboardEvent) => e.key === 'Escape' && close()}
    >
      <h1 tabIndex={-1} data-screen-title="" className="sr-only">
        {care.lock.label}
      </h1>
      <IconButton label={care.lock.close} tone="onDark" className="absolute top-0 right-2 z-10" onClick={close}>
        <CloseIcon />
      </IconButton>
      <p className="mt-8 text-[18px] font-semibold">{formatDay(state.today)}</p>
      <p className="font-display text-[86px] leading-none font-semibold tracking-tight tabular-nums" aria-hidden="true">
        9:41
      </p>

      <button
        type="button"
        onClick={() => dispatch({ type: 'OPEN_FROM_NOTIFICATION', recipeId: reminder.recipeId })}
        className="mt-10 w-[calc(100%-32px)] rounded-[22px] bg-cream px-4 py-3 text-left text-chocolate transition-transform duration-150 active:scale-[0.98]"
      >
        <span className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-[9px] border-[1.5px] border-chocolate bg-cream">
            <Art id="symbol" height={22} decorative />
          </span>
          <span className="flex-1 text-[14px] font-semibold">{care.lock.app}</span>
          <span className="text-[13px] text-cocoa">{care.lock.now}</span>
        </span>
        <span className="mt-2 block text-[16px] font-bold">{title}</span>
        <span className="block text-[15px]">{body}</span>
      </button>
      <p className="mt-3 text-caption text-oat">{care.lock.unlock}</p>

      <div className="absolute bottom-0" aria-hidden="true">
        <Art id="clutter" width={393} decorative />
      </div>
    </div>
  )
}
