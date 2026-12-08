import { useStore } from '../app/StoreContext'
import { pages, productsUi } from '../content/copy'
import { candidates, CATEGORIES, categoryLabel, filterProducts, noFilters } from '../content/products'
import { ProductCard } from '../ui/contentCards'
import { BackButton, Button, Card, ChipRow, Segmented, ToggleChip } from '../ui/primitives'
import { PlaceholderPage } from './PlaceholderPage'

type FilterKey = 'price' | 'texture' | 'weight'

/**
 * 내 재료함: the product candidates, no longer a tab. It opens over 레시피
 * (tapping an ingredient) or 내 컬, and goes back to wherever it came from.
 */
export function Products() {
  const { state, dispatch } = useStore()
  const result = state.result
  const f = state.productFilters
  const back = <BackButton label={pages.products.back[state.tab]} onClick={() => dispatch({ type: 'CLOSE_PRODUCTS' })} />
  if (!result) return <PlaceholderPage title={pages.products.title} before={back}>{null}</PlaceholderPage>

  const list = filterProducts(candidates(result, state.productCategory), f)
  const openFilter = (filter: FilterKey) =>
    dispatch({ type: 'OPEN_SHEET', sheet: { kind: 'productFilter', filter, triggerId: `filter-${filter}` } })
  const chip = (key: FilterKey) => (
    <ToggleChip key={key} id={`filter-${key}`} popup pressed={f[key] !== null} onClick={() => openFilter(key)}>
      {productsUi.filters[key]}
      {f[key] !== null ? ` · ${f[key]}` : ''}
    </ToggleChip>
  )

  return (
    <PlaceholderPage title={pages.products.title} before={back}>
      <Segmented
        label={productsUi.tabsLabel}
        value={state.productCategory}
        onChange={(category) => dispatch({ type: 'SET_PRODUCT_CATEGORY', category })}
        options={CATEGORIES.map((c) => ({ value: c, label: categoryLabel[c] }))}
      />
      <ChipRow label={productsUi.filterGroup}>
        {chip('price')}
        {chip('texture')}
        {chip('weight')}
        <ToggleChip
          pressed={f.siliconeFree}
          onClick={() => dispatch({ type: 'SET_PRODUCT_FILTER', filters: { siliconeFree: !f.siliconeFree } })}
        >
          {productsUi.siliconeFree}
        </ToggleChip>
      </ChipRow>
      {list.length === 0 ? (
        <Card>
          <p className="text-body">{productsUi.empty}</p>
          <Button
            variant="secondary"
            size="md"
            className="mt-3"
            onClick={() => dispatch({ type: 'SET_PRODUCT_FILTER', filters: noFilters })}
          >
            {productsUi.clear}
          </Button>
        </Card>
      ) : (
        <ul className="space-y-3">
          {list.map((p) => (
            <li key={p.id}>
              <ProductCard product={p} result={result} />
            </li>
          ))}
        </ul>
      )}
      <p className="text-caption text-cocoa">{productsUi.note}</p>
    </PlaceholderPage>
  )
}
