import { RECIPES, TOOLS } from '../../../content/recipes.ts'
import { productTypeLabel } from '../../../content/products.ts'
import { Chevron } from '../../art/Art.tsx'
import { Styrene } from '../../art/Styrene.tsx'
import { PRODUCTS } from '../../content/products.ts'
import type { Detail, Visit } from '../../state.ts'
import { Button } from '../../ui/Button.tsx'
import { MineMark } from '../../ui/Own.tsx'
import { ProductVisual } from '../../ui/ProductCard.tsx'
import { Squircle } from '../../ui/Squircle.tsx'
import { ingredientRows } from './logic.ts'
import { H } from './parts.tsx'

/**
 * A library recipe. Its tab's scheme colours it (b from 레시피, d from a mood in 오늘): the ingredient rows, the tool
 * chips, the tip and caution and the button are objects; the steps are text on the page.
 */
export function RecipeDetail({ id, visit, open }: { id: string; visit: Visit; open(d: Detail): void }) {
  const r = RECIPES.find((x) => x.id === id)
  if (!r) return <p className="text-heading">레시피를 찾을 수 없어요</p>
  const rows = ingredientRows(r, visit, PRODUCTS)
  return (
    <>
      <h1 className="text-display font-semibold leading-tight" data-testid="detail-title">{r.title}</h1>
      <div className="mt-tight flex items-end gap-12">
        <span className="flex items-baseline gap-2">
          <span className="text-display leading-none">
            <Styrene text={String(r.minutes)} />
          </span>
          <span className="text-heading font-semibold">분</span>
        </span>
        <span className="pb-2 text-heading">{r.frequency}</span>
      </div>

      <H en="ingredients" ko="재료" />
      {/* Each row carries the visitor's product for its type (owner, 12/05 round 3): their own (내 제품) or the
          recommendation for their curl type; tapping it opens the product, and ‹ 뒤로 comes back here. The rows are one
          height, 32 px of ink gap round them (34 under; ipad.css pad-row): the type's line keeps 5.5 px over its letters,
          the photo is its ink (ProductCard.tsx), and the text beside it gives up its first and last lines' room. */}
      <div className="flex flex-col gap-3" data-testid="ingredients">
        {rows.map((g) =>
          g.pick ? (
            <Squircle
              key={g.type}
              as="button"
              className="pad-row flex w-full flex-col gap-4 bg-obj text-left text-on-obj active:opacity-80 [--lead-top:5.5px]"
              onClick={() => open({ kind: 'product', id: g.pick!.id, from: { kind: 'recipe', id: r.id } })}
              data-testid={`ingredient-${g.type}`}
              data-product={g.pick.id}
              data-owned={g.owned}
            >
              <span className="flex w-full items-baseline justify-between gap-6 text-body">
                <span className="font-semibold">{productTypeLabel[g.type]}</span>
                <span className="text-right">{g.amount}</span>
              </span>
              <span className="flex w-full items-center gap-5">
                <ProductVisual photo={g.pick.photo} texture={g.pick.texture} name={g.pick.name} size="s" />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  {g.owned ? <MineMark check="var(--color-obj)" className="-mt-[2px]" /> : <span className="-mt-[5.5px] text-caption font-semibold">추천</span>}
                  <span className="font-latin text-caption font-medium">{g.pick.brand}</span>
                  <span className="-mb-[6.5px] text-body font-semibold leading-snug">{g.pick.name}</span>
                </span>
                <span className="shrink-0 text-heading">
                  <Chevron />
                </span>
              </span>
            </Squircle>
          ) : (
            <Squircle key={g.type} className="flex min-h-[88px] items-center justify-between bg-obj px-8 text-body text-on-obj" data-testid={`ingredient-${g.type}`}>
              <span className="font-semibold">{productTypeLabel[g.type]}</span>
              <span>{g.amount}</span>
            </Squircle>
          ),
        )}
      </div>

      <H en="tools" ko="도구" />
      <div className="flex flex-wrap gap-3">
        {r.tools.map((t) => (
          <Squircle key={t} className="inline-flex min-h-[56px] items-center bg-obj px-6 text-body text-on-obj">
            {TOOLS[t]}
          </Squircle>
        ))}
      </div>

      <H en="how-to" ko="순서" />
      <ol className="flex flex-col gap-6">
        {r.steps.map((s, i) => (
          <li key={i} className="flex items-start gap-6">
            <span className="flex w-[64px] shrink-0 justify-center text-display leading-none">
              <Styrene text={String(i + 1)} />
            </span>
            <span className="flex-1 pt-1 text-body leading-normal">
              {s.text}
              {s.minutes ? <span className="ml-3 font-semibold">{s.minutes}분</span> : null}
            </span>
          </li>
        ))}
      </ol>

      <Squircle className="mt-object bg-obj p-8 text-on-obj">
        <span className="text-heading font-semibold">팁</span>
        <p className="mt-2 text-body leading-normal">{r.tip}</p>
      </Squircle>
      {r.caution && (
        <Squircle className="mt-4 bg-obj p-8 text-on-obj">
          <span className="text-heading font-semibold">주의</span>
          <p className="mt-2 text-body leading-normal">{r.caution}</p>
        </Squircle>
      )}

      <div className="mt-object">
        <Button kind="primary" forward onPress={() => open({ kind: 'steps', recipeId: r.id, from: { kind: 'recipe', id: r.id } })} data-testid="steps-btn">
          단계별로 보기
        </Button>
      </div>
    </>
  )
}
