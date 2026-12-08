// iPad demo screen state: one pure reducer, kept in memory only (the URL never changes).
// Types are shared by the content, camera and screen modules; Task 1 adds INITIAL, SAMPLE_KEY and reduce().
import type { LabelKey } from '../booth/result.ts'
import { PRODUCTS } from './content/products.ts'
import { seedOwned } from './content/recipe.ts'
import { STAMP_QUESTIONS } from './content/stamps.ts'

export type StampKind = 'BAL' | 'POR' | 'HP'
export type Stamps = { BAL?: 'P' | 'E' | 'M' | 'D'; POR?: 'L' | 'N' | 'H'; HP?: 'O' | 'X' }
export type Tab = 'today' | 'recipes' | 'reading' | 'mycurl'
export type Detail =
  | {
      kind: 'steps'
      recipeId: 'mine' | string
      /** The detail it was opened from (a library recipe's [단계별로 보기]): closing it returns there. */
      from?: Detail
      /**
       * How it comes in, when 오늘's [레시피 시작 ›] grew over the screen first (owner, 12/06 round 15; Tabs.tsx): it pops
       * in as the shape fades (pop), or with reduced motion simply fades in. Otherwise it is there at once.
       */
      enter?: 'pop' | 'fade'
    }
  | { kind: 'recipe'; id: string }
  | { kind: 'article'; id: string }
  | { kind: 'product'; id: string; /** The detail it was opened from (a recipe's 재료 row): [← 뒤로] returns there. */ from?: Detail }
  /** A stamp's page, from its circle on the 내 컬 card (owner, 12/06 round 16; tabs/StampDetail.tsx). */
  | { kind: 'stamp'; stamp: StampKind }
export type Screen = 'idle' | 'keypad' | 'label' | 'recipe' | 'tabs'

export interface Visit {
  key: LabelKey
  stamps: Stamps
  source: 'scan' | 'keypad' | 'sample'
  /**
   * The products the visitor has ("가지고 있어요"), oldest first: the recipe uses the most recent of a type instead of
   * the recommendation. A visit starts with a few already checked, as an example (seedOwned); a new visit, [처음으로]
   * and the idle timeout end the visit, so the next one starts from its own seed.
   */
  owned: string[]
  /** The visitor has checked or unchecked something: a stamp change no longer re-seeds `owned`. */
  ownedTouched: boolean
  /**
   * Each stamp's colour: an index into the stamp combos (ui/CircleButton.tsx, STAMP_COMBOS). Before a pick it is the
   * default dealt when the visit starts, three with different backgrounds (owner, 12/05 rounds 5 and 6); a pick makes
   * it the colour its letter floated in (letterCombos; owner, 12/06 round 17), so the label, the 내 컬 card and the stamp
   * pages agree. Two stamps may then share a background.
   */
  combos: Record<StampKind, number>
  /**
   * The letters' colours on the label's floating letters (owner, 12/06 round 17: "하나의 값 안에서는 각각 다른
   * 컬러팔레트"): for each stamp, every letter a combo on a different background, dealt when the visit starts and kept
   * for the whole visit (dealLetterCombos).
   */
  letterCombos: Record<StampKind, Record<string, number>>
}

/**
 * The stamp combos (ui/CircleButton.tsx, STAMP_COMBOS): the four circle combos, then pink with burgundy (owner, 12/05
 * round 6). COMBO_BG is each one's background: 2 (pink, lemon letter) and 4 (pink, burgundy letter) share pink.
 */
export const COMBO_COUNT = 5
export const COMBO_BG = [0, 1, 2, 3, 2] as const
const PINK = 2

/**
 * Three combos whose backgrounds all differ, in a random order: a Fisher–Yates shuffle of the four backgrounds with
 * `rand`, the first three, and for pink either of its two letters. Every one of the 42 such deals can come up.
 */
export function dealCombos(rand: () => number): Record<StampKind, number> {
  const order = [0, 1, 2, 3]
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rand() * (i + 1)))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  // the four circle combos are numbered by their background; pink with a burgundy letter is 4
  const combo = (bg: number) => (bg === PINK && rand() >= 0.5 ? 4 : bg)
  return { BAL: combo(order[0]), POR: combo(order[1]), HP: combo(order[2]) }
}

/**
 * Each stamp's letters on different backgrounds (owner, 12/06 round 17): for every stamp a fresh Fisher–Yates shuffle
 * of the four backgrounds, dealt to its letters in order (BALANCE's four take all of them, POROSITY three, HEALTH two),
 * pink with either of its two letters.
 */
export function dealLetterCombos(rand: () => number): Record<StampKind, Record<string, number>> {
  const deal = (letters: string[]) => {
    const order = [0, 1, 2, 3]
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(rand() * (i + 1)))
      ;[order[i], order[j]] = [order[j], order[i]]
    }
    return Object.fromEntries(letters.map((l, i) => [l, order[i] === PINK && rand() >= 0.5 ? 4 : order[i]]))
  }
  const of = (k: StampKind) => deal(STAMP_QUESTIONS[k].options.map((o) => o.letter))
  return { BAL: of('BAL'), POR: of('POR'), HP: of('HP') }
}

export interface AppState {
  screen: Screen
  visit: Visit | null
  tab: Tab
  detail: Detail | null
  /**
   * A different label scanned during a visit (label, recipe, tabs, steps): the popup asks whether to start again with
   * it. Null when no popup is up.
   */
  prompt: LabelKey | null
  /**
   * The label the visitor last answered [아니요] for. A new object on every [아니요], so CameraLayer can tell a new answer
   * from an old one and keep that label quiet while it stays at the camera (scanGate.ts, declinedScan).
   */
  declined: { key: LabelKey } | null
  /**
   * [처음으로] was tapped: the popup asks "처음으로 돌아갈까요?" before the visit ends (owner, 12/05 round 4). The idle
   * timeout ends a visit without asking, and a new-label popup wins over this one.
   */
  homeAsk: boolean
  /**
   * The 레시피 tab's care calendar (owner, 12/05 round 6): the open day's ord (logic.ts: December's days are their dates;
   * its panel shows that day's recipe) and whether the whole month shows. Kept here so [← 뒤로] from a recipe finds the same day open; a tab change resets it
   * (closed, the week), except 오늘's [자세히 보기], which opens today.
   */
  cal: { day: number | null; month: boolean }
}

export type Action =
  | { type: 'scanned'; key: LabelKey }
  | { type: 'promptYes' }
  | { type: 'promptNo' }
  | { type: 'openKeypad' }
  | { type: 'closeKeypad' }
  | { type: 'entered'; key: LabelKey }
  | { type: 'sample' }
  | { type: 'stamp'; kind: StampKind; value: string | null }
  | { type: 'labelDone' }
  | { type: 'recipeDone' }
  /** `day` opens that day on the 레시피 calendar (오늘's [자세히 보기]). */
  | { type: 'tab'; tab: Tab; day?: number }
  /** A date on the 레시피 calendar (its ord, logic.ts): opens its panel, closes it if it is the open one. */
  | { type: 'calDay'; date: number }
  /** 이번 달 보기 / 이번 주만 보기, with today (an ord): going back to THIS WEEK closes a day outside it. */
  | { type: 'calMonth'; today: number }
  | { type: 'open'; detail: Detail }
  | { type: 'back' }
  | { type: 'own'; id: string; on: boolean }
  | { type: 'askHome' }
  | { type: 'homeNo' }
  | { type: 'home' }
  | { type: 'timeout' }

const CAL_CLOSED: AppState['cal'] = { day: null, month: false }
/** The Monday of the week with `ord` in it, as screens/tabs/logic.ts's mondayOf (ord 7 is Monday 7 December 2026). */
const mondayOf = (ord: number) => ord - ((((ord - 7) % 7) + 7) % 7)

export const INITIAL: AppState = { screen: 'idle', visit: null, tab: 'today', detail: null, prompt: null, declined: null, homeAsk: false, cal: CAL_CLOSED }
/** The label the staff "sample" button opens. */
export const SAMPLE_KEY: LabelKey = 'C22-L'

const fresh = (key: LabelKey, source: Visit['source'], rand: () => number): AppState => ({
  screen: 'label',
  visit: { key, stamps: {}, source, owned: seedOwned(key, {}, PRODUCTS), ownedTouched: false, combos: dealCombos(rand), letterCombos: dealLetterCombos(rand) },
  tab: 'today',
  detail: null,
  prompt: null,
  declined: null,
  homeAsk: false,
  cal: CAL_CLOSED,
})

/**
 * Every action that does not apply on the current screen returns the same object, so double taps are safe. `rand` deals
 * a new visit's stamp colours: Math.random in the app (App.tsx), a fixed source in the tests.
 */
export function reduce(s: AppState, a: Action, rand: () => number = Math.random): AppState {
  const { screen } = s
  const inFlow = screen === 'label' || screen === 'recipe' || screen === 'tabs'
  switch (a.type) {
    case 'scanned':
      // Idle and the keypad start the scanned label at once. During a visit (label, recipe, tabs, the steps over
      // them) the visitor's own label does nothing, and a different one asks first (owner, 12/05 evening).
      if (!inFlow) return fresh(a.key, 'scan', rand)
      if (s.visit?.key === a.key || s.prompt === a.key) return s
      return { ...s, prompt: a.key, homeAsk: false } // the new label's question wins over 처음으로's
    case 'promptYes':
      return s.prompt ? fresh(s.prompt, 'scan', rand) : s
    case 'promptNo':
      return s.prompt ? { ...s, prompt: null, declined: { key: s.prompt } } : s
    case 'openKeypad':
      return screen === 'idle' ? { ...s, screen: 'keypad' } : s
    case 'closeKeypad':
      return screen === 'keypad' ? { ...s, screen: 'idle' } : s
    case 'entered':
      return screen === 'keypad' || screen === 'idle' ? fresh(a.key, 'keypad', rand) : s
    case 'sample':
      return screen === 'idle' || screen === 'keypad' ? fresh(SAMPLE_KEY, 'sample', rand) : s
    case 'stamp': {
      if (!s.visit) return s
      const v = s.visit
      // one of the stamp's own letters, or (the label only) null to clear it; the letter it already has changes nothing
      const letter = a.value !== null && STAMP_QUESTIONS[a.kind].options.some((o) => o.letter === a.value)
      if ((a.value !== null && !letter) || a.value === (v.stamps[a.kind] ?? null)) return s
      // on the label, any pick (owner, 12/06 round 17: picking again re-stamps); on the tabs, a stamp page's first pick
      // only (round 16: a stamp not chosen on the label can be chosen on its page; a chosen one is not changed there)
      const onTabs = screen === 'tabs' && s.detail?.kind === 'stamp' && s.detail.stamp === a.kind && !v.stamps[a.kind] && letter
      if (screen !== 'label' && !onTabs) return s
      const stamps: Record<string, string> = { ...v.stamps }
      if (a.value === null) delete stamps[a.kind]
      else stamps[a.kind] = a.value
      // the stamp takes the colour its letter floated in (round 17); a cleared one keeps the last
      const combos = a.value === null ? v.combos : { ...v.combos, [a.kind]: v.letterCombos[a.kind][a.value] }
      // the stamps change the picks, so an untouched example set follows them
      const owned = v.ownedTouched ? v.owned : seedOwned(v.key, stamps as Stamps, PRODUCTS)
      return { ...s, visit: { ...v, stamps: stamps as Stamps, owned, combos } }
    }
    case 'own': {
      // "가지고 있어요" on a product: checking moves it to the end (the most recent wins for its type)
      if ((screen !== 'tabs' && screen !== 'recipe') || !s.visit) return s
      const rest = s.visit.owned.filter((id) => id !== a.id)
      return { ...s, visit: { ...s.visit, owned: a.on ? [...rest, a.id] : rest, ownedTouched: true } }
    }
    case 'labelDone':
      return screen === 'label' ? { ...s, screen: 'recipe' } : s
    case 'recipeDone':
      return screen === 'recipe' ? { ...s, screen: 'tabs', tab: 'today', detail: null } : s
    case 'tab':
      if (screen !== 'tabs') return s
      if (s.tab === a.tab && s.detail === null && a.day === undefined) return s
      return { ...s, tab: a.tab, detail: null, cal: a.day === undefined ? CAL_CLOSED : { day: a.day, month: false } }
    case 'calDay':
      if (screen !== 'tabs' || s.tab !== 'recipes' || s.detail) return s
      return { ...s, cal: { ...s.cal, day: s.cal.day === a.date ? null : a.date } }
    case 'calMonth': {
      if (screen !== 'tabs' || s.tab !== 'recipes' || s.detail) return s
      const month = !s.cal.month
      // back to the week (THIS WEEK, today's): a day outside it closes (the week can't show it)
      const mon = mondayOf(a.today)
      const day = s.cal.day !== null && !month && (s.cal.day < mon || s.cal.day > mon + 6) ? null : s.cal.day
      return { ...s, cal: { day, month } }
    }
    case 'open':
      return screen === 'recipe' || screen === 'tabs' ? { ...s, detail: a.detail } : s
    case 'back':
      // a product opened from a recipe's 재료 row, and the steps opened from a recipe, go back to that recipe;
      // everything else to the tab (or, over the Recipe screen, to it)
      if ((screen !== 'recipe' && screen !== 'tabs') || !s.detail) return s
      return { ...s, detail: (s.detail.kind === 'product' || s.detail.kind === 'steps') && s.detail.from ? s.detail.from : null }
    case 'askHome':
      // [처음으로] asks first (owner, 12/05 round 4); not while the new-label popup is up
      return inFlow && !s.prompt && !s.homeAsk ? { ...s, homeAsk: true } : s
    case 'homeNo':
      return s.homeAsk ? { ...s, homeAsk: false } : s
    case 'home':
      // [네] on the popup: straight back to idle, the visit over (owner, 12/06 round 13: no 또 만나요 screen; App
      // fades the last screen out over idle)
      return inFlow ? INITIAL : s
    case 'timeout':
      return screen === 'idle' ? s : INITIAL
  }
}

/**
 * The colour scheme (ipad.css), one per tab (owner, 12/05; 오늘 and 내 컬 swapped on 12/05 evening): 오늘 d, 레시피 b,
 * 읽을거리 c, 내 컬 a. A detail keeps the scheme of the tab it was opened from, except an article: it is read on a lemon
 * page with burgundy text (base; owner, 12/05 round 3), with 읽을거리 still selected in the nav. The steps pager and
 * every screen outside the tabs are base.
 */
export type Scheme = 'base' | 'a' | 'b' | 'c' | 'd'
const TAB_SCHEME: Record<Tab, Scheme> = { today: 'd', recipes: 'b', reading: 'c', mycurl: 'a' }

export function schemeFor(s: Pick<AppState, 'screen' | 'tab' | 'detail'>): Scheme {
  if (s.screen !== 'tabs' || s.detail?.kind === 'steps' || s.detail?.kind === 'article') return 'base'
  return TAB_SCHEME[s.tab]
}
