import { useState } from 'react'
import { useStore } from '../app/StoreContext'
import { care, recipeUi } from '../content/copy'
import { RECIPES } from '../content/recipes'
import { BottomSheet } from '../ui/BottomSheet'
import { CheckIcon } from '../ui/icons'
import { Button, Card, fill, Switch, TextButton } from '../ui/primitives'
import { CareSticker, LinkedRecipe } from './CareViews'
import {
  addDays,
  CARE_TYPES,
  careLabel,
  careOn,
  careTypeOf,
  dayOfMonth,
  defaultRoutine,
  formatDay,
  recommendText,
  WEEKDAYS,
  weekdayOf,
  type CareType,
  type Routine,
} from './schedule'

const FOCUS_RING = 'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-chocolate'

// v2: care types differ by sticker and name, not by color. A chosen option is chocolate.
const SELECTED = 'bg-chocolate text-cream'

function Check({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`grid size-6 shrink-0 place-items-center border-[1.5px] border-chocolate ${
        checked ? 'bg-chocolate text-cream' : 'bg-cream'
      }`}
    >
      {checked && <CheckIcon />}
    </span>
  )
}

/** One day: each care with its recipe, a 완료 checkbox, and a one-time move. */
export function DaySheet({ date }: { date: string }) {
  const { state, dispatch } = useStore()
  const [moving, setMoving] = useState<CareType | null>(null)
  const entries = careOn(state.schedule, date)
  const close = () => dispatch({ type: 'CLOSE_SHEET' })
  const title = `${formatDay(date)}${date === state.today ? ` · ${care.today}` : ''}`
  const moveTargets = [-3, -2, -1, 1, 2, 3].map((n) => addDays(date, n))

  return (
    <BottomSheet title={title} onClose={close}>
      {entries.length === 0 ? (
        <div className="py-4">
          <p className="text-body">{care.rest}</p>
          <Button
            variant="secondary"
            size="md"
            className="mt-4"
            onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: { kind: 'routine', triggerId: null } })}
          >
            {care.setRoutine}
          </Button>
        </div>
      ) : (
        <ul className="space-y-4">
          {entries.map((e) => (
            <li key={e.type} className="bg-oat p-4">
              <div className="flex items-center gap-3">
                <CareSticker type={e.type} size={36} done={e.done} />
                <div className="flex-1">
                  <h3 className="text-h3">{careLabel[e.type]}</h3>
                  <p className="text-caption">
                    {[e.time, e.moved ? care.moved : null, e.recorded ? care.recorded : null].filter(Boolean).join(' · ')}
                  </p>
                </div>
              </div>
              <div className="mt-3">
                <LinkedRecipe
                  recipeId={e.recipeId}
                  onOpen={() => {
                    close()
                    dispatch({ type: 'OPEN_RECIPE', id: e.recipeId })
                  }}
                />
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <label className={`flex min-h-11 cursor-pointer items-center gap-2 pr-3 ${FOCUS_RING}`}>
                  <input
                    type="checkbox"
                    checked={e.done}
                    onChange={() => dispatch({ type: 'TOGGLE_CARE_DONE', date, careType: e.type })}
                    className="sr-only"
                  />
                  <Check checked={e.done} />
                  <span className="text-[15px] font-semibold">{care.done}</span>
                </label>
                {!e.recorded && (
                  <TextButton aria-expanded={moving === e.type} onClick={() => setMoving(moving === e.type ? null : e.type)}>
                    {care.moveOnce}
                  </TextButton>
                )}
              </div>
              {moving === e.type && (
                <fieldset className="mt-2">
                  <legend className="text-caption font-semibold">{care.moveTo}</legend>
                  <div className="mt-2 grid grid-cols-6 gap-1">
                    {moveTargets.map((to) => (
                      <button
                        key={to}
                        type="button"
                        aria-label={formatDay(to)}
                        onClick={() => {
                          dispatch({ type: 'MOVE_ONCE', careType: e.type, from: date, to })
                          close()
                        }}
                        className={`flex min-h-12 flex-col items-center justify-center text-[12px] leading-tight font-semibold text-chocolate ${fill.oat}`}
                      >
                        <span>{WEEKDAYS[weekdayOf(to)]}</span>
                        <span className="tabular-nums">{dayOfMonth(to)}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
            </li>
          ))}
        </ul>
      )}
    </BottomSheet>
  )
}

/** Set one care type's routine: days, reminder, and recipe; or fill everything from the recommendation. */
export function RoutineSheet({ initialType, recipeId }: { initialType?: CareType; recipeId?: string }) {
  const { state, dispatch } = useStore()
  const base = (t: CareType): Routine => state.schedule.routines[t] ?? defaultRoutine(t, state.result)
  const firstType = initialType ?? 'wash'
  const [draft, setDraft] = useState<Routine>(() => (recipeId ? { ...base(firstType), recipeId } : base(firstType)))
  const [attempted, setAttempted] = useState(false)
  const close = () => dispatch({ type: 'CLOSE_SHEET' })
  const existing = state.schedule.routines[draft.type]
  const recipes = RECIPES.filter((r) => careTypeOf(r.category) === draft.type)

  const pickType = (t: CareType) => setDraft(recipeId && careTypeOf(RECIPES.find((r) => r.id === recipeId)!.category) === t ? { ...base(t), recipeId } : base(t))
  const toggleDay = (d: number) =>
    setDraft({ ...draft, days: draft.days.includes(d) ? draft.days.filter((x) => x !== d) : [...draft.days, d].sort() })
  const save = () => {
    if (draft.days.length === 0) {
      setAttempted(true)
      return
    }
    dispatch({ type: 'SET_ROUTINE', routine: draft })
    close()
  }

  return (
    <BottomSheet
      title={care.routine.title}
      onClose={close}
      footer={
        <div className="flex flex-col gap-1">
          <p aria-live="polite" className="min-h-5 text-caption font-semibold text-tomato">
            {attempted && draft.days.length === 0 ? care.routine.needsDay : ''}
          </p>
          <Button full onClick={save}>
            {care.routine.save}
          </Button>
          {existing && (
            <TextButton
              className="self-center"
              onClick={() => {
                dispatch({ type: 'REMOVE_ROUTINE', careType: draft.type })
                close()
              }}
            >
              {care.routine.remove}
            </TextButton>
          )}
        </div>
      }
    >
      {state.result && (
        <Card tone="chocolate" edge="spiral" className="p-4">
          <p className="text-[15px] font-semibold">{recommendText(state.result)}</p>
          <Button
            variant="onDark"
            size="md"
            className="mt-3"
            onClick={() => {
              dispatch({ type: 'FILL_RECOMMENDED' })
              close()
            }}
          >
            {care.fill}
          </Button>
        </Card>
      )}

      <fieldset className="mt-6">
        <legend className="text-h3">{care.routine.type}</legend>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {CARE_TYPES.map((t) => {
            const checked = draft.type === t
            return (
              <label
                key={t}
                className={`flex min-h-[92px] cursor-pointer flex-col items-center justify-center gap-1.5 ${FOCUS_RING} ${
                  checked ? SELECTED : fill.oat
                }`}
              >
                <input type="radio" name="careType" checked={checked} onChange={() => pickType(t)} className="sr-only" />
                <CareSticker type={t} size={30} />
                <span className="text-[14px] font-semibold">{careLabel[t]}</span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-h3">{care.routine.days}</legend>
        <div className="mt-3 grid grid-cols-7 gap-1">
          {WEEKDAYS.map((d, i) => {
            const on = draft.days.includes(i)
            return (
              <button
                key={d}
                type="button"
                aria-pressed={on}
                onClick={() => toggleDay(i)}
                className={`min-h-11 text-[15px] font-semibold transition-[background-color] ${
                  on ? SELECTED : `text-chocolate ${fill.oat}`
                }`}
              >
                {d}
              </button>
            )
          })}
        </div>
      </fieldset>

      <div className="mt-6">
        <Switch
          label={care.routine.reminder}
          checked={draft.reminder}
          onChange={() => setDraft({ ...draft, reminder: !draft.reminder })}
        />
        {draft.reminder && (
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-3 text-[15px] font-semibold">
              {care.routine.time}
              <input
                type="time"
                value={draft.time}
                onChange={(e) => setDraft({ ...draft, time: e.target.value })}
                className="latin min-h-11 border-[1.5px] border-chocolate bg-cream px-4 text-[15px] tabular-nums"
              />
            </label>
            <TextButton onClick={() => dispatch({ type: 'SHOW_LOCK_SCREEN' })}>{care.routine.preview}</TextButton>
          </div>
        )}
      </div>

      <fieldset className="mt-6">
        <legend className="text-h3">{care.routine.recipe}</legend>
        <div className="mt-3 space-y-2">
          {recipes.map((r) => {
            const checked = draft.recipeId === r.id
            return (
              <label
                key={r.id}
                className={`flex min-h-14 cursor-pointer items-center justify-between gap-3 px-4 ${FOCUS_RING} ${
                  checked ? SELECTED : fill.oat
                }`}
              >
                <input
                  type="radio"
                  name="routineRecipe"
                  checked={checked}
                  onChange={() => setDraft({ ...draft, recipeId: r.id })}
                  className="sr-only"
                />
                <span>
                  <span className="block text-[15px] font-semibold">{r.title}</span>
                  <span className="block text-caption">
                    {recipeUi.minutes(r.minutes)} · {r.frequency}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="grid size-5 shrink-0 place-items-center rounded-full border-[1.5px] border-current"
                >
                  {checked && <span className="size-2.5 rounded-full bg-current" />}
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>
    </BottomSheet>
  )
}
