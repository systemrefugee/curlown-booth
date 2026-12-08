import { tagChips, textureKo, type Pick } from '../../content/products.ts'
import { OwnToggle } from '../../ui/Own.tsx'
import { ProductText, ProductVisual } from '../../ui/ProductCard.tsx'

/**
 * The photo (or texture card), the reason, [가지고 있어요], the tags and the study note. No price, no link. Nothing is
 * boxed (scheme d has no visible object fill): the tags are plain text joined with " · ". Checking 가지고 있어요 puts
 * the product into the visitor's recipes (state.ts, `own`).
 */
export function ProductDetail({ pick, owned, onOwn }: { pick: Pick | null; owned: boolean; onOwn(on: boolean): void }) {
  if (!pick) return <p className="text-heading" data-testid="product-missing">준비 중이에요</p>
  const chips = tagChips(pick.tags)
  // the texture card already shows the word; with a photo it goes under the reason
  const texture = pick.photo ? textureKo(pick.texture) : ''
  return (
    <>
      <div className="mt-2 flex flex-col gap-object" data-testid="product-card">
        <ProductVisual photo={pick.photo} texture={pick.texture} name={pick.name} size="l" />
        <ProductText brand={pick.brand} name={pick.name} why={pick.why} word={texture} />
      </div>
      <div className="mt-object">
        <OwnToggle checked={owned} onChange={onOwn} />
      </div>
      {(chips.length > 0 || pick.flag) && (
        <div className="mt-tight flex flex-col gap-1">
          {chips.length > 0 && (
            <p className="text-body font-semibold leading-normal" data-testid="product-tags">
              {chips.join(' · ')}
            </p>
          )}
          {pick.flag && (
            <p className="text-caption" data-testid="product-flag">
              {pick.flag}
            </p>
          )}
        </div>
      )}
    </>
  )
}
