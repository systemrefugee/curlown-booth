// Every fixed English (and number) string the visitor's screens draw in Styrene A outlines (owner, 12/05 round 3:
// "다른 영문들도 고정인 경우에 SVG로 바꿔"). scripts/ipad/words.py shapes each one with HarfBuzz and checks that the
// glyph set and its kerning table (glyphs.generated.ts) compose it exactly; tests/ipadStyrene.test.ts checks that
// this list and the checked one still agree. Not drawn here: Korean, product brands and names, the keypad's typed
// characters, the staff panel. Only the app's tests and the generator import this file.
//
// The trial font has no slash, middle dot or ellipsis: the Steps pager draws its slash, the triads are set between
// drawn bars, and the label's header ends in three periods.
import { allLabelKeys, describe } from '../../booth/result.ts'
import { RECIPES } from '../../content/recipes.ts'
import { buildRecipe } from '../content/recipe.ts'
import { STAMP_QUESTIONS } from '../content/stamps.ts'
import { STEP_EN } from '../content/stepNames.ts'

/** `${n} MIN`, the minutes of a step (Recipe screen, Steps pager). */
export const minLabel = (n: number) => `${n} MIN`
/** The label's header, around the small C: MY C-TYPE IS... */
export const LABEL_HEAD = ['MY', '-TYPE IS...'] as const
/** December's dates in the 케어 수첩. */
export const BOOK_DAYS = 31

export function latinPhrases(): string[] {
  const out = new Set<string>()
  const add = (s: string) => out.add(s)
  for (const k of allLabelKeys()) {
    const t = describe(k)
    add(t.code) // label, recipe header, 내 레시피 card, 내 컬 card, new-label popup
    t.triad.forEach(add) // the label's and 내 컬's triads, between bars
    const mine = buildRecipe(k, {}, null)
    mine.steps.forEach((s) => {
      add(String(s.n)) // Recipe screen step numbers, the Steps pager's count
      if (s.minutes) add(minLabel(s.minutes))
    })
    add(String(mine.steps.length)) // 내 레시피 card: 5 단계, and the pager's count
    add(String(mine.steps.reduce((n, s) => n + (s.minutes ?? 0), 0))) // and its minutes
  }
  LABEL_HEAD.forEach(add)
  for (const q of Object.values(STAMP_QUESTIONS)) {
    add(q.title)
    for (const o of q.options) {
      add(o.letter)
      add(o.en)
    }
  }
  for (const r of RECIPES) {
    add(String(r.minutes)) // the recipe cards and RecipeDetail
    add(String(r.steps.length)) // the Steps pager's count
    r.steps.forEach((s, i) => {
      add(String(i + 1)) // RecipeDetail's step numbers, the pager's count
      if (s.minutes) add(minLabel(s.minutes))
    })
  }
  for (let d = 1; d <= BOOK_DAYS; d++) add(String(d))
  Object.values(STEP_EN).forEach(add) // the Steps pager's step titles (owner, 12/06 round 10)
  return [...out].sort()
}
