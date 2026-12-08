// "My recipe": the basic wash day cut into 5 steps, with the label's styling rule and a product for each step.
import { allLabelKeys, describe, parseKey } from '../../booth/result.ts'
import type { LabelKey } from '../../booth/result.ts'
import { RECIPES } from '../../content/recipes.ts'
import type { Recipe } from '../../content/recipes.ts'
import type { Stamps } from '../state.ts'
import { ownedPick, rankPicks } from './products.ts'
import type { Category, Pick, ProductData } from './products.ts'
import { stampTips } from './stamps.ts'

export interface Step {
  n: 1 | 2 | 3 | 4 | 5
  title: string
  lines: string[]
  minutes?: number
  cat: Category
  pick: Pick | null
  /** The pick is the visitor's own product ("가지고 있어요"), not the recommendation. */
  owned: boolean
}

export interface MyRecipe {
  code: string
  steps: Step[]
  tips: string[]
  product: string
  amount: string
  method: [string, string]
}

const LEAVEIN = '물기가 뚝뚝 떨어질 때 리브인을 먼저 발라요.'
const LEAVEIN_FINE = '리브인은 가볍게, 생략해도 돼요.'
const OIL = '오일·버터로 끝을 감싸 마무리해요.'

/**
 * The visitor's recipe. Each step's product is the visitor's own product of that category if they checked one
 * (`owned`, oldest first: the most recent that fits wins), else the top recommendation for their type and stamps.
 */
export function buildRecipe(key: LabelKey, s: Stamps, d: ProductData | null, owned: readonly string[] = []): MyRecipe {
  const { curl, thickness, density } = parseKey(key)
  const code = `${curl}${thickness}${density}`
  const wash = RECIPES.find((r) => r.id === 'washday')!.steps.map((x) => x.text)
  const { product, amount, method } = describe(key).recipe
  const pick = (cat: Category): { pick: Pick | null; owned: boolean } => {
    if (!d) return { pick: null, owned: false }
    const own = ownedPick(d, code, s, owned, cat)
    return own ? { pick: own, owned: true } : { pick: rankPicks(d, code, cat, s)[0] ?? null, owned: false }
  }
  const steps: Step[] = [
    { n: 1, title: '세정', lines: [wash[0]], cat: 'wash', ...pick('wash') },
    { n: 2, title: '컨디셔너', lines: [wash[1], wash[2]], minutes: 3, cat: 'condition', ...pick('condition') },
    { n: 3, title: '리브인', lines: [thickness === 1 ? LEAVEIN_FINE : LEAVEIN], cat: 'leavein', ...pick('leavein') },
    { n: 4, title: '스타일링', lines: [...method, `제품 · ${product}`, `양 · ${amount}`], cat: 'style', ...pick('style') },
    {
      n: 5,
      title: '말리기',
      lines: [wash[4], wash[5], ...(thickness === 3 || s.POR === 'H' ? [OIL] : [])],
      minutes: 10,
      cat: 'oil',
      ...pick('oil'),
    },
  ]
  return { code, steps, tips: stampTips(s), product, amount, method }
}

/** How many of the recipe's products a visit starts with already checked (owner, 12/05 round 3: a demo). */
export const SEED_OWNED = 2
const KEYS = new Set(allLabelKeys())

/**
 * The products a visit starts with checked ("가지고 있어요"), so the 재료 rows show both a 내 제품 and a
 * recommendation: the visitor's top picks for the first SEED_OWNED steps that have one (세정 and 컨디셔너 for most
 * types). A pure function of the key and stamps: every type gets its own examples. Oldest first.
 */
export function seedOwned(key: LabelKey, s: Stamps, d: ProductData | null): string[] {
  if (!KEYS.has(key)) return [] // the reducer may hold any string as a key; only real labels have a recipe
  return buildRecipe(key, s, d)
    .steps.flatMap((st) => (st.pick ? [st.pick.id] : []))
    .slice(0, SEED_OWNED)
}

/** Three other recipes (never the basic wash day); growing-out hair sees 'transition' first. */
export function otherRecipes(key: LabelKey): Recipe[] {
  const rest = RECIPES.filter((r) => r.id !== 'washday')
  if (parseKey(key).curl === 'Q') {
    const t = rest.filter((r) => r.id === 'transition')
    return [...t, ...rest.filter((r) => r.id !== 'transition')].slice(0, 3)
  }
  return rest.slice(0, 3)
}
