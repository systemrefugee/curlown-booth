import type { ReactNode } from 'react'
import { useStore } from '../app/StoreContext'
import { care, pages, recipeTag, recipeUi } from '../content/copy'
import { edgeClass, Paperclip } from '../ui/pattern'
import { careTypeOf } from '../care/schedule'
import { productTypeLabel } from '../content/products'
import { RECIPES, TOOLS, type Recipe } from '../content/recipes'
import type { CardData } from '../diagnosis/types'
import { IllustrationSlot } from '../ui/art'
import { DifficultyStars } from '../ui/contentCards'
import { BackIcon, CheckIcon } from '../ui/icons'
import { Button, Chip, fill, SaveButton, ScreenTitle } from '../ui/primitives'
import { Sticker } from '../ui/stickers'
import { TimerChip } from './TimerChip'

const FOCUS_RING = 'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-chocolate'

/** A hairline between the card's head and its sections. */
function CardRule() {
  return (
    <div aria-hidden="true" className="my-6">
      <div className="h-px bg-chocolate" />
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6 first:mt-0">
      <h2 className="text-h3">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  )
}

/** A step's number badge that turns into a check when done, so state never rests on color alone. */
function StepBadge({ n, done }: { n: number; done: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`latin grid size-7 shrink-0 place-items-center border-[1.5px] border-chocolate text-[13px] ${
        done ? 'bg-chocolate text-cream' : 'bg-cream text-chocolate'
      }`}
    >
      {done ? <CheckIcon /> : n}
    </span>
  )
}

export function RecipeDetail({ recipe, result }: { recipe: Recipe; result: CardData }) {
  const { state, dispatch } = useStore()
  const done = state.doneSteps[recipe.id] ?? []
  const number = RECIPES.indexOf(recipe) + 1

  return (
    <div className="px-4 pt-2 pb-10">
      <button
        type="button"
        onClick={() => dispatch({ type: 'CLOSE_RECIPE' })}
        className="inline-flex min-h-11 items-center gap-1 pr-4 pl-1 text-[15px] font-semibold transition-[color] hover:text-cocoa"
      >
        <BackIcon />
        {recipeUi.back}
      </button>

      <article className={`mt-6 bg-cream px-5 pt-6 pb-6 ${edgeClass('spiral')}`}>
        <Paperclip height={52} className="absolute -top-6 left-2" />

        <header>
          <div className="flex items-center justify-between gap-2">
            <p className="latin pl-9 text-[15px] tracking-[0.06em]">{recipeUi.number(number)}</p>
            <span className="flex items-center gap-1">
              <Chip tone="oat">{recipeUi.filters[recipe.category]}</Chip>
              <SaveButton
                title={recipe.title}
                pressed={state.saved.includes(`recipe-${recipe.id}`)}
                onToggle={() => dispatch({ type: 'TOGGLE_SAVED', id: `recipe-${recipe.id}` })}
              />
            </span>
          </div>
          <IllustrationSlot label={recipeUi.slot(recipe.title)} className="mt-3 h-[150px]" />
          <ScreenTitle className="mt-4 text-h1">{recipe.title}</ScreenTitle>
          <p className="mt-2">
            <span
              className="inline-flex min-h-7 items-center bg-oat px-2.5 py-0.5 text-[13px] font-semibold"
            >
              {recipeTag(result)}
            </span>
          </p>
          <dl className="mt-4 grid grid-cols-3 border-y border-chocolate text-center">
            {[
              { label: recipeUi.meta.time, value: recipeUi.minutes(recipe.minutes) },
              { label: recipeUi.meta.frequency, value: recipe.frequency },
            ].map((m) => (
              <div key={m.label} className="border-r border-chocolate px-1 py-2">
                <dt className="text-[11px] font-semibold text-cocoa">{m.label}</dt>
                <dd className="mt-0.5 text-[14px] leading-snug font-semibold">{m.value}</dd>
              </div>
            ))}
            <div className="px-1 py-2">
              <dt className="text-[11px] font-semibold text-cocoa">{recipeUi.meta.difficulty}</dt>
              <dd className="mt-1 flex justify-center">
                <DifficultyStars level={recipe.difficulty} size={8} />
              </dd>
            </div>
          </dl>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <Button id="cta-cooking" onClick={() => dispatch({ type: 'START_COOKING' })}>
              {recipeUi.cookingButton}
            </Button>
            <Button
              id="cta-schedule-recipe"
              variant="secondary"
              onClick={() =>
                dispatch({
                  type: 'OPEN_SHEET',
                  sheet: {
                    kind: 'routine',
                    careType: careTypeOf(recipe.category),
                    recipeId: recipe.id,
                    triggerId: 'cta-schedule-recipe',
                  },
                })
              }
            >
              {care.addToSchedule}
            </Button>
          </div>
        </header>

        <CardRule />

        <Section title={recipeUi.sections.ingredients}>
          <p className="text-caption text-cocoa">{recipeUi.ingredientsHint}</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {recipe.ingredients.map((i) => (
              <li key={i.type}>
                <button
                  type="button"
                  aria-label={recipeUi.ingredientLabel(productTypeLabel[i.type], i.amount)}
                  onClick={() => dispatch({ type: 'SHOW_PRODUCTS', productType: i.type })}
                  className={`inline-flex min-h-11 items-center gap-2 px-3.5 text-left text-chocolate transition-[background-color,transform] duration-150 active:scale-[0.96] ${fill.oat}`}
                >
                  <span className="text-[14px] font-semibold">{productTypeLabel[i.type]}</span>
                  <span className="text-caption">{i.amount}</span>
                </button>
              </li>
            ))}
          </ul>
        </Section>

        <Section title={recipeUi.sections.tools}>
          <ul className="flex flex-wrap gap-5">
            {recipe.tools.map((t, i) => (
              <li key={t} className="flex w-20 flex-col items-center text-center">
                <span style={{ transform: `rotate(${[-8, 6, -4][i % 3]}deg)` }}>
                  <Sticker kind={t} size={44} illustrated />
                </span>
                <span className="mt-1.5 text-caption leading-snug">{TOOLS[t]}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section title={recipeUi.sections.steps}>
          <ol className="space-y-2">
            {recipe.steps.map((s, i) => {
              const checked = done.includes(i)
              return (
                <li key={i} className="flex items-start gap-2">
                  <label className={`flex min-h-11 flex-1 cursor-pointer items-start gap-3 py-1.5 pr-1 ${FOCUS_RING}`}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => dispatch({ type: 'TOGGLE_STEP', id: recipe.id, index: i })}
                      className="sr-only"
                    />
                    <StepBadge n={i + 1} done={checked} />
                    <span className={`pt-0.5 text-body ${checked ? 'text-cocoa line-through decoration-[1.5px]' : ''}`}>{s.text}</span>
                  </label>
                  {s.minutes && <TimerChip timerKey={`${recipe.id}:${i}`} minutes={s.minutes} />}
                </li>
              )
            })}
          </ol>
        </Section>

        <aside className="mt-6 bg-oat px-4 py-3">
          <p className="text-caption font-semibold text-cocoa">{recipeUi.sections.tip}</p>
          <p className="mt-0.5 text-body">{recipe.tip}</p>
        </aside>

        {recipe.caution && (
          <aside role="note" className="mt-3 border-[1.5px] border-tomato px-4 py-3">
            <p className="text-caption font-semibold text-tomato">{recipeUi.sections.caution}</p>
            <p className="mt-0.5 text-body">{recipe.caution}</p>
          </aside>
        )}
      </article>

      <p className="mt-4 px-2 text-caption text-cocoa">{pages.recipes.caption}</p>
    </div>
  )
}
