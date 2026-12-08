// "오늘의 헤어 고민" moods (spec §5.5; the designer's 오늘 file, 12/05 evening): each opens one existing recipe.
// en is the Styrene word in the circle (art/words.generated.ts). 처짐 is FLAT (limp, flat at the root) and 푸석 is DULL
// (lost its shine): four parallel one-word adjectives. The circles take the file's four colour combos in order
// (ui/CircleButton.tsx, COMBOS).
export const MOODS: { id: 'frizz' | 'dry' | 'flat' | 'rough'; label: string; en: 'frizzy' | 'dry' | 'flat' | 'dull'; recipeId: string }[] = [
  { id: 'frizz', label: '부스스', en: 'frizzy', recipeId: 'monsoon' },
  { id: 'dry', label: '건조', en: 'dry', recipeId: 'winter' },
  { id: 'flat', label: '처짐', en: 'flat', recipeId: 'refresh' },
  { id: 'rough', label: '푸석', en: 'dull', recipeId: 'deep' },
]
