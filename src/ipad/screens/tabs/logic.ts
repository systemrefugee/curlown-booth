// Pure helpers for the tabs (no React), so node tests can import them.
import { parseKey, type LabelKey } from '../../../booth/result.ts'
import type { ProductType } from '../../../content/products.ts'
import type { Recipe } from '../../../content/recipes.ts'
import { ownedPick, rankPicks, shelf, type Category, type Pick, type ProductData } from '../../content/products.ts'
import { STAMP_QUESTIONS } from '../../content/stamps.ts'
import type { Detail, StampKind, Stamps } from '../../state.ts'

export interface StampCircle {
  kind: StampKind
  title: string
  letter: string | null
  /** The sticker's Korean name, or the English one where it has no Korean (HEALTH). */
  name: string | null
}

const KINDS: StampKind[] = ['BAL', 'POR', 'HP']

export function stampCircles(s: Stamps): StampCircle[] {
  return KINDS.map((kind) => {
    const q = STAMP_QUESTIONS[kind]
    const letter = s[kind] ?? null
    const o = letter ? q.options.find((x) => x.letter === letter) : undefined
    return { kind, title: q.title, letter: o ? letter : null, name: o ? o.ko || o.en : null }
  })
}

/**
 * 이번 주 헤어 스케줄 (owner, 12/05 evening): three kinds of care, each a small filled circle in its own colour, as in the
 * designer's file. Today is always the wash day; the others follow it by a fixed number of days. Tapping a day or its
 * legend item opens that care: the wash day the visitor's own steps (like [레시피 시작]), the others a library recipe.
 */
export type Care = 'wash' | 'refresh' | 'deep'
export const CARE: Record<Care, { label: string; after: number; color: 'pink' | 'periwinkle' | 'lavender'; opens: Detail }> = {
  wash: { label: '워시데이', after: 0, color: 'pink', opens: { kind: 'steps', recipeId: 'mine' } },
  refresh: { label: '리프레시', after: 3, color: 'periwinkle', opens: { kind: 'recipe', id: 'refresh' } },
  deep: { label: '딥 컨디셔닝', after: 5, color: 'lavender', opens: { kind: 'recipe', id: 'deep' } },
}
export const CARES: Care[] = ['wash', 'refresh', 'deep']

/** The sample week is the show's: Monday 7 to Sunday 13 December 2026. */
export const WEEK_YEAR = 2026
export const WEEK_MONTH = 12
export const WEEK_FIRST = 7
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
const DAYS_KO = ['월', '화', '수', '목', '금', '토', '일'] as const


/**
 * The care calendar's sample history: 1–6 December, before the show week, in the same rhythm (wash, refresh, deep), so
 * the month is already well under way (owner, 12/05 round 3: "데모니까 이미 어느정도 차 있는 상태로").
 */
export const BOOK_HISTORY: Readonly<Record<number, Care>> = { 1: 'wash', 2: 'refresh', 4: 'wash', 5: 'refresh', 6: 'deep' }

/** A care day before today is done, today's is today's, a later one is planned. */
export type CareState = 'done' | 'today' | 'planned'

export interface MonthDay {
  date: number
  day: (typeof DAYS)[number]
  /** 월 … 일 */
  ko: (typeof DAYS_KO)[number]
  /** 0 Monday … 6 Sunday */
  col: number
  /** the row of a Monday-first month grid */
  row: number
  care: Care | null
  /** null on a day with no care */
  state: CareState | null
  today: boolean
}

/**
 * December 2026's care, the one source for every calendar (owner, 12/05 round 6: the 오늘 week, the 레시피 week and
 * month and 내 컬's 케어 수첩 must agree). Today is always the wash day; refresh follows it by 3 days and deep by 5, as a
 * weekly routine from the show week's Monday (the 7th) on, so each care falls on the same weekday every week and on
 * exactly one day of every Monday-to-Sunday week (a care that would fall after Sunday wraps to that weekday earlier in
 * the week). Today follows the device's date (sampleToday, round 9), and the rhythm follows today: it is always the
 * wash day, so the 오늘 hero always says WASH DAY.
 * With today the 8th (the 오늘 file): 8 wash, 11 refresh, 13 deep, and 15, 18, 20, … The days before the 7th are
 * BOOK_HISTORY.
 */
export function careMonth(today: number): MonthDay[] {
  const days = new Date(WEEK_YEAR, WEEK_MONTH, 0).getDate()
  const lead = (new Date(WEEK_YEAR, WEEK_MONTH - 1, 1).getDay() + 6) % 7
  // the weekday offset (from the 7th) each care falls on
  const slot = (c: Care) => (today - WEEK_FIRST + CARE[c].after) % 7
  const out: MonthDay[] = []
  for (let date = 1; date <= days; date++) {
    const care = date < WEEK_FIRST ? (BOOK_HISTORY[date] ?? null) : (CARES.find((c) => slot(c) === (date - WEEK_FIRST) % 7) ?? null)
    const col = (lead + date - 1) % 7
    const state: CareState | null = care ? (date < today ? 'done' : date === today ? 'today' : 'planned') : null
    out.push({ date, day: DAYS[col], ko: DAYS_KO[col], col, row: Math.floor((lead + date - 1) / 7), care, state, today: date === today })
  }
  return out
}

export type WeekDay = MonthDay

/**
 * The 레시피 calendar's range (owner, 12/06 round 9): the show's month with a month either side, so a visitor can look
 * back at November and on to January.
 */
export interface Ymd {
  year: number
  month: number
  date: number
}
export const RANGE_FROM: Ymd = { year: 2026, month: 11, date: 1 }
export const RANGE_TO: Ymd = { year: 2027, month: 1, date: 31 }

/** A day of the range: a MonthDay with its month and year, and its number counted so December's days are their dates. */
export interface RangeDay extends MonthDay {
  year: number
  month: number
  /** days since 30 November 2026: December's are their dates (1–31), November's 0 and below, January's 32 and up */
  ord: number
}

const DAY_MS = 86_400_000
/** A day's number counted from 30 November 2026, so December's days keep their dates (AppState.cal.day is one). */
export const ordOf = (d: Ymd) => Math.round((Date.UTC(d.year, d.month - 1, d.date) - Date.UTC(WEEK_YEAR, WEEK_MONTH - 1, 0)) / DAY_MS)
const mod7 = (n: number) => ((n % 7) + 7) % 7

/** The last day today can be: the end of the 레시피 calendar. */
export const TODAY_LAST = ordOf(RANGE_TO)
/** Today when the device's date is outside the show: the 8th, the 오늘 file's. */
export const TODAY_FALLBACK = 8

/**
 * Today, as an ord (December's days are their dates): the device's date from the show week's Monday (7 December 2026)
 * to the end of the 레시피 calendar (31 January 2027), so the app follows the exhibition day by day however long it runs
 * (owner, 12/06 round 9); otherwise the 8th.
 */
export function sampleToday(now: Date): number {
  const o = ordOf({ year: now.getFullYear(), month: now.getMonth() + 1, date: now.getDate() })
  return o >= WEEK_FIRST && o <= TODAY_LAST ? o : TODAY_FALLBACK
}

/** The Monday of the week with `ord` in it (the 7th is a Monday). */
export const mondayOf = (ord: number) => ord - mod7(ord - WEEK_FIRST)

/**
 * The care from `from` to `to` (owner, 12/06 round 9), Monday-first rows counted from the week of `from`. December is
 * careMonth's, day for day (the 케어 수첩 still draws careMonth); the days outside it keep the show week's weekly
 * rhythm (each care on the same weekday every week). A care day before today is done, today's is today's, a later one
 * planned: November all done, January all planned.
 */
export function careDays(from: Ymd, to: Ymd, today: number): RangeDay[] {
  const december = careMonth(today)
  const slot = (c: Care) => (today - WEEK_FIRST + CARE[c].after) % 7
  const a = ordOf(from)
  const b = ordOf(to)
  const weekday = (o: number) => mod7(new Date(Date.UTC(WEEK_YEAR, WEEK_MONTH - 1, o)).getUTCDay() - 1)
  const rowStart = a - weekday(a)
  const out: RangeDay[] = []
  for (let o = a; o <= b; o++) {
    const at = new Date(Date.UTC(WEEK_YEAR, WEEK_MONTH - 1, o))
    const col = weekday(o)
    const dec = o >= 1 && o <= december.length ? december[o - 1] : null
    const care = dec ? dec.care : (CARES.find((c) => slot(c) === mod7(o - WEEK_FIRST)) ?? null)
    const state: CareState | null = dec ? dec.state : care ? (o < today ? 'done' : o === today ? 'today' : 'planned') : null
    out.push({
      year: at.getUTCFullYear(),
      month: at.getUTCMonth() + 1,
      date: at.getUTCDate(),
      ord: o,
      day: DAYS[col],
      ko: DAYS_KO[col],
      col,
      row: Math.floor((o - rowStart) / 7),
      care,
      state,
      today: o === today,
    })
  }
  return out
}

/** Today's day of the 레시피 calendar's range (its date, weekday and care). */
export function dayOf(today: number): RangeDay {
  return careDays(RANGE_FROM, RANGE_TO, today).find((d) => d.ord === today)!
}

/** THIS WEEK: the Monday-to-Sunday week with today in it (round 9: it follows the device's date). */
export function careWeek(today: number): RangeDay[] {
  const all = careDays(RANGE_FROM, RANGE_TO, today)
  const row = all.find((d) => d.ord === today)!.row
  return all.filter((d) => d.row === row)
}

/**
 * 케어 수첩's stickers (owner, 12/05 round 6): circles only, a plain circle in the care's colour or a circle of a pattern
 * whose main colour is the care's, so the book reads as the same calendar as the weeks (wash pink, refresh periwinkle,
 * deep lavender). null is the plain circle; a number is a Pattern tile (3 periwinkle loops, 4 periwinkle stripes,
 * 7 lavender ovals). There is no pink pattern, so a wash sticker is always plain.
 */
export const STICKER_LOOKS: Readonly<Record<Care, readonly (number | null)[]>> = {
  wash: [null],
  refresh: [null, 3, 4],
  deep: [7, null],
}
/** The tilt of each sticker on the page, in degrees, in turn: no two neighbours lean the same way. */
const TILTS = [-6, 4, -3, 7, -5, 3, -8, 5] as const

export type BookMark = { kind: 'sticker'; care: Care; pattern: number | null; tilt: number } | { kind: 'today' | 'planned'; care: Care }
export interface BookDay {
  date: number
  today: boolean
  /** 0 Monday … 6 Sunday, as in the 오늘 week */
  col: number
  row: number
  mark: BookMark | null
}

/**
 * 케어 수첩: the month with today in it (December, or January if the show runs that long; round 9) as a notebook month,
 * drawn from careDays (so December is careMonth's): a sticker on every done care day, today's care in its colour, an
 * empty dotted circle on every planned one. `stickers` is the number of done days.
 */
export function careBook(today: number): { year: number; month: number; days: BookDay[]; rows: number; stickers: number } {
  const all = careDays(RANGE_FROM, RANGE_TO, today)
  const { year, month } = all.find((d) => d.ord === today)!
  const inMonth = all.filter((d) => d.year === year && d.month === month)
  const lead = inMonth[0].col
  const seen: Record<Care, number> = { wash: 0, refresh: 0, deep: 0 }
  let stickers = 0
  const days = inMonth.map((d): BookDay => {
    let mark: BookMark | null = null
    if (d.care && d.state === 'done') {
      const looks = STICKER_LOOKS[d.care]
      mark = { kind: 'sticker', care: d.care, pattern: looks[seen[d.care]++ % looks.length], tilt: TILTS[stickers++ % TILTS.length] }
    } else if (d.care && d.state) mark = { kind: d.state === 'today' ? 'today' : 'planned', care: d.care }
    return { date: d.date, today: d.today, col: d.col, row: Math.floor((lead + d.date - 1) / 7), mark }
  })
  return { year, month, days, rows: days[days.length - 1].row + 1, stickers }
}

/**
 * What a day of the 레시피 calendar opens (owner, 12/05 round 6): the wash day the visitor's own recipe (what the old
 * MY RECIPE card opened), refresh and deep their library recipes, a day with no care nothing.
 */
export function dayOpens(care: Care | null): Detail | null {
  return care ? CARE[care].opens : null
}

/** The key products.json files its types under (Q12, N12 included). describe().code is for display only: it prints ? for Q and N. */
export function typeCode(key: LabelKey): string {
  const { curl, thickness, density } = parseKey(key)
  return `${curl}${thickness}${density}`
}

/**
 * The pick the visitor tapped, with the same reason the shelf showed (it depends on the type and stamps). It looks
 * through the whole ranking of each of the type's categories, not only the shelf's top 3, so a 재료 row's product (which
 * can sit lower, ingredientRows) opens too. Null when the data is missing or the id is not filed under this type.
 */
/**
 * 내 재료함: the shelf's top picks of each category, then the products the visitor has checked (가지고 있어요) that
 * are not among them, so a product checked from a recipe's 재료 row is on the shelf too.
 */
export function myShelf(d: ProductData, key: LabelKey, stamps: Stamps, owned: readonly string[]): { cat: Category; label: string; picks: Pick[] }[] {
  const code = typeCode(key)
  return shelf(d, code, stamps).map((g) => {
    const all = rankPicks(d, code, g.cat, stamps, Infinity)
    const extra = owned.flatMap((id) => (g.picks.some((p) => p.id === id) ? [] : all.filter((p) => p.id === id)))
    return { ...g, picks: [...g.picks, ...extra] }
  })
}

export function findPick(d: ProductData | null, key: LabelKey, stamps: Stamps, id: string): Pick | null {
  if (!d) return null
  const code = typeCode(key)
  for (const g of shelf(d, code, stamps)) {
    const hit = rankPicks(d, code, g.cat, stamps, Infinity).find((p) => p.id === id)
    if (hit) return hit
  }
  return null
}

/**
 * Where a library recipe's ingredient type is on the visitor's shelf: its category, and for the two stylers the
 * textures that fit the name (a 젤 row should not recommend a cream).
 */
export const TYPE_SHELF: Record<ProductType, { cat: Category; textures?: readonly string[] }> = {
  cleanser: { cat: 'wash' },
  conditioner: { cat: 'condition' },
  deep: { cat: 'condition' },
  leaveIn: { cat: 'leavein' },
  cream: { cat: 'style', textures: ['cream', 'lotion'] },
  gel: { cat: 'style', textures: ['gel', 'jelly'] },
  oil: { cat: 'oil' },
}

export interface IngredientRow {
  type: ProductType
  amount: string
  /** The product shown in the row, or null (the row is just the type and amount). */
  pick: Pick | null
  /** The visitor's own product ("가지고 있어요", shown as 내 제품), not the recommendation. */
  owned: boolean
}

/**
 * A library recipe's 재료 rows for this visitor (owner, 12/05 round 3): each ingredient type with the visitor's own
 * product of that type if they have checked one (the most recent wins), else the recommendation for their type and
 * stamps. The ranking is the shelf's and the Recipe screen's (rankPicks), so a type with no texture rule recommends the
 * same product as the 내 레시피 step of that category. A recommendation is not repeated in one recipe.
 */
export function ingredientRows(r: Recipe, visit: { key: LabelKey; stamps: Stamps; owned: readonly string[] }, d: ProductData | null): IngredientRow[] {
  const code = typeCode(visit.key)
  const used = new Set<string>()
  return r.ingredients.map(({ type, amount }) => {
    if (!d) return { type, amount, pick: null, owned: false }
    const { cat, textures } = TYPE_SHELF[type]
    const own = ownedPick(d, code, visit.stamps, visit.owned, cat, textures)
    if (own) return { type, amount, pick: own, owned: true }
    const pick = rankPicks(d, code, cat, visit.stamps, Infinity).find((p) => !used.has(p.id) && (!textures || textures.includes(p.texture))) ?? null
    if (pick) used.add(pick.id)
    return { type, amount, pick, owned: false }
  })
}
