import { useEffect, useRef, type JSX } from 'react'
import { Home } from '../screens/Home'
import { MyCurl } from '../screens/MyCurl'
import { Onboarding } from '../screens/Onboarding'
import { Products } from '../screens/Products'
import { Reading } from '../screens/Reading'
import { Recipes } from '../screens/Recipes'
import { Splash } from '../screens/Splash'
import { DiagnosisFlow } from '../diagnosis/DiagnosisFlow'
import { recipeById } from '../content/recipes'
import { CookingMode } from '../recipes/CookingMode'
import { LockScreen } from '../care/LockScreen'
import { Sheets } from './Sheets'
import { useReducedMotion } from '../ui/motion'
import { TabBar } from '../ui/TabBar'
import type { Surface } from './PhoneFrame'
import type { AppState, Tab } from './store'
import { useStore } from './StoreContext'

const TAB_SCREENS: Record<Tab, () => JSX.Element> = {
  home: Home,
  recipes: Recipes,
  reading: Reading,
  my: MyCurl,
}


/** Which surface touches the status bar and the home indicator, so the device chrome matches. */
export function surfacesFor(state: AppState): { top: Surface; bottom: Surface } {
  const step = state.diagnosis?.step.kind
  // v2: oat pages with cream paper on them; chocolate for the splash, the
  // loading label, the lock screen, and the chocolate heroes (home, the reading
  // cover, the first onboarding drawing); cream under the tab bar.
  if (state.lockScreen) return { top: 'chocolate', bottom: 'chocolate' }
  if (state.phase === 'splash') return { top: 'chocolate', bottom: 'chocolate' }
  if (state.phase === 'onboarding') return { top: state.onboardingStep === 0 ? 'chocolate' : 'oat', bottom: 'oat' }
  if (step === 'intro' || step === 'question' || step === 'result') return { top: 'oat', bottom: 'oat' }
  if (step === 'loading') return { top: 'chocolate', bottom: 'chocolate' }
  if (state.recipe?.cooking != null) return { top: 'oat', bottom: 'oat' }
  const darkTop = state.tab === 'home' || (state.tab === 'reading' && !state.article)
  return { top: darkTop ? 'chocolate' : 'oat', bottom: 'cream' }
}

export function CurlownApp() {
  const { state, dispatch } = useStore()
  const reduced = useReducedMotion()
  const rootRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLElement>(null)
  const previous = useRef({
    diagnosis: state.diagnosis,
    recipe: state.recipe,
    article: state.article,
    sheet: state.sheet,
    lockScreen: state.lockScreen,
  })
  const d = state.diagnosis
  const cookingRecipe = state.recipe?.cooking != null ? recipeById(state.recipe.id) : undefined
  // Opaque overlays hide the app; a sheet leaves it visible behind its scrim but out of reach.
  const opaque = d !== null || cookingRecipe !== undefined || state.lockScreen
  const blocked = opaque || state.sheet !== null

  const screenKey = [
    state.phase,
    state.onboardingStep,
    state.tab,
    state.productsOpen,
    d?.step.kind ?? '',
    d?.step.kind === 'question' ? d.step.screen : '',
    state.recipe?.id ?? '',
    state.recipe?.cooking ?? '',
    state.article ?? '',
    state.sheet ? `${state.sheet.kind}:${'date' in state.sheet ? state.sheet.date : ''}` : '',
    state.lockScreen,
  ].join('|')

  // Opening or closing a recipe starts the page at the top. Declared before the
  // focus effect so a returning focus target can scroll itself back into view.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [state.tab, state.phase, state.recipe?.id, state.article, state.productsOpen])

  // On every screen change, focus moves to the new H1. Closing an overlay or a
  // recipe returns focus to the control that opened it, when it still exists.
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const was = previous.current
    previous.current = {
      diagnosis: state.diagnosis,
      recipe: state.recipe,
      article: state.article,
      sheet: state.sheet,
      lockScreen: state.lockScreen,
    }
    let returnTo: string | null = null
    if (was.sheet && !state.sheet && !state.lockScreen) returnTo = was.sheet.triggerId
    else if (was.lockScreen && !state.lockScreen) returnTo = 'cta-panel-lock'
    else if (was.diagnosis && !state.diagnosis) returnTo = was.diagnosis.triggerId
    else if (was.recipe?.cooking != null && state.recipe && state.recipe.cooking === null) returnTo = 'cta-cooking'
    else if (was.recipe && !state.recipe && state.tab === 'recipes') returnTo = `recipe-card-${was.recipe.id}`
    else if (was.article && !state.article && state.tab === 'reading') returnTo = `article-card-${was.article}`
    if (returnTo) {
      const target = document.getElementById(returnTo)
      if (target && !target.closest('[inert]')) {
        target.focus()
        return
      }
    }
    const dialogs = root.querySelectorAll('[role="dialog"]')
    const scope = dialogs[dialogs.length - 1] ?? root
    scope.querySelector<HTMLElement>('[data-screen-title]')?.focus({ preventScroll: true })
    // screenKey captures every change that should move focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screenKey])

  const selectTab = (tab: Tab) => {
    if (tab === state.tab) {
      scrollRef.current?.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
      return
    }
    dispatch({ type: 'SELECT_TAB', tab })
  }

  let content: JSX.Element
  if (state.phase === 'splash') content = <Splash />
  else if (state.phase === 'onboarding') content = <Onboarding />
  else {
    const Screen = state.productsOpen ? Products : TAB_SCREENS[state.tab]
    content = (
      // Hidden, not just inert, under the opaque dialog: otherwise its cream edge bleeds through the rounded screen clip.
      <div className={`flex h-full flex-col ${opaque ? 'invisible' : ''}`} inert={blocked} aria-hidden={blocked}>
        <main ref={scrollRef} className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain bg-oat">
          <Screen key={state.productsOpen ? `${state.tab}-products` : state.tab} />
        </main>
        <TabBar active={state.tab} onSelect={selectTab} />
      </div>
    )
  }

  return (
    <div ref={rootRef} className="relative h-full">
      {state.phase === 'splash' || state.phase === 'onboarding' ? (
        <main className={`h-full ${state.lockScreen ? 'invisible' : ''}`} inert={state.lockScreen}>
          {content}
        </main>
      ) : (
        content
      )}
      {state.phase === 'main' && d && <DiagnosisFlow />}
      {state.phase === 'main' && !d && cookingRecipe && (
        <CookingMode recipe={cookingRecipe} step={state.recipe!.cooking!} />
      )}
      {state.phase === 'main' && !opaque && <Sheets />}
      {state.lockScreen && <LockScreen />}
    </div>
  )
}
