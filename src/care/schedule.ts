// The care diary: weekly routines, one-time moves, and done marks. Dates are
// ISO `YYYY-MM-DD` strings in local time; weekdays run 0 = 월 … 6 = 일.
import type { CardData } from '../diagnosis/types.ts'
import { recipeById } from '../content/recipes.ts'

export type CareType = 'wash' | 'refresh' | 'intensive'
export const CARE_TYPES: CareType[] = ['wash', 'refresh', 'intensive']

export const careLabel: Record<CareType, string> = { wash: '워시데이', refresh: '리프레시', intensive: '집중 케어' }

export interface Routine {
  type: CareType
  days: number[]
  /** `HH:MM`, 24-hour. */
  time: string
  reminder: boolean
  recipeId: string
}

export interface Move {
  type: CareType
  from: string
  to: string
}

export interface Schedule {
  routines: Partial<Record<CareType, Routine>>
  moves: Move[]
  /** `${date}:${type}` keys. */
  done: string[]
}

export interface CareEntry {
  type: CareType
  recipeId: string
  time: string | null
  done: boolean
  /** Moved here for this date only. */
  moved: boolean
  /** Marked done on a day it wasn't scheduled. */
  recorded: boolean
}

export const emptySchedule = (): Schedule => ({ routines: {}, moves: [], done: [] })

const DAY_MS = 86_400_000
const toUTC = (iso: string) => Date.parse(`${iso}T00:00:00Z`)
const fromUTC = (ms: number) => new Date(ms).toISOString().slice(0, 10)

export function todayISO(now = new Date()): string {
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${m}-${d}`
}

export const addDays = (iso: string, n: number) => fromUTC(toUTC(iso) + n * DAY_MS)
export const daysBetween = (from: string, to: string) => Math.round((toUTC(to) - toUTC(from)) / DAY_MS)
export const weekdayOf = (iso: string) => (new Date(toUTC(iso)).getUTCDay() + 6) % 7

export const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일']

export function weekOf(iso: string): string[] {
  const monday = addDays(iso, -weekdayOf(iso))
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

/** Monday-first weeks for the month containing `iso`; days outside the month are null. */
export function monthGrid(iso: string): (string | null)[][] {
  const first = `${iso.slice(0, 8)}01`
  const month = iso.slice(0, 7)
  const rows: (string | null)[][] = []
  let monday = addDays(first, -weekdayOf(first))
  do {
    const start = monday
    rows.push(Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((d) => (d.slice(0, 7) === month ? d : null)))
    monday = addDays(monday, 7)
  } while (monday.slice(0, 7) === month)
  return rows
}

export const dayOfMonth = (iso: string) => Number(iso.slice(8, 10))
export const monthOf = (iso: string) => Number(iso.slice(5, 7))
export const formatDay = (iso: string) => `${monthOf(iso)}월 ${dayOfMonth(iso)}일 ${WEEKDAYS[weekdayOf(iso)]}요일`

const DEFAULT_RECIPE: Record<CareType, string> = { wash: 'washday', refresh: 'refresh', intensive: 'deep' }

/** Everything on a date: routines due that weekday (minus moves away), moves in, and recorded care. */
export function careOn(s: Schedule, date: string): CareEntry[] {
  const weekday = weekdayOf(date)
  const isDone = (type: CareType) => s.done.includes(`${date}:${type}`)
  const entries: CareEntry[] = []
  const add = (type: CareType, extra: Partial<CareEntry>) => {
    if (entries.some((e) => e.type === type)) return
    const r = s.routines[type]
    entries.push({
      type,
      recipeId: r?.recipeId ?? DEFAULT_RECIPE[type],
      time: r?.time ?? null,
      done: isDone(type),
      moved: false,
      recorded: false,
      ...extra,
    })
  }
  for (const type of CARE_TYPES) {
    const r = s.routines[type]
    const movedAway = s.moves.some((m) => m.type === type && m.from === date)
    if (r && r.days.includes(weekday) && !movedAway) add(type, {})
  }
  for (const m of s.moves) if (m.to === date) add(m.type, { moved: true })
  for (const type of CARE_TYPES) if (isDone(type)) add(type, { recorded: true })
  return entries
}

/** Moves one occurrence; moving it back to its own date clears the move. */
export function moveOnce(s: Schedule, type: CareType, from: string, to: string): Schedule {
  const moves = s.moves.filter((m) => !(m.type === type && m.from === from))
  return { ...s, moves: from === to ? moves : [...moves, { type, from, to }] }
}

export function toggleDone(s: Schedule, date: string, type: CareType): Schedule {
  const key = `${date}:${type}`
  return { ...s, done: s.done.includes(key) ? s.done.filter((k) => k !== key) : [...s.done, key] }
}

export function recordCare(s: Schedule, date: string, type: CareType): Schedule {
  const key = `${date}:${type}`
  return s.done.includes(key) ? s : { ...s, done: [...s.done, key] }
}

const DAYS_FOR: Record<CareType, Record<number, number[]>> = {
  wash: { 2: [2, 5], 3: [0, 2, 5] },
  refresh: { 1: [3], 2: [3, 6] },
  intensive: { 1: [5], 2: [1, 5] },
}

/** Weekly counts from the type card: waves wash more often; high damage adds an intensive day. */
export function recommendedPlan(c: CardData) {
  const wash = c.curl === 'W' ? 3 : 2
  const counts = { wash, refresh: wash === 3 ? 1 : 2, intensive: c.damage === 'high' ? 2 : 1 }
  return { counts, days: { wash: DAYS_FOR.wash[wash], refresh: DAYS_FOR.refresh[counts.refresh], intensive: DAYS_FOR.intensive[counts.intensive] } }
}

export function recommendText(c: CardData): string {
  const { counts } = recommendedPlan(c)
  return `${c.code}에게 추천: ${CARE_TYPES.map((t) => `${careLabel[t]} 주 ${counts[t]}회`).join(' · ')}`
}

const DEFAULT_TIME: Record<CareType, string> = { wash: '21:00', refresh: '08:00', intensive: '21:00' }

/** The recipe a care type opens by default for this result. */
export function defaultRecipe(type: CareType, c: CardData | null): string {
  if (type === 'intensive' && c?.tags.includes('growing')) return 'transition'
  return DEFAULT_RECIPE[type]
}

export function defaultRoutine(type: CareType, c: CardData | null): Routine {
  const days = c ? recommendedPlan(c).days[type] : DAYS_FOR[type][type === 'wash' ? 2 : 1]
  return { type, days, time: DEFAULT_TIME[type], reminder: true, recipeId: defaultRecipe(type, c) }
}

export function fillRecommended(s: Schedule, c: CardData): Schedule {
  return { ...s, routines: Object.fromEntries(CARE_TYPES.map((t) => [t, defaultRoutine(t, c)])) }
}

/** The first undone care from today on, within two weeks: home's 오늘 hero. */
export function nextCare(s: Schedule, today: string): { date: string; entry: CareEntry } | null {
  for (let i = 0; i < 14; i++) {
    const date = addDays(today, i)
    const entry = careOn(s, date).find((e) => !e.done)
    if (entry) return { date, entry }
  }
  return null
}

/** Today's first undone care with its reminder on, as notification text. */
export function reminderFor(s: Schedule, today: string): { type: CareType; recipeId: string; text: string } | null {
  const entry = careOn(s, today).find((e) => !e.done && !e.recorded && s.routines[e.type]?.reminder)
  if (!entry) return null
  const title = recipeById(entry.recipeId)?.title ?? ''
  return { type: entry.type, recipeId: entry.recipeId, text: `오늘은 ${careLabel[entry.type]}예요. ${title} 레시피 열어볼까요?` }
}

/** Which care type a recipe belongs to, for 일정에 추가 and 완료로 기록. */
export function careTypeOf(category: string): CareType {
  return category === 'refresh' ? 'refresh' : category === 'intensive' ? 'intensive' : 'wash'
}

export const RECHECK_DAYS = 42

export const daysUntilRecheck = (diagnosedAt: string, today: string) =>
  Math.max(0, RECHECK_DAYS - daysBetween(diagnosedAt, today))

export const recheckProgress = (diagnosedAt: string, today: string) =>
  Math.min(1, Math.max(0, daysBetween(diagnosedAt, today) / RECHECK_DAYS))

export const MILESTONES = [
  { month: 0, label: '시술 직후' },
  { month: 3, label: '뿌리 컬이 보여요' },
  { month: 6, label: '경계선 정리' },
  { month: 9, label: '스몰 찹' },
  { month: 12, label: '내 컬 발견' },
]

/** Where a growing-out result sits on the 12-month way to 내 컬 발견; null when not growing out. */
export function milestoneProgress(c: CardData): number | null {
  if (!c.tags.includes('growing')) return null
  const when = c.treatment?.when
  return when === 'lt1' ? 0.04 : when === '1to6' ? 0.3 : 0.6
}
