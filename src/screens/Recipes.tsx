import { useStore } from '../app/StoreContext'
import { common, pages, recipeUi, tabs } from '../content/copy'
import { recipeById, recipesFor, recommendedRecipe, type RecipeFilter } from '../content/recipes'
import { RecipeDetail } from '../recipes/RecipeDetail'
import { IllustrationSlot } from '../ui/art'
import { RecipeListCard } from '../ui/contentCards'
import { Button, Card, ChipRow, ToggleChip } from '../ui/primitives'
import { PlaceholderPage } from './PlaceholderPage'

const FILTERS: RecipeFilter[] = ['all', 'washday', 'refresh', 'intensive', 'seasonal']

export function Recipes() {
  const { state, dispatch } = useStore()
  const result = state.result
  const open = state.recipe && recipeById(state.recipe.id)

  if (result && open) return <RecipeDetail recipe={open} result={result} />

  return (
    <PlaceholderPage title={pages.recipes.title}>
      {result ? (
        <>
          <ChipRow label={recipeUi.filterGroup}>
            {FILTERS.map((f) => (
              <ToggleChip
                key={f}
                pressed={state.recipeFilter === f}
                onClick={() => dispatch({ type: 'SET_RECIPE_FILTER', filter: f })}
              >
                {recipeUi.filters[f]}
              </ToggleChip>
            ))}
          </ChipRow>
          {(() => {
            const list = recipesFor(result, state.recipeFilter)
            const top = recommendedRecipe(result)
            return list.length === 0 ? (
              <Card>
                <p className="text-body">{recipeUi.emptyFilter}</p>
              </Card>
            ) : (
              <ul className="space-y-4">
                {list.map((r) => (
                  <li key={r.id}>
                    <RecipeListCard
                      recipe={r}
                      recommended={r === top}
                      onOpen={() => dispatch({ type: 'OPEN_RECIPE', id: r.id })}
                    />
                  </li>
                ))}
              </ul>
            )
          })()}
          <p className="text-caption text-cocoa">{pages.recipes.caption}</p>
        </>
      ) : (
        <>
          <IllustrationSlot label={common.slotLabel(tabs.recipes)} className="h-[200px]" />
          <Card>
            <p className="text-body">{pages.recipes.before}</p>
          </Card>
          <Button
            id="cta-recipes-start"
            full
            onClick={() => dispatch({ type: 'OPEN_DIAGNOSIS', triggerId: 'cta-recipes-start' })}
          >
            {common.startDiagnosis}
          </Button>
        </>
      )}
    </PlaceholderPage>
  )
}
