import { useEffect, useReducer } from 'react'
import { CurlownApp, surfacesFor } from './app/CurlownApp'
import { frameScale, PhoneFrame, useViewport } from './app/PhoneFrame'
import { CharacterBoard } from './app/CharacterBoard'
import { ResultBoard } from './app/ResultBoard'
import { initialState, reducer, type PresetId } from './app/store'
import { StoreContext, useStore } from './app/StoreContext'
import { characterBoard, stage, variantName } from './content/copy'
import { VARIANT_IDS } from './content/sample'
import { TimerProvider } from './recipes/TimerChip'
import { Wordmark } from './ui/pattern'
import { fill } from './ui/primitives'

const PANEL_WIDTH = 320

function PanelButton({ id, pressed, onClick, children }: { id?: string; pressed?: boolean; onClick: () => void; children: string }) {
  return (
    <button
      id={id}
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`flex min-h-11 w-full items-center px-4 text-left text-[15px] font-semibold transition-[background-color,color] duration-150 ${
        pressed ? 'bg-chocolate text-cream' : `text-chocolate ${fill.cream}`
      }`}
    >
      {children}
    </button>
  )
}

/** Review shortcuts beside the phone. Lives outside the app, so it stays usable while the dialog is open. */
function Panel() {
  const { state, dispatch } = useStore()
  const jump = (id: PresetId) => dispatch({ type: 'PRESET', id })
  const flows: [PresetId, string][] = [
    ['splash', stage.flow.splash],
    ['onboarding', stage.flow.onboarding],
    ['homeBefore', stage.flow.homeBefore],
    ['homeAfter', stage.flow.homeAfter],
  ]
  return (
    <aside aria-label={stage.panelLabel} className="no-scrollbar h-dvh shrink-0 overflow-y-auto px-6 py-8" style={{ width: PANEL_WIDTH }}>
      <div className="flex items-baseline justify-between">
        <Wordmark size={20} />
        <span className="eyebrow text-cocoa">{stage.version}</span>
      </div>
      <p className="mt-2 text-caption text-cocoa">{stage.note}</p>

      <h2 className="mt-8 text-h3">{stage.flowHeading}</h2>
      <div className="mt-3 space-y-2">
        {flows.map(([id, label]) => (
          <PanelButton key={id} onClick={() => jump(id)}>
            {label}
          </PanelButton>
        ))}
        <PanelButton id="cta-panel-lock" onClick={() => dispatch({ type: 'SHOW_LOCK_SCREEN' })}>
          {stage.lockScreen}
        </PanelButton>
        <PanelButton
          id="cta-panel-intro"
          onClick={() => dispatch({ type: 'PRESET', id: 'intro', triggerId: 'cta-panel-intro' })}
        >
          {stage.flow.intro}
        </PanelButton>
      </div>

      <h2 className="mt-8 text-h3">{stage.resultHeading}</h2>
      <div className="mt-3 space-y-2">
        {VARIANT_IDS.map((id) => (
          <PanelButton key={id} onClick={() => jump(`result:${id}`)}>
            {variantName[id]}
          </PanelButton>
        ))}
        <PanelButton
          pressed={state.stage === 'board'}
          onClick={() => dispatch({ type: 'SET_STAGE', stage: state.stage === 'board' ? 'phone' : 'board' })}
        >
          {stage.boardToggle}
        </PanelButton>
      </div>

      <h2 className="mt-8 text-h3">{characterBoard.panelHeading}</h2>
      <div className="mt-3 space-y-2">
        <PanelButton
          pressed={state.stage === 'characters'}
          onClick={() => dispatch({ type: 'SET_STAGE', stage: state.stage === 'characters' ? 'phone' : 'characters' })}
        >
          {characterBoard.toggle}
        </PanelButton>
      </div>
    </aside>
  )
}

function Stage() {
  const { state, dispatch } = useStore()
  const viewport = useViewport()
  const fullBleed = viewport.width < 600
  const showPanel = viewport.width >= 960
  const surfaces = surfacesFor(state)

  // The board needs the panel; narrow viewports always show the phone.
  useEffect(() => {
    if (!showPanel && state.stage !== 'phone') dispatch({ type: 'SET_STAGE', stage: 'phone' })
  }, [showPanel, state.stage, dispatch])

  if (fullBleed) {
    return (
      <PhoneFrame fullBleed scale={1} top={surfaces.top} bottom={surfaces.bottom}>
        <CurlownApp />
      </PhoneFrame>
    )
  }

  const availableWidth = viewport.width - (showPanel ? PANEL_WIDTH : 0)
  const board = showPanel ? state.stage : 'phone'
  return (
    <div className="flex min-h-dvh bg-oat">
      {showPanel && <Panel />}
      <div className="flex min-w-0 flex-1 items-center justify-center">
        {board === 'board' ? (
          <ResultBoard availableWidth={availableWidth} availableHeight={viewport.height} />
        ) : board === 'characters' ? (
          <CharacterBoard />
        ) : (
          <PhoneFrame
            fullBleed={false}
            scale={frameScale(viewport, availableWidth)}
            top={surfaces.top}
            bottom={surfaces.bottom}
          >
            <CurlownApp />
          </PhoneFrame>
        )}
      </div>
    </div>
  )
}

export default function App() {
  const [state, dispatch] = useReducer(reducer, initialState)
  return (
    <StoreContext.Provider value={{ state, dispatch }}>
      {/* Above the stage, so step timers survive the phone/full-bleed layout switch. */}
      <TimerProvider>
        <Stage />
      </TimerProvider>
    </StoreContext.Provider>
  )
}
