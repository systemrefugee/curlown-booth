import type { HairLength } from '../character/character.ts'
import { emptyAnswers, isComplete, screensFor } from '../diagnosis/flow.ts'
import { scoreDiagnosis } from '../diagnosis/score.ts'
import { variants } from '../content/sample.ts'
import { recipeById, type RecipeFilter } from '../content/recipes.ts'
import { ingredientTarget, noFilters, type ProductCategory, type ProductFilters, type ProductType } from '../content/products.ts'
import type { ArticleFilter } from '../content/articles.ts'
import {
  addDays,
  emptySchedule,
  fillRecommended,
  moveOnce,
  recordCare,
  todayISO,
  toggleDone,
  type CareType,
  type Routine,
  type Schedule,
} from '../care/schedule.ts'
import type { Answers, CardData, MultiField, ScreenId, SingleField, VariantId } from '../diagnosis/types.ts'

export type Phase = 'splash' | 'onboarding' | 'main'
/** v4: four tabs. 제품 is no longer a tab: it opens over 레시피 (an ingredient) or 내 컬 (내 재료함). */
export type Tab = 'home' | 'recipes' | 'reading' | 'my'
export type Step =
  | { kind: 'intro' }
  | { kind: 'question'; screen: ScreenId; attempted: boolean }
  | { kind: 'loading' }
  | { kind: 'result' }

export interface Diagnosis {
  step: Step
  answers: Answers
  returnTab: Tab
  triggerId: string | null
  dir: 1 | -1
}

export interface AppState {
  phase: Phase
  onboardingStep: 0 | 1 | 2
  tab: Tab
  diagnosis: Diagnosis | null
  draft: { answers: Answers; screen: ScreenId } | null
  /** Last completed result. */
  result: CardData | null
  /** Shows the home banner until dismissed. */
  justDiagnosed: boolean
  /** Bookmarked content ids. */
  saved: string[]
  /** Phone, the four result frames, or the character review board. */
  stage: 'phone' | 'board' | 'characters'
  /** Open recipe detail; cooking is the 요리 모드 step (steps.length = the completion page). */
  recipe: { id: string; cooking: number | null } | null
  recipeFilter: RecipeFilter
  /** Checked step indexes, per recipe id. */
  doneSteps: Record<string, number[]>
  /** 제품 (내 재료함) open over the current tab. */
  productsOpen: boolean
  productCategory: ProductCategory
  productFilters: ProductFilters
  /** ISO date the app treats as today; set at launch. */
  today: string
  /** When the last result was made, for the 6-week re-diagnosis countdown. */
  diagnosedAt: string | null
  /** Open article in 읽을거리. */
  article: string | null
  readingFilter: ArticleFilter
  forMyType: boolean
  schedule: Schedule
  careView: 'week' | 'month'
  sheet: Sheet | null
  /** Mock lock screen with the care reminder notification. */
  lockScreen: boolean
  /** The date the home reminder was dismissed. */
  reminderDismissed: string | null
  /** The card character's length (not diagnosed; the card has a toggle). */
  hairLength: HairLength
}

export type Sheet =
  | { kind: 'day'; date: string; triggerId: string | null }
  | { kind: 'routine'; careType?: CareType; recipeId?: string; triggerId: string | null }
  | { kind: 'productFilter'; filter: 'price' | 'texture' | 'weight'; triggerId: string | null }
  | { kind: 'productInfo'; id: string; triggerId: string | null }

export type PresetId = 'splash' | 'onboarding' | 'homeBefore' | 'homeAfter' | 'intro' | `result:${VariantId}`

type SetAnswer = { [F in SingleField]: { type: 'SET_ANSWER'; field: F; value: Answers[F] } }[SingleField]
type ToggleAnswer = { [F in MultiField]: { type: 'TOGGLE_ANSWER'; field: F; value: Answers[F][number] } }[MultiField]

export type Action =
  | { type: 'SPLASH_DONE' }
  | { type: 'ONBOARDING_NEXT' }
  | { type: 'ONBOARDING_BACK' }
  | { type: 'ONBOARDING_FINISH' }
  | { type: 'SELECT_TAB'; tab: Tab }
  | { type: 'DISMISS_BANNER' }
  | { type: 'TOGGLE_SAVED'; id: string }
  | { type: 'OPEN_DIAGNOSIS'; triggerId: string | null }
  | { type: 'START_QUIZ' }
  | { type: 'RESUME_QUIZ' }
  | SetAnswer
  | ToggleAnswer
  | { type: 'NEXT' }
  | { type: 'BACK' }
  | { type: 'SHOW_RESULT' }
  | { type: 'RETAKE' }
  | { type: 'CLOSE_DIAGNOSIS' }
  | { type: 'VIEW_RECIPES' }
  | { type: 'PRESET'; id: PresetId; triggerId?: string }
  | { type: 'SET_STAGE'; stage: AppState['stage'] }
  | { type: 'OPEN_RECIPE'; id: string }
  | { type: 'CLOSE_RECIPE' }
  | { type: 'SET_RECIPE_FILTER'; filter: RecipeFilter }
  | { type: 'TOGGLE_STEP'; id: string; index: number }
  | { type: 'START_COOKING' }
  | { type: 'COOK_NEXT' }
  | { type: 'COOK_BACK' }
  | { type: 'EXIT_COOKING' }
  | { type: 'SHOW_PRODUCTS'; productType: ProductType }
  | { type: 'OPEN_PRODUCTS' }
  | { type: 'CLOSE_PRODUCTS' }
  | { type: 'SET_PRODUCT_CATEGORY'; category: ProductCategory }
  | { type: 'SET_PRODUCT_FILTER'; filters: Partial<ProductFilters> }
  | { type: 'OPEN_ARTICLE'; id: string }
  | { type: 'CLOSE_ARTICLE' }
  | { type: 'SET_READING_FILTER'; filter: ArticleFilter }
  | { type: 'TOGGLE_FOR_MY_TYPE' }
  | { type: 'SET_CARE_VIEW'; view: AppState['careView'] }
  | { type: 'OPEN_SHEET'; sheet: Sheet }
  | { type: 'CLOSE_SHEET' }
  | { type: 'SET_ROUTINE'; routine: Routine }
  | { type: 'REMOVE_ROUTINE'; careType: CareType }
  | { type: 'FILL_RECOMMENDED' }
  | { type: 'MOVE_ONCE'; careType: CareType; from: string; to: string }
  | { type: 'TOGGLE_CARE_DONE'; date: string; careType: CareType }
  | { type: 'RECORD_CARE'; careType: CareType }
  | { type: 'SHOW_LOCK_SCREEN' }
  | { type: 'HIDE_LOCK_SCREEN' }
  | { type: 'OPEN_FROM_NOTIFICATION'; recipeId: string }
  | { type: 'DISMISS_REMINDER' }
  | { type: 'SET_HAIR_LENGTH'; length: HairLength }

export const initialState: AppState = {
  phase: 'splash',
  onboardingStep: 0,
  tab: 'home',
  diagnosis: null,
  draft: null,
  result: null,
  justDiagnosed: false,
  saved: [],
  stage: 'phone',
  recipe: null,
  recipeFilter: 'all',
  doneSteps: {},
  productsOpen: false,
  productCategory: 'cleanse',
  productFilters: noFilters,
  today: todayISO(),
  diagnosedAt: null,
  article: null,
  readingFilter: 'all',
  forMyType: false,
  schedule: emptySchedule(),
  careView: 'week',
  sheet: null,
  lockScreen: false,
  reminderDismissed: null,
  hairLength: 'long',
}

function question(screen: ScreenId): Step {
  return { kind: 'question', screen, attempted: false }
}

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
}

function toggleAnswer(a: Answers, action: ToggleAnswer): Answers {
  if (action.field !== 'treatments') {
    return { ...a, [action.field]: toggle(a[action.field] as string[], action.value) }
  }
  // 없음 is exclusive: it clears the other treatments and both follow-ups.
  if (action.value === 'none') {
    const on = !a.treatments.includes('none')
    return { ...a, treatments: on ? ['none'] : [], treatmentWhen: null, treatmentRemains: null }
  }
  return { ...a, treatments: toggle(a.treatments.filter((t) => t !== 'none'), action.value) }
}

function preset(state: AppState, id: PresetId, triggerId: string | null): AppState {
  const main = {
    ...state,
    phase: 'main' as const,
    stage: 'phone' as const,
    recipe: null,
    recipeFilter: 'all' as const,
    doneSteps: {},
    productsOpen: false,
    productCategory: 'cleanse' as const,
    productFilters: noFilters,
    article: null,
    readingFilter: 'all' as const,
    forMyType: false,
    sheet: null,
    lockScreen: false,
    reminderDismissed: null,
  }
  // Review results are dated yesterday, so the re-diagnosis countdown reads 41일.
  const yesterday = addDays(state.today, -1)
  switch (id) {
    case 'splash':
      return { ...initialState, today: state.today }
    case 'onboarding':
      return { ...initialState, today: state.today, phase: 'onboarding' }
    case 'homeBefore':
      return {
        ...main,
        tab: 'home',
        diagnosis: null,
        draft: null,
        result: null,
        diagnosedAt: null,
        justDiagnosed: false,
        schedule: emptySchedule(),
      }
    case 'homeAfter': {
      const result = scoreDiagnosis(variants.basic.answers)
      return {
        ...main,
        tab: 'home',
        diagnosis: null,
        draft: null,
        result,
        diagnosedAt: yesterday,
        justDiagnosed: false,
        schedule: fillRecommended(emptySchedule(), result),
      }
    }
    case 'intro':
      return {
        ...main,
        diagnosis: {
          step: { kind: 'intro' },
          answers: emptyAnswers(),
          returnTab: state.phase === 'main' ? state.tab : 'home',
          triggerId,
          dir: 1,
        },
      }
    default: {
      const answers = variants[id.slice('result:'.length) as VariantId].answers
      return {
        ...main,
        tab: 'home',
        diagnosis: { step: { kind: 'result' }, answers, returnTab: 'home', triggerId: null, dir: 1 },
        draft: null,
        result: scoreDiagnosis(answers),
        diagnosedAt: yesterday,
        justDiagnosed: true,
        schedule: emptySchedule(),
      }
    }
  }
}

export function reducer(state: AppState, action: Action): AppState {
  const d = state.diagnosis
  const withDiagnosis = (patch: Partial<Diagnosis>): AppState => ({ ...state, diagnosis: { ...d!, ...patch } })

  switch (action.type) {
    case 'SPLASH_DONE':
      return { ...state, phase: 'onboarding', onboardingStep: 0 }
    case 'ONBOARDING_NEXT':
      return { ...state, onboardingStep: Math.min(2, state.onboardingStep + 1) as AppState['onboardingStep'] }
    case 'ONBOARDING_BACK':
      return { ...state, onboardingStep: Math.max(0, state.onboardingStep - 1) as AppState['onboardingStep'] }
    case 'ONBOARDING_FINISH':
      return { ...state, phase: 'main', tab: 'home' }
    case 'SELECT_TAB':
      return { ...state, tab: action.tab, productsOpen: false }
    case 'DISMISS_BANNER':
      return { ...state, justDiagnosed: false }
    case 'TOGGLE_SAVED':
      return { ...state, saved: toggle(state.saved, action.id) }
    case 'SET_STAGE':
      return { ...state, stage: action.stage }
    case 'PRESET':
      return preset(state, action.id, action.triggerId ?? null)

    case 'OPEN_DIAGNOSIS':
      return {
        ...state,
        diagnosis: {
          step: { kind: 'intro' },
          answers: emptyAnswers(),
          returnTab: state.tab,
          triggerId: action.triggerId,
          dir: 1,
        },
      }
    case 'START_QUIZ':
      if (!d) return state
      return { ...withDiagnosis({ step: question('treatment'), answers: emptyAnswers(), dir: 1 }), draft: null }
    case 'RESUME_QUIZ': {
      if (!d || !state.draft) return state
      const { answers, screen } = state.draft
      const screens = screensFor(answers)
      // A draft screen can drop out of the list (없음 chosen after it); fall back to the first gap.
      const target = screens.includes(screen)
        ? screen
        : (screens.find((s) => !isComplete(s, answers)) ?? screens[screens.length - 1])
      return { ...withDiagnosis({ step: question(target), answers, dir: 1 }), draft: null }
    }

    case 'SET_ANSWER':
      if (d?.step.kind !== 'question') return state
      return withDiagnosis({ answers: { ...d.answers, [action.field]: action.value } })
    case 'TOGGLE_ANSWER':
      if (d?.step.kind !== 'question') return state
      return withDiagnosis({ answers: toggleAnswer(d.answers, action) })

    case 'NEXT': {
      if (d?.step.kind !== 'question') return state
      const { screen } = d.step
      if (!isComplete(screen, d.answers)) return withDiagnosis({ step: { ...d.step, attempted: true } })
      const screens = screensFor(d.answers)
      const next = screens[screens.indexOf(screen) + 1]
      return withDiagnosis({ step: next ? question(next) : { kind: 'loading' }, dir: 1 })
    }
    case 'BACK': {
      if (d?.step.kind !== 'question') return state
      const screens = screensFor(d.answers)
      const index = screens.indexOf(d.step.screen)
      return withDiagnosis({ step: index <= 0 ? { kind: 'intro' } : question(screens[index - 1]), dir: -1 })
    }

    case 'SHOW_RESULT':
      if (d?.step.kind !== 'loading') return state
      return {
        ...withDiagnosis({ step: { kind: 'result' } }),
        result: scoreDiagnosis(d.answers),
        diagnosedAt: state.today,
        justDiagnosed: true,
        draft: null,
      }
    case 'RETAKE':
      if (!d) return state
      return withDiagnosis({ step: { kind: 'intro' }, answers: emptyAnswers(), dir: 1 })

    case 'CLOSE_DIAGNOSIS': {
      if (!d) return state
      // Questions and loading keep a draft; the intro and result leave the draft as it was.
      const draft =
        d.step.kind === 'question'
          ? { answers: d.answers, screen: d.step.screen }
          : d.step.kind === 'loading'
            ? { answers: d.answers, screen: 'porosity' as const }
            : state.draft
      return { ...state, diagnosis: null, draft, tab: d.returnTab }
    }
    case 'VIEW_RECIPES':
      return { ...state, diagnosis: null, tab: 'recipes', recipe: null, productsOpen: false }

    case 'OPEN_RECIPE':
      return { ...state, tab: 'recipes', recipe: { id: action.id, cooking: null }, productsOpen: false }
    case 'CLOSE_RECIPE':
      return { ...state, recipe: null }
    case 'SET_RECIPE_FILTER':
      return { ...state, recipeFilter: action.filter }
    case 'TOGGLE_STEP':
      return {
        ...state,
        doneSteps: { ...state.doneSteps, [action.id]: toggle(state.doneSteps[action.id] ?? [], action.index) },
      }
    case 'START_COOKING':
    case 'COOK_NEXT':
    case 'COOK_BACK':
    case 'EXIT_COOKING': {
      const open = state.recipe
      const recipe = open && recipeById(open.id)
      if (!open || !recipe) return state
      if (action.type !== 'START_COOKING' && open.cooking === null) return state
      const step = open.cooking ?? 0
      const cooking =
        action.type === 'START_COOKING'
          ? 0
          : action.type === 'EXIT_COOKING'
            ? null
            : action.type === 'COOK_NEXT'
              ? Math.min(recipe.steps.length, step + 1)
              : Math.max(0, step - 1)
      return { ...state, recipe: { ...open, cooking } }
    }
    case 'SHOW_PRODUCTS': {
      const target = ingredientTarget(action.productType)
      return {
        ...state,
        productsOpen: true,
        productCategory: target.category,
        productFilters: { ...noFilters, texture: target.texture },
      }
    }
    case 'OPEN_PRODUCTS':
      return { ...state, productsOpen: true }
    case 'CLOSE_PRODUCTS':
      return { ...state, productsOpen: false }
    case 'SET_PRODUCT_CATEGORY':
      return {
        ...state,
        productCategory: action.category,
        productFilters: { ...state.productFilters, texture: null },
      }
    case 'SET_PRODUCT_FILTER':
      return { ...state, productFilters: { ...state.productFilters, ...action.filters } }

    case 'OPEN_ARTICLE':
      return { ...state, tab: 'reading', article: action.id, productsOpen: false }
    case 'CLOSE_ARTICLE':
      return { ...state, article: null }
    case 'SET_READING_FILTER':
      return { ...state, readingFilter: action.filter }
    case 'TOGGLE_FOR_MY_TYPE':
      return { ...state, forMyType: !state.forMyType }

    case 'SET_CARE_VIEW':
      return { ...state, careView: action.view }
    case 'OPEN_SHEET':
      return { ...state, sheet: action.sheet }
    case 'CLOSE_SHEET':
      return { ...state, sheet: null }
    case 'SET_ROUTINE':
      return {
        ...state,
        schedule: { ...state.schedule, routines: { ...state.schedule.routines, [action.routine.type]: action.routine } },
      }
    case 'REMOVE_ROUTINE': {
      const { [action.careType]: _removed, ...routines } = state.schedule.routines
      return { ...state, schedule: { ...state.schedule, routines } }
    }
    case 'FILL_RECOMMENDED':
      if (!state.result) return state
      return { ...state, schedule: fillRecommended(state.schedule, state.result) }
    case 'MOVE_ONCE':
      return { ...state, schedule: moveOnce(state.schedule, action.careType, action.from, action.to) }
    case 'TOGGLE_CARE_DONE':
      return { ...state, schedule: toggleDone(state.schedule, action.date, action.careType) }
    case 'RECORD_CARE':
      return { ...state, schedule: recordCare(state.schedule, state.today, action.careType) }

    case 'SHOW_LOCK_SCREEN':
      return { ...state, lockScreen: true, sheet: null }
    case 'HIDE_LOCK_SCREEN':
      return { ...state, lockScreen: false }
    case 'OPEN_FROM_NOTIFICATION':
      return {
        ...state,
        lockScreen: false,
        phase: 'main',
        diagnosis: null,
        sheet: null,
        tab: 'recipes',
        productsOpen: false,
        recipe: { id: action.recipeId, cooking: null },
      }
    case 'DISMISS_REMINDER':
      return { ...state, reminderDismissed: state.today }
    case 'SET_HAIR_LENGTH':
      return { ...state, hairLength: action.length }
  }
}
