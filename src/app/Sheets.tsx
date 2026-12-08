import { DaySheet, RoutineSheet } from '../care/CareSheets'
import { ProductFilterSheet, ProductInfoSheet } from '../screens/ProductSheets'
import { useStore } from './StoreContext'

/** The open bottom sheet, if any. Keys reset a sheet's local draft when its subject changes. */
export function Sheets() {
  const { state } = useStore()
  const sheet = state.sheet
  if (!sheet) return null
  switch (sheet.kind) {
    case 'day':
      return <DaySheet key={sheet.date} date={sheet.date} />
    case 'routine':
      return (
        <RoutineSheet
          key={`${sheet.careType ?? ''}:${sheet.recipeId ?? ''}`}
          initialType={sheet.careType}
          recipeId={sheet.recipeId}
        />
      )
    case 'productFilter':
      return <ProductFilterSheet key={sheet.filter} filter={sheet.filter} />
    case 'productInfo':
      return <ProductInfoSheet key={sheet.id} id={sheet.id} />
  }
}
