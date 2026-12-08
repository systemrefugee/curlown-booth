import { useEffect, useLayoutEffect, useMemo, useReducer, useState } from 'react'
import { AppContext } from './context.ts'
import { INITIAL, reduce, schemeFor, type Action, type AppState } from './state.ts'
import type { ScreenProps } from './screens/types.ts'
import { loadSettings, saveSettings, type Settings } from './settings.ts'
import { createTapGuard, installTapGuard } from './tapGuard.ts'
import { useIdle } from './useIdle.ts'
import { BottomNav } from './ui/BottomNav.tsx'
import { CameraLayer } from './screens/CameraLayer.tsx'
import { HomePrompt } from './screens/HomePrompt.tsx'
import { NewLabelPrompt } from './screens/NewLabelPrompt.tsx'
import { Idle } from './screens/Idle.tsx'
import { Keypad } from './screens/Keypad.tsx'
import { Label } from './screens/Label.tsx'
import { Recipe } from './screens/Recipe.tsx'
import { StaffLayer } from './screens/StaffLayer.tsx'
import { Steps } from './screens/Steps.tsx'
import { Tabs } from './screens/tabs/Tabs.tsx'

/** The visit's screens, under the bottom nav. */
const FLOW: readonly AppState['screen'][] = ['label', 'recipe', 'tabs']
/** Back to idle, the last screen fades out in this long (ipad.css, fade-out). */
const LEAVE_MS = 450
const noop = () => {}

/**
 * A visit's screen, in one place in the tree whether it is in use or going: in use it is drawn as always; going (back
 * to idle), it keeps the state it had, its own colours and the nav it had, over idle, fading out, taking no taps.
 */
function Leaving({
  screen,
  state,
  dispatch,
  leaving,
  render,
}: {
  screen: AppState['screen']
  state: AppState
  dispatch(a: Action): void
  leaving: AppState | null
  render(p: ScreenProps): React.ReactNode
}) {
  const going = state.screen !== screen && leaving?.screen === screen
  if (state.screen !== screen && !going) return null
  const s = going ? leaving! : state
  return (
    // in use, the wrapper is no box at all (contents); going, the screen's own box over everything, fading
    <div
      className={going ? 'pointer-events-none absolute inset-0 z-[30] bg-page text-ink animate-fade-out motion-reduce:animate-none' : 'contents'}
      data-scheme={going ? schemeFor(s) : undefined}
      data-testid={going ? 'leaving' : undefined}
      inert={going || undefined}
    >
      {render({ state: s, dispatch: going ? noop : dispatch })}
      {/* and whatever lay over it (the nav, the steps pager, the 처음으로 popup just answered) goes with it */}
      {going && (
        <>
          <BottomNav state={s} dispatch={noop} />
          {s.detail?.kind === 'steps' && <Steps state={s} dispatch={noop} />}
          <HomePrompt state={s} dispatch={noop} />
          <NewLabelPrompt state={s} dispatch={noop} />
        </>
      )}
    </div>
  )
}

/** The reducer with Math.random dealing each new visit's stamp colours (state.ts, dealCombos). */
const appReduce = (s: AppState, a: Action) => reduce(s, a)

export function App() {
  const [state, dispatch] = useReducer(appReduce, INITIAL)
  const [settings, setSettingsState] = useState<Settings>(() => loadSettings(localStorage))
  const [staffOpen, setStaffOpen] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)

  const ctx = useMemo(
    () => ({
      settings,
      setSettings: (s: Settings) => {
        saveSettings(localStorage, s)
        setSettingsState(s)
      },
      openStaff: () => setStaffOpen(true),
      setPickerOpen,
    }),
    [settings],
  )

  // Ghost taps (tapGuard.ts): for 400 ms after the view changes, a click is the second half of a double tap landing on
  // what the first half opened, so it is dropped before any handler sees it. Pointer events always pass (the staff
  // hold needs its pointerup). The view is the screen, the detail (steps included), the stamp picker and the staff panel.
  const [guard] = useState(createTapGuard)
  useEffect(() => installTapGuard(window, guard), [guard])
  // The new-label and 처음으로 popups are views too: their [네]/[아니요] get the same protection as the stamp picker's options.
  const d = state.detail
  const view = `${state.screen}|${d ? `${d.kind}:${d.kind === 'steps' ? d.recipeId : d.kind === 'stamp' ? d.stamp : d.id}` : ''}|${pickerOpen}|${staffOpen}|${state.prompt ?? ''}|${state.homeAsk}`
  // A layout effect: it runs in the same task as the tap that changed the view, before the next tap can arrive.
  useLayoutEffect(() => guard.changed(performance.now()), [view, guard])

  useIdle(settings.idleSeconds, state.screen !== 'idle', () => dispatch({ type: 'timeout' }), `${state.screen}|${state.visit?.key ?? ''}`)

  // Back to idle ([처음으로] → [네], or the timeout): the visit's last screen stays as it was, over idle, and fades out
  // (owner, 12/06 round 13: no 또 만나요 screen). The same screen goes on being drawn, so nothing in it moves or jumps
  // as it goes; it takes no taps. (Kept from the render before, as React allows: no frame without it.)
  const [before, setBefore] = useState(state)
  const [leaving, setLeaving] = useState<AppState | null>(null)
  if (before !== state) {
    setBefore(state)
    if (state.screen === 'idle' && FLOW.includes(before.screen)) setLeaving(before)
    else if (state.screen !== 'idle' && leaving) setLeaving(null)
  }
  useEffect(() => {
    if (!leaving) return
    const t = setTimeout(() => setLeaving(null), LEAVE_MS)
    return () => clearTimeout(t)
  }, [leaving])

  const props = { state, dispatch }
  // The bottom nav: all five items on the tabs, 처음으로 alone on the label and the recipe (owner, 12/05 evening).
  const nav = FLOW.includes(state.screen)

  // isolate: the root is the stacking context, so the camera layer (z -1) sits above the root's background and under
  // every screen (CameraLayer.tsx).
  return (
    <AppContext.Provider value={ctx}>
      <div
        data-scheme={schemeFor(state)}
        className="absolute inset-0 isolate overflow-hidden bg-page text-ink"
        style={settings.flip ? { transform: 'rotate(180deg)' } : undefined}
        onContextMenu={(e) => e.preventDefault()}
      >
        {state.screen === 'idle' && <Idle {...props} />}
        {state.screen === 'keypad' && <Keypad {...props} />}
        <Leaving screen="label" state={state} dispatch={dispatch} leaving={leaving} render={(p) => <Label {...p} />} />
        <Leaving screen="recipe" state={state} dispatch={dispatch} leaving={leaving} render={(p) => <Recipe {...p} />} />
        <Leaving screen="tabs" state={state} dispatch={dispatch} leaving={leaving} render={(p) => <Tabs {...p} />} />
        {nav && <BottomNav {...props} />}
        {state.detail?.kind === 'steps' && <Steps {...props} />}
        <HomePrompt {...props} />
        <NewLabelPrompt {...props} />
        <CameraLayer {...props} />
        <StaffLayer {...props} open={staffOpen} onClose={() => setStaffOpen(false)} />
      </div>
    </AppContext.Provider>
  )
}
