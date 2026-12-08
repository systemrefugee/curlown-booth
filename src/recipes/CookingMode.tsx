import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { useStore } from '../app/StoreContext'
import { care, recipeUi } from '../content/copy'
import { edgeClass } from '../ui/pattern'
import { CareSticker } from '../care/CareViews'
import { careLabel, careOn, careTypeOf } from '../care/schedule'
import type { Recipe } from '../content/recipes'
import { CurlProgress } from '../ui/curl'
import { CheckIcon, CloseIcon } from '../ui/icons'
import { Button, IconButton, ScreenTitle } from '../ui/primitives'
import { Sticker } from '../ui/stickers'
import { TimerChip } from './TimerChip'

/** Keeps the screen on while cooking, where the browser supports it. */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let cancelled = false
    const request = async () => {
      try {
        const next = (await navigator.wakeLock?.request('screen')) ?? null
        if (cancelled) next?.release()
        else lock = next
      } catch {
        // Not allowed or unsupported; the screen just follows its own timeout.
      }
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') request()
    }
    request()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      lock?.release()
    }
  }, [])
}

/** 완료로 기록할까요?: checks off today's care of this recipe's type, or records it if unscheduled. */
function RecordCare({ recipe }: { recipe: Recipe }) {
  const { state, dispatch } = useStore()
  const type = careTypeOf(recipe.category)
  const recorded = careOn(state.schedule, state.today).some((e) => e.type === type && e.done)
  return (
    <div role="status" className="mt-4 w-full bg-cream px-5 py-4 text-left">
      {recorded ? (
        <p className="flex items-center gap-3 text-[18px] font-semibold">
          <CareSticker type={type} size={34} done />
          {care.recordedToday(careLabel[type])}
        </p>
      ) : (
        <>
          <p className="text-[18px] font-semibold">{care.recordPrompt}</p>
          <Button size="md" className="mt-3" onClick={() => dispatch({ type: 'RECORD_CARE', careType: type })}>
            {care.recordButton}
          </Button>
        </>
      )}
    </div>
  )
}

/** One step per screen in large type, for wet hands in the bathroom. */
export function CookingMode({ recipe, step }: { recipe: Recipe; step: number }) {
  const { state, dispatch } = useStore()
  const pointer = useRef<{ x: number; y: number } | null>(null)
  useWakeLock()

  const total = recipe.steps.length
  const finished = step >= total
  const current = recipe.steps[step]
  const checked = (state.doneSteps[recipe.id] ?? []).includes(step)
  const last = step === total - 1

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') dispatch({ type: 'EXIT_COOKING' })
    // Arrow keys and swipes move between steps; nothing on these screens uses arrows itself.
    if (e.key === 'ArrowRight' && !finished) dispatch({ type: 'COOK_NEXT' })
    if (e.key === 'ArrowLeft') dispatch({ type: 'COOK_BACK' })
  }
  const onPointerDown = (e: PointerEvent) => {
    pointer.current = { x: e.clientX, y: e.clientY }
  }
  const onPointerUp = (e: PointerEvent) => {
    const start = pointer.current
    pointer.current = null
    if (!start) return
    const dx = e.clientX - start.x
    if (Math.abs(dx) <= 48 || Math.abs(dx) <= Math.abs(e.clientY - start.y)) return
    if (dx < 0 && !finished) dispatch({ type: 'COOK_NEXT' })
    if (dx > 0) dispatch({ type: 'COOK_BACK' })
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={recipeUi.cooking.dialog}
      className="absolute inset-0 z-20 flex touch-pan-y flex-col bg-oat select-none"
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (pointer.current = null)}
    >
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 pr-2 pl-6">
        <p className="truncate text-caption font-semibold text-cocoa">{recipe.title}</p>
        <div className="flex items-center gap-1">
          {!finished && (
            <span className="latin text-[16px] tracking-[0.07em] tabular-nums" aria-hidden="true">
              {recipeUi.cooking.counter(step + 1, total)}
            </span>
          )}
          <IconButton label={recipeUi.cooking.close} onClick={() => dispatch({ type: 'EXIT_COOKING' })}>
            <CloseIcon />
          </IconButton>
        </div>
      </div>
      <div className="shrink-0 px-6">
        <CurlProgress progress={Math.min(1, step / total)} className="h-7 w-full" />
      </div>

      {finished ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-8 text-center">
          <span className="flex gap-3" aria-hidden="true">
            {recipe.tools.map((t, i) => (
              <span key={t} style={{ transform: `rotate(${[-10, 6, -4][i % 3]}deg)` }}>
                <Sticker kind={t} size={52} illustrated />
              </span>
            ))}
          </span>
          <ScreenTitle className="mt-8 text-h1">{recipeUi.cooking.doneTitle}</ScreenTitle>
          <p className="mt-3 text-[18px] leading-relaxed">{recipeUi.cooking.doneBody}</p>
          <aside className={`mt-6 w-full bg-cream px-5 py-4 text-left ${edgeClass('spiral')}`}>
            <p className="text-caption font-semibold text-cocoa">{recipeUi.sections.tip}</p>
            <p className="mt-1 text-[18px] leading-relaxed">{recipe.tip}</p>
          </aside>
          <div className="mt-2 w-full"><RecordCare recipe={recipe} /></div>
          <Button full className="mt-6" onClick={() => dispatch({ type: 'EXIT_COOKING' })}>
            {recipeUi.cooking.backToRecipe}
          </Button>
        </div>
      ) : (
        <>
          <div key={step} className="no-scrollbar anim-fade min-h-0 flex-1 overflow-y-auto px-6 pt-6">
            <p className="latin text-[64px] leading-none tracking-[0.03em]" aria-hidden="true">
              {String(step + 1).padStart(2, '0')}
            </p>
            <ScreenTitle className="mt-5 text-[30px] leading-[1.4] font-semibold">{current.text}</ScreenTitle>
            {current.minutes && (
              <div className="mt-6">
                <TimerChip timerKey={`${recipe.id}:${step}`} minutes={current.minutes} size="lg" />
              </div>
            )}
            <label className="mt-8 flex min-h-16 cursor-pointer items-center gap-4 bg-cream px-5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-chocolate">
              <input
                type="checkbox"
                checked={checked}
                onChange={() => dispatch({ type: 'TOGGLE_STEP', id: recipe.id, index: step })}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`grid size-8 shrink-0 place-items-center border-2 border-chocolate ${
                  checked ? 'bg-chocolate text-cream' : 'bg-cream'
                }`}
              >
                {checked && <CheckIcon />}
              </span>
              <span className="text-[20px] font-semibold">{recipeUi.cooking.stepDone}</span>
            </label>
          </div>
          <div className="grid shrink-0 grid-cols-2 gap-3 px-6 pt-3 pb-4">
            {step > 0 ? (
              <Button variant="secondary" onClick={() => dispatch({ type: 'COOK_BACK' })}>
                {recipeUi.cooking.prev}
              </Button>
            ) : (
              <span />
            )}
            <Button onClick={() => dispatch({ type: 'COOK_NEXT' })}>
              {last ? recipeUi.cooking.finish : recipeUi.cooking.next}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
