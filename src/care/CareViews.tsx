import { useStore } from '../app/StoreContext'
import { care } from '../content/copy'
import { recipeById } from '../content/recipes'
import { RecipeListCard } from '../ui/contentCards'
import { Button, Card, Segmented, SectionHeader } from '../ui/primitives'
import { Sticker } from '../ui/stickers'
import type { StickerKind } from '../ui/motifPaths'
import {
  CARE_TYPES,
  careLabel,
  careOn,
  dayOfMonth,
  formatDay,
  monthGrid,
  monthOf,
  recommendText,
  WEEKDAYS,
  weekOf,
  type CareEntry,
  type CareType,
} from './schedule'

const STICKER: Record<CareType, StickerKind> = { wash: 'soap', refresh: 'spray', intensive: 'jar' }

/** A care type's sticker, in the illustration palette; done care gets a small star. */
export function CareSticker({ type, size, done = false }: { type: CareType; size: number; done?: boolean }) {
  return (
    <span className="relative inline-flex shrink-0" aria-hidden="true">
      <Sticker kind={STICKER[type]} size={size} illustrated />
      {done && (
        <span className="absolute -top-1.5 -right-1.5">
          <Sticker kind="star" size={Math.max(11, size * 0.5)} illustrated />
        </span>
      )}
    </span>
  )
}

function dayLabel(date: string, today: string, entries: CareEntry[]) {
  const items = entries.map((e) => (e.done ? `${careLabel[e.type]} ${care.doneSuffix}` : careLabel[e.type]))
  return care.dayCell(`${formatDay(date)}${date === today ? `, ${care.today}` : ''}`, items)
}

/** 월–일 strip for the week holding today; tapping a day opens its sheet. */
export function CareWeek({ idPrefix }: { idPrefix: string }) {
  const { state, dispatch } = useStore()
  const { today, schedule } = state
  return (
    <ul className="grid grid-cols-7 gap-1">
      {weekOf(today).map((date, i) => {
        const entries = careOn(schedule, date)
        const isToday = date === today
        const id = `${idPrefix}-${date}`
        return (
          <li key={date}>
            <button
              type="button"
              id={id}
              aria-label={dayLabel(date, today, entries)}
              onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: { kind: 'day', date, triggerId: id } })}
              className="flex min-h-[96px] w-full flex-col items-center gap-1 pt-2 pb-1 transition-[background-color] hover:bg-oat"
            >
              <span className="text-[12px] font-semibold text-cocoa">{WEEKDAYS[i]}</span>
              <span
                className={`latin grid size-8 place-items-center text-[15px] tabular-nums ${
                  isToday ? 'bg-chocolate text-cream' : ''
                }`}
              >
                {dayOfMonth(date)}
              </span>
              <span className="flex min-h-8 flex-wrap items-center justify-center gap-0.5">
                {entries.map((e) => (
                  <CareSticker key={e.type} type={e.type} size={entries.length > 2 ? 15 : 19} done={e.done} />
                ))}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** A sticker's tilt, fixed per date so the page doesn't reshuffle. */
const tilt = (date: string, i: number) => ((dayOfMonth(date) * 37 + i * 23) % 15) - 7

/**
 * 스티커 수첩: the month as a dotted notebook page. Done care is a full sticker,
 * stuck on a little crooked; planned care is a faint outline of one.
 */
export function CareMonth() {
  const { state, dispatch } = useStore()
  const { today, schedule } = state
  const dates = monthGrid(today).flat()
  const stuck = dates.reduce((n, d) => n + (d ? careOn(schedule, d).filter((e) => e.done).length : 0), 0)
  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between">
        <p className="text-h3">{care.monthTitle(monthOf(today))}</p>
        <p className="text-caption font-semibold text-cocoa">{care.stickerCount(stuck)}</p>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[12px] font-semibold text-cocoa" aria-hidden="true">
        {WEEKDAYS.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <ul className="mt-1 grid grid-cols-7 bg-[radial-gradient(circle,var(--color-stone)_1px,transparent_1.3px)] bg-[length:12px_12px] bg-[position:6px_6px]">
        {dates.map((date, i) => {
          if (!date) return <li key={`empty-${i}`} aria-hidden="true" />
          const entries = careOn(schedule, date)
          const id = `month-${date}`
          return (
            <li key={date}>
              <button
                type="button"
                id={id}
                aria-label={dayLabel(date, today, entries)}
                onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: { kind: 'day', date, triggerId: id } })}
                className="relative flex min-h-[58px] w-full flex-col items-start px-1 pt-1 transition-[background-color] hover:bg-oat/70"
              >
                <span
                  className={`latin grid min-w-5 place-items-center px-0.5 text-[11px] leading-5 tabular-nums ${
                    date === today ? 'bg-chocolate text-cream' : 'text-cocoa'
                  }`}
                >
                  {dayOfMonth(date)}
                </span>
                <span className="flex w-full flex-1 flex-wrap items-center justify-center">
                  {entries.map((e, k) => (
                    <span
                      key={e.type}
                      className={`inline-flex ${e.done ? '' : 'opacity-35 grayscale'}`}
                      style={{ transform: `rotate(${e.done ? tilt(date, k) : 0}deg)` }}
                    >
                      <CareSticker type={e.type} size={e.done ? (entries.length > 1 ? 20 : 26) : 15} />
                    </span>
                  ))}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function CareLegend() {
  return (
    <ul aria-label={care.legend} className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
      {CARE_TYPES.map((t) => (
        <li key={t} className="flex items-center gap-1.5 text-caption font-semibold">
          <CareSticker type={t} size={22} />
          {careLabel[t]}
        </li>
      ))}
      <li className="flex items-center gap-1.5 text-caption font-semibold">
        <Sticker kind="star" size={16} illustrated />
        {care.done}
      </li>
    </ul>
  )
}

/** With no routine yet: the type card's recommendation and a one-tap fill. */
export function CareEmpty({ routineTriggerId }: { routineTriggerId: string }) {
  const { state, dispatch } = useStore()
  return (
    <Card>
      <p className="text-h3">{care.emptyTitle}</p>
      <p className="mt-1 text-body">{care.emptyBody}</p>
      {state.result && <p className="mt-3 text-[14px] font-semibold">{recommendText(state.result)}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        {state.result && (
          <Button size="md" onClick={() => dispatch({ type: 'FILL_RECOMMENDED' })}>
            {care.fill}
          </Button>
        )}
        <Button
          id={routineTriggerId}
          variant="secondary"
          size="md"
          onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: { kind: 'routine', triggerId: routineTriggerId } })}
        >
          {care.setRoutine}
        </Button>
      </div>
    </Card>
  )
}

const hasRoutines = (routines: object) => Object.keys(routines).length > 0

/** Home's 오늘의 케어: today's first undone care with its recipe, or a rest-day note. */
export function TodayCare() {
  const { state, dispatch } = useStore()
  const entries = careOn(state.schedule, state.today)
  const entry = entries.find((e) => !e.done) ?? entries[0]
  if (!entry) {
    return (
      <Card>
        <p className="text-body">{care.noCareToday}</p>
      </Card>
    )
  }
  const recipe = recipeById(entry.recipeId)
  return (
    <Card className="flex items-start gap-3">
      <CareSticker type={entry.type} size={40} done={entry.done} />
      <div className="flex-1">
        <p className="text-caption font-semibold text-cocoa">
          {care.todayCare} · {careLabel[entry.type]}
          {entry.time ? ` · ${entry.time}` : ''}
        </p>
        <p className="mt-0.5 text-h3">{recipe?.title}</p>
        <Button size="md" className="mt-3" onClick={() => dispatch({ type: 'OPEN_RECIPE', id: entry.recipeId })}>
          {care.openRecipe}
        </Button>
      </div>
    </Card>
  )
}

/** 내 컬's diary: 주간/월간 toggle, the view, the legend, and the routine button. */
export function CareSection() {
  const { state, dispatch } = useStore()
  return (
    <section>
      <SectionHeader title={care.section} />
      {hasRoutines(state.schedule.routines) || state.schedule.done.length > 0 ? (
        <>
          <Segmented
            label={care.viewGroup}
            value={state.careView}
            onChange={(view) => dispatch({ type: 'SET_CARE_VIEW', view })}
            options={[
              { value: 'week', label: care.views.week },
              { value: 'month', label: care.views.month },
            ]}
          />
          <Card className="mt-4 px-2 py-3">{state.careView === 'week' ? <CareWeek idPrefix="my-week" /> : <CareMonth />}</Card>
          <CareLegend />
          <Button
            id="cta-routine"
            variant="secondary"
            full
            className="mt-5"
            onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: { kind: 'routine', triggerId: 'cta-routine' } })}
          >
            {care.setRoutine}
          </Button>
        </>
      ) : (
        <CareEmpty routineTriggerId="cta-routine" />
      )}
    </section>
  )
}

/** Home's 이번 주 케어. */
export function WeekAtHome() {
  const { state } = useStore()
  return (
    <section>
      <SectionHeader title={care.weekHeading} />
      {hasRoutines(state.schedule.routines) || state.schedule.done.length > 0 ? (
        <div className="space-y-3">
          <Card className="px-2 py-2">
            <CareWeek idPrefix="home-week" />
          </Card>
          <TodayCare />
        </div>
      ) : (
        <CareEmpty routineTriggerId="cta-home-routine" />
      )}
    </section>
  )
}

export function LinkedRecipe({ recipeId, onOpen }: { recipeId: string; onOpen: () => void }) {
  const recipe = recipeById(recipeId)
  return recipe ? <RecipeListCard recipe={recipe} recommended={false} onOpen={onOpen} /> : null
}
