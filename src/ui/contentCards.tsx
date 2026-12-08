// Content cards shared by home and the tab pages: cream paper on the oat page,
// cut square, with a pattern edge where a card is a keepsake (a recipe, an article).
import { useStore } from '../app/StoreContext'
import { card as cardCopy, cardSubtitle, homeChips, productsUi, reading, recipeUi } from '../content/copy'
import { categoryLabel, type Article } from '../content/articles'
import { productReason, siliconeLabel, type Product } from '../content/products'
import { RECIPES, type Recipe } from '../content/recipes'
import type { CardData } from '../diagnosis/types'
import { Art } from './art'
import { cardEdge } from '../diagnosis/cardLayout'
import { Dots, edgeClass, LatinRow } from './pattern'
import { Card, Chip, SaveButton, type CardTone } from './primitives'

function useSaved(id: string) {
  const { state, dispatch } = useStore()
  return { pressed: state.saved.includes(id), onToggle: () => dispatch({ type: 'TOGGLE_SAVED', id }) }
}

/** Opens the article; the whole card is the target, while the bookmark stays its own button. */
function OpenArticle({ article }: { article: Article }) {
  const { dispatch } = useStore()
  return (
    <button
      type="button"
      onClick={() => dispatch({ type: 'OPEN_ARTICLE', id: article.id })}
      className="text-left after:absolute after:inset-0 after:content-['']"
    >
      {article.title}
    </button>
  )
}

/** The cover story: brewing standing on the oat page (unless `art` is off), its text on a cream slip with a wave edge. */
export function FeaturedArticle({ article, art = true }: { article: Article; art?: boolean }) {
  const save = useSaved(article.id)
  return (
    <article className={`relative bg-cream ${edgeClass('wave')}`}>
      {art && (
        <div className="flex h-[200px] items-end justify-center overflow-hidden bg-oat">
          <Art id="brewing" height={184} />
        </div>
      )}
      <div className="flex items-start gap-2 p-5 pr-2">
        <div className="flex-1">
          <div className="mb-2 flex gap-1.5">
            <Chip tone="chocolate">{categoryLabel[article.category]}</Chip>
            <Chip>{reading.minutes(article.minutes)}</Chip>
          </div>
          <h3 className="text-h3">
            <OpenArticle article={article} />
          </h3>
        </div>
        <span className="relative z-10">
          <SaveButton title={article.title} {...save} />
        </span>
      </div>
    </article>
  )
}

export function ArticleCard({ article, tone = 'paper' }: { article: Article; tone?: CardTone }) {
  const save = useSaved(article.id)
  return (
    <Card as="article" tone={tone} className="flex items-start gap-2 pr-2">
      <div className="flex-1">
        <p className="text-caption font-semibold text-cocoa">{categoryLabel[article.category]}</p>
        <h3 className="mt-1 text-h3">
          <OpenArticle article={article} />
        </h3>
        <p className="mt-2 text-caption">{reading.minutes(article.minutes)}</p>
      </div>
      <span className="relative z-10">
        <SaveButton title={article.title} {...save} />
      </span>
    </Card>
  )
}

/** A shortlist candidate: placeholder art, facts, the reason it fits, and only a small info link. */
export function ProductCard({ product, result }: { product: Product; result: CardData }) {
  const { dispatch } = useStore()
  const triggerId = `product-info-${product.id}`
  const facts = [siliconeLabel[product.silicone], ...product.facts]
  return (
    <article className="flex gap-3 bg-cream p-4">
      <span
        aria-hidden="true"
        className="grid h-[112px] w-[84px] shrink-0 place-items-center border border-dashed border-sand bg-oat px-1 text-center text-[11px] leading-snug text-cocoa"
      >
        {productsUi.slot}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-caption font-semibold text-cocoa">{product.brand}</p>
        <h3 className="mt-0.5 text-h3 leading-snug">{product.name}</h3>
        <p className="mt-1 text-caption">
          {[
            `${productsUi.filters.texture} ${product.texture}`,
            `${productsUi.filters.weight} ${product.weight}`,
            `${productsUi.filters.price} ${product.price}`,
          ].join(' · ')}
        </p>
        <ul className="mt-2 flex flex-wrap gap-1">
          {facts.map((f) => (
            <li key={f} className="bg-oat px-1.5 py-0.5 text-[12px] leading-tight font-semibold">
              {f}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[14px] leading-snug">
          <span className="font-semibold">{productsUi.reason}</span> {productReason(product, result)}
        </p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2">
          <span className="text-[12px] text-cocoa">{productsUi.confidence(product.confidence)}</span>
          <button
            type="button"
            id={triggerId}
            onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: { kind: 'productInfo', id: product.id, triggerId } })}
            className="-mr-2 min-h-11 px-2 text-[13px] font-semibold underline decoration-[1.25px] underline-offset-4 hover:text-cocoa"
          >
            {productsUi.info}
          </button>
        </div>
      </div>
    </article>
  )
}

/** Difficulty as the card's dots, ●●○; the level is also given as text. */
export function DifficultyStars({ level, size = 7 }: { level: 1 | 2 | 3; size?: number }) {
  return (
    <span className="inline-flex items-center">
      <Dots value={level} size={size} />
      <span className="sr-only">
        {recipeUi.meta.difficulty} {recipeUi.difficulty[level]}
      </span>
    </span>
  )
}

/** Where a category's index tab sits along the card's top, like dividers in a recipe box. */
const TAB_AT: Record<Recipe['category'], string> = {
  washday: 'left-0',
  refresh: 'left-[27%]',
  intensive: 'left-[54%]',
  seasonal: 'right-0',
}

/**
 * A recipe as an index card: cream paper torn along a tight spring edge, its
 * category on a tab that sticks up (the tab's position is the category), and
 * its number in the cookbook in Styrene.
 */
export function RecipeListCard({
  recipe,
  recommended,
  onOpen,
}: {
  recipe: Recipe
  recommended: boolean
  onOpen: () => void
}) {
  const number = RECIPES.indexOf(recipe) + 1
  return (
    <button type="button" id={`recipe-card-${recipe.id}`} onClick={onOpen} className="group relative block w-full pt-7 text-left">
      <span
        className={`absolute top-0 ${TAB_AT[recipe.category]} flex h-8 items-start bg-cream px-3.5 pt-1.5 text-caption font-semibold text-cocoa`}
      >
        {recipeUi.filters[recipe.category]}
      </span>
      <span
        className={`flex w-full bg-cream transition-[background-color,transform] duration-150 group-hover:bg-[color:color-mix(in_srgb,var(--color-cream),var(--color-chocolate)_5%)] group-active:scale-[0.98] ${edgeClass('spiral')}`}
      >
        <span
          aria-hidden="true"
          className="my-3 ml-3 grid w-[84px] shrink-0 place-items-center border border-dashed border-sand bg-oat px-1 text-center text-[11px] leading-snug text-cocoa"
        >
          {recipeUi.slotShort}
        </span>
        <span className="min-w-0 flex-1 px-4 pt-3.5 pb-4">
          <span className="flex items-center justify-between gap-2">
            <span className="latin text-[15px] tracking-[0.06em] text-cocoa">{recipeUi.number(number)}</span>
            {recommended && <Chip tone="chocolate">{recipeUi.recommended}</Chip>}
          </span>
          <span className="mt-1 block text-h3">{recipe.title}</span>
          <span className="mt-1 block text-caption text-cocoa">
            {recipeUi.minutes(recipe.minutes)} · {recipe.frequency}
          </span>
          <span className="mt-2 block">
            <DifficultyStars level={recipe.difficulty} />
          </span>
        </span>
      </span>
    </button>
  )
}

/**
 * Home's and 내 컬's compact result, in the card's own language: the Latin row,
 * the code in Styrene, the description, the chips, and the curl type's edge.
 */
export function MiniCurlCard({ result }: { result: CardData }) {
  const { state } = useStore()
  return (
    <div className={`bg-cream p-5 text-chocolate ${edgeClass(cardEdge(result, state.hairLength))}`}>
      <LatinRow items={cardCopy.latinRow(result)} size={11.5} />
      <div className="mt-4 flex flex-wrap items-end gap-x-4 gap-y-2">
        <p className="latin text-[40px] leading-none tracking-[0.03em]">
          <span aria-hidden="true">{result.code}</span>
          <span className="sr-only">{cardCopy.codeSpoken(result)}</span>
        </p>
        <p className="pb-0.5 text-[14px] leading-snug">{cardSubtitle(result)}</p>
      </div>
      <ul className="mt-4 flex flex-wrap gap-1.5">
        {result.tags.map((t) => (
          <li key={t}>
            <Chip tone="chocolate">{cardCopy.tag(t)}</Chip>
          </li>
        ))}
        {homeChips(result).map((chip) => (
          <li key={chip}>
            <Chip>{chip}</Chip>
          </li>
        ))}
      </ul>
    </div>
  )
}
