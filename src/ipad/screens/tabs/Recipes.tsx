import { describe } from '../../../booth/result.ts'
import { RECIPES } from '../../../content/recipes.ts'
import { Chevron, Pattern } from '../../art/Art.tsx'
import { Styrene } from '../../art/Styrene.tsx'
import { buildRecipe, otherRecipes } from '../../content/recipe.ts'
import { PRODUCTS } from '../../content/products.ts'
import { MOODS } from '../../content/today.ts'
import type { Action, AppState, Detail, Visit } from '../../state.ts'
import { COMBOS } from '../../ui/CircleButton.tsx'
import { Squircle } from '../../ui/Squircle.tsx'
import { TextLink } from '../../ui/TextLink.tsx'
import { CARE_BG, CareCalendar, Reveal } from './CareCalendar.tsx'
import { CARE, careDays, dayOpens, RANGE_FROM, RANGE_TO, sampleToday, type RangeDay } from './logic.ts'
import { H } from './parts.tsx'

/** The 오늘 mood circle (FRIZZY, DRY, FLAT, DULL) that opens this library recipe, if any. */
export const moodOf = (recipeId: string) => MOODS.find((m) => m.recipeId === recipeId)

/**
 * A MORE RECIPES row's colours (owner, 12/05 round 7): a recipe one of the 오늘 mood circles opens takes that circle's
 * pair, so the two read as the same thing (refresh: FLAT's pink with lemon, deep: DULL's burgundy with lavender);
 * the others are periwinkle with burgundy (round 8: 자라는 중 구간 케어 in burgundy looked like 딥 컨디셔닝).
 */
function rowColours(recipeId: string) {
  const i = MOODS.findIndex((m) => m.recipeId === recipeId)
  return i < 0 ? 'bg-periwinkle text-burgundy' : COMBOS[i % COMBOS.length]
}

/** A row's minutes: the number in Styrene, 분 after it. */
function Minutes({ n }: { n: number }) {
  return (
    <span className="flex items-baseline gap-1">
      <span className="text-display leading-none">
        <Styrene text={String(n)} />
      </span>
      <span className="text-body">분</span>
    </span>
  )
}

/**
 * The open day, under the calendar: its date and care, then its recipe as one row that opens it (the wash day the
 * visitor's own recipe, as the old MY RECIPE card; refresh and deep their library recipes), or a line on a rest day.
 */
function DayPanel({ d, visit, open }: { d: RangeDay; visit: Visit; open(x: Detail): void }) {
  const opens = dayOpens(d.care)
  let row = null
  if (d.care && opens) {
    let title, minutes
    if (opens.kind === 'steps') {
      const mine = buildRecipe(visit.key, visit.stamps, PRODUCTS, visit.owned)
      minutes = mine.steps.reduce((n, s) => n + (s.minutes ?? 0), 0)
      title = (
        <>
          내 레시피 <Styrene text={describe(visit.key).code} data-testid="day-recipe-code" />
        </>
      )
    } else {
      const r = RECIPES.find((x) => x.id === (opens.kind === 'recipe' ? opens.id : ''))
      title = r?.title
      minutes = r?.minutes ?? 0
    }
    row = (
      <Squircle
        as="button"
        className="pad-row mt-[18px] flex min-h-[88px] w-full items-center gap-6 bg-obj text-left text-on-obj active:opacity-80 [--lead-bottom:7.5px] [--lead-top:7px]"
        onClick={() => open(opens)}
        data-testid="day-recipe"
        data-opens={opens.kind === 'steps' ? 'steps:mine' : `recipe:${opens.kind === 'recipe' ? opens.id : ''}`}
      >
        <span className={`block h-[28px] w-[28px] shrink-0 rounded-full ${CARE_BG[CARE[d.care].color]}`} />
        <span className="min-w-0 flex-1 text-heading font-semibold">{title}</span>
        {minutes > 0 && <Minutes n={minutes} />}
        <span className="text-heading">
          <Chevron />
        </span>
      </Squircle>
    )
  }
  return (
    <div className="pb-[10px] pt-[30px]" data-testid="day-panel" data-date={d.ord}>
      <p className="text-sub font-medium leading-none">
        {d.today && '오늘, '}
        {d.month}월 {d.date}일 {d.ko}요일{d.care && ` · ${CARE[d.care].label}`}
      </p>
      {row ?? (
        <p className="mt-[18px] text-body" data-testid="day-rest">
          쉬는 날이에요
        </p>
      )}
    </div>
  )
}

/**
 * Scheme b: a lavender page; the cards are burgundy objects with lemon text. On top, the 오늘 week (owner, 12/05 round
 * 6), the same component: a date opens its panel under it, with the day's recipe; 이번 달 보기 unfolds four weeks that
 * scroll a week at a time through November to January (round 9).
 * The open day and the month live in the state (AppState.cal), so [← 뒤로] from a recipe finds them as they were.
 */
export function Recipes({ visit, cal, dispatch, open }: { visit: Visit; cal: AppState['cal']; dispatch(a: Action): void; open(d: Detail): void }) {
  const today = sampleToday(new Date())
  const day = cal.day === null ? null : (careDays(RANGE_FROM, RANGE_TO, today).find((d) => d.ord === cal.day) ?? null)
  return (
    <>
      <CareCalendar
        prefix="cal"
        today={today}
        month={cal.month}
        scroller
        selected={cal.day}
        tappable="all"
        onDay={(d) => dispatch({ type: 'calDay', date: d.ord })}
        onCare={(c) => open(CARE[c].opens)}
        right={
          <div className="-mb-[25px]">
            <TextLink onPress={() => dispatch({ type: 'calMonth', today })} className="text-sub" data-testid="month-toggle">
              {cal.month ? '이번 주만 보기' : '이번 달 보기'}
            </TextLink>
          </div>
        }
        panel={<Reveal open={day !== null} data-testid="day-reveal">{day && <DayPanel d={day} visit={visit} open={open} />}</Reveal>}
      />

      <section className="mt-section" data-testid="more-recipes">
        <H en="more-recipes" ko="다른 레시피" />
        <div className="flex flex-col gap-4">
          {otherRecipes(visit.key).map((r, i) => (
            <Squircle
              key={r.id}
              as="button"
              className={`flex min-h-[148px] w-full items-center gap-pad-row overflow-hidden pr-pad-row text-left active:opacity-80 ${rowColours(r.id)}`}
              onClick={() => open({ kind: 'recipe', id: r.id })}
              data-testid={`recipe-${r.id}`}
              data-mood={moodOf(r.id)?.id}
            >
              <Pattern index={i + 2} className="h-[148px] w-[148px] shrink-0" />
              <span className="min-w-0 flex-1 text-heading font-semibold">{r.title}</span>
              <Minutes n={r.minutes} />
            </Squircle>
          ))}
        </div>
      </section>
    </>
  )
}
