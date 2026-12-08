import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { useStore } from '../app/StoreContext'
import { onboarding } from '../content/copy'
import { Art } from '../ui/art'
import { CurlProgress } from '../ui/curl'
import { BackIcon } from '../ui/icons'
import { edgeClass, type EdgePattern } from '../ui/pattern'
import { Button, IconButton, TextButton } from '../ui/primitives'

// The drawings sit straight on the oat page (their fields are oat); the first
// keeps its chocolate field, cut into the page with a wave.
const PANELS: { surface: string; dark: boolean; art: ReactNode }[] = [
  {
    surface: 'bg-chocolate items-end',
    dark: true,
    art: <Art id="hairEverywhere" width={393} className="h-auto w-full" />,
  },
  { surface: 'bg-oat items-end justify-center', dark: false, art: <Art id="upDo" height={379} className="max-h-full w-auto" /> },
  {
    surface: 'bg-oat items-end justify-center pb-3',
    dark: false,
    art: <Art id="brewing" height={367} className="max-h-full w-auto" />,
  },
]

/** The text card's edge walks through the three curl patterns, one per step. */
const STEP_EDGE: EdgePattern[] = ['wave', 'curl', 'spiral']

const SLIDE =
  'flex h-full motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.2,0,0,1)]'

export function Onboarding() {
  const { state, dispatch } = useStore()
  const step = state.onboardingStep
  const copy = onboarding.steps[step]
  const pointer = useRef<{ x: number; y: number } | null>(null)
  const last = step === onboarding.steps.length - 1

  const next = () => dispatch(last ? { type: 'ONBOARDING_FINISH' } : { type: 'ONBOARDING_NEXT' })
  const back = () => dispatch({ type: 'ONBOARDING_BACK' })

  const onPointerDown = (e: PointerEvent) => {
    pointer.current = { x: e.clientX, y: e.clientY }
  }
  const onPointerUp = (e: PointerEvent) => {
    const start = pointer.current
    pointer.current = null
    if (!start) return
    const dx = e.clientX - start.x
    const dy = e.clientY - start.y
    if (Math.abs(dx) <= 48 || Math.abs(dx) <= Math.abs(dy)) return
    if (dx < 0 && !last) dispatch({ type: 'ONBOARDING_NEXT' })
    if (dx > 0) back()
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' && !last) dispatch({ type: 'ONBOARDING_NEXT' })
    if (e.key === 'ArrowLeft') back()
  }

  const dark = PANELS[step].dark
  const translate = { transform: `translateX(-${step * 100}%)` }

  return (
    <div
      className="flex h-full touch-pan-y flex-col bg-oat select-none"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (pointer.current = null)}
      onKeyDown={onKeyDown}
    >
      <div className={`relative h-[52%] shrink-0 overflow-hidden ${dark ? 'surface-dark' : ''}`}>
        <div className={SLIDE} style={translate}>
          {PANELS.map((p, i) => (
            <div
              key={i}
              className={`flex h-full w-full shrink-0 overflow-hidden ${p.surface}`}
              inert={i !== step}
              aria-hidden={i !== step}
            >
              {p.art}
            </div>
          ))}
        </div>
        <div className="absolute inset-x-0 top-0 flex h-11 items-center justify-between px-2">
          {step > 0 ? (
            <IconButton label={onboarding.back} tone={dark ? 'onDark' : 'onLight'} onClick={back}>
              <BackIcon />
            </IconButton>
          ) : (
            <span />
          )}
          {!last && (
            <TextButton tone={dark ? 'onDark' : 'onLight'} onClick={() => dispatch({ type: 'ONBOARDING_FINISH' })}>
              {onboarding.skip}
            </TextButton>
          )}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col px-6 pt-5 pb-5">
        <div className={`bg-cream px-5 pt-4 pb-6 ${edgeClass(STEP_EDGE[step])}`}>
          <div className="flex items-center justify-between">
            <p className="sr-only">{onboarding.progressText(step + 1)}</p>
            <CurlProgress progress={step / 2} className="h-6 w-[120px]" />
          </div>
          <div className="mt-3 overflow-hidden">
            <div className={SLIDE} style={translate}>
              {onboarding.steps.map((s, i) => (
                <div key={i} className="w-full shrink-0" inert={i !== step} aria-hidden={i !== step}>
                  <h1 tabIndex={-1} {...(i === step ? { 'data-screen-title': '' } : {})} className="text-display">
                    {s.title}
                  </h1>
                  <p className="mt-2 text-body">{s.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
        <Button full className="mt-auto" onClick={next}>
          {copy.cta}
        </Button>
      </div>
    </div>
  )
}
