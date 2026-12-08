import { useStore } from '../app/StoreContext'
import { productsUi } from '../content/copy'
import { PRICES, productById, productReason, siliconeLabel, texturesIn, WEIGHTS } from '../content/products'
import { BottomSheet } from '../ui/BottomSheet'

const FOCUS_RING = 'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-chocolate'

/** Pick one value for 가격대, 제형, or 무게감; 전체 clears it. */
export function ProductFilterSheet({ filter }: { filter: 'price' | 'texture' | 'weight' }) {
  const { state, dispatch } = useStore()
  const options: string[] =
    filter === 'price' ? PRICES : filter === 'weight' ? WEIGHTS : texturesIn(state.productCategory)
  const current = state.productFilters[filter]
  const pick = (value: string | null) => {
    dispatch({ type: 'SET_PRODUCT_FILTER', filters: { [filter]: value } })
    dispatch({ type: 'CLOSE_SHEET' })
  }
  const name = productsUi.filters[filter]
  return (
    <BottomSheet title={productsUi.pickFilter(name)} onClose={() => dispatch({ type: 'CLOSE_SHEET' })}>
      <fieldset>
        <legend className="sr-only">{name}</legend>
        <div className="space-y-2">
          {[null, ...options].map((value) => {
            const checked = current === value
            return (
              <label
                key={value ?? 'any'}
                className={`flex min-h-14 cursor-pointer items-center justify-between px-5 ${FOCUS_RING} ${
                  checked ? 'bg-chocolate text-cream' : 'bg-oat hover:bg-[color:color-mix(in_srgb,var(--color-oat),var(--color-chocolate)_8%)]'
                }`}
              >
                <input type="radio" name={filter} checked={checked} onChange={() => pick(value)} className="sr-only" />
                <span className="text-body font-semibold">{value ?? productsUi.any}</span>
                <span
                  aria-hidden="true"
                  className="grid size-5 place-items-center rounded-full border-[1.5px] border-current"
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

/** 제품 정보: the facts, why it fits, how to use it, and what the confidence label means. */
export function ProductInfoSheet({ id }: { id: string }) {
  const { state, dispatch } = useStore()
  const product = productById(id)
  if (!product || !state.result) return null
  const rows = [
    [productsUi.filters.texture, product.texture],
    [productsUi.filters.weight, product.weight],
    [productsUi.filters.price, product.price],
  ]
  return (
    <BottomSheet title={`${product.brand} ${product.name}`} onClose={() => dispatch({ type: 'CLOSE_SHEET' })}>
      <dl className="grid grid-cols-3 bg-oat text-center">
        {rows.map(([label, value], i) => (
          <div key={label} className={`px-1 py-2.5 ${i < 2 ? 'border-r border-cream' : ''}`}>
            <dt className="text-[11px] font-semibold text-cocoa">{label}</dt>
            <dd className="text-[15px] font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-3 flex flex-wrap gap-1">
        {[siliconeLabel[product.silicone], ...product.facts].map((f) => (
          <li key={f} className="bg-oat px-2 py-1 text-[13px] font-semibold">
            {f}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-body">
        <span className="font-semibold">{productsUi.reason}</span> {productReason(product, state.result)}
      </p>
      <h3 className="mt-5 text-h3">{productsUi.infoUse}</h3>
      <p className="mt-1 text-body">{product.use}</p>
      <p className="mt-5 text-[14px] font-semibold">{productsUi.confidence(product.confidence)}</p>
      <p className="mt-1 text-caption text-cocoa">{productsUi.infoBasis}</p>
      <p className="mt-1 text-caption text-cocoa">{productsUi.infoNote}</p>
    </BottomSheet>
  )
}
