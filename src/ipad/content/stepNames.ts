// The Steps pager's step titles (owner, 12/06 round 10): an English word in Styrene A outlines as the headline, its
// Korean meaning under it as the subline. The visitor's own recipe has its steps' Korean titles (content/recipe.ts);
// the library recipes' steps have none in the shared content (src/content/recipes.ts, the web app's too), so the
// pager names them here, by recipe id, one per step. tests/ipadRecipe.test.ts checks every step the pager can show has
// a name and every name an English word; src/ipad/art/phrases.ts hands the words to the outline check.

/** The English headline for each Korean step name. */
export const STEP_EN = {
  세정: 'CLEANSE',
  컨디셔너: 'CONDITION',
  '딥 컨디셔닝': 'DEEP CONDITION',
  '엉킴 풀기': 'DETANGLE',
  빗질: 'COMB',
  헹구기: 'RINSE',
  리브인: 'LEAVE-IN',
  스타일링: 'STYLE',
  스크런치: 'SCRUNCH',
  말리기: 'DRY',
  리프레시: 'REFRESH',
  '뿌리 털기': 'FLUFF',
  나누기: 'SECTION',
  기다리기: 'WAIT',
  마무리: 'FINISH',
  묶기: 'TIE',
} as const

export type StepName = keyof typeof STEP_EN

/** The library recipes' steps, by recipe id, in order (what each step's text does). */
export const LIBRARY_STEPS: Record<string, readonly StepName[]> = {
  // 클렌저 · 컨디셔너 · 빗으로 엉킨 곳 · 리브인과 젤 · 타월로 감싸 쥐기 · 손대지 않고 마르기
  washday: ['세정', '컨디셔너', '엉킴 풀기', '스타일링', '스크런치', '말리기'],
  // 뿌리 털기 · 분무기 · 리브인 · 젤로 잔머리 · 자연 건조
  refresh: ['뿌리 털기', '리프레시', '리브인', '스타일링', '말리기'],
  // 클렌저 · 딥 컨디셔너 · 넓은 빗으로 고루 · 샤워 캡 쓰고 기다리기 · 헹구기 · 리브인
  deep: ['세정', '딥 컨디셔닝', '빗질', '기다리기', '헹구기', '리브인'],
  // 구간 나누기 · 경계에 컨디셔너 · 빗과 손가락으로 풀기 · 컬 크림 · 스크런치로 묶기
  transition: ['나누기', '컨디셔너', '엉킴 풀기', '스타일링', '묶기'],
  // 두피만 씻기 · 컨디셔너 · 조금 남기고 헹구기 · 리브인 · 오일로 마무리 · 자기 전 묶기
  winter: ['세정', '컨디셔너', '헹구기', '리브인', '마무리', '묶기'],
  // 클렌저와 컨디셔너 · 젤 · 손바닥으로 쥐기 · 타월로 물기 빼기 · 굳은 젤 풀기
  monsoon: ['세정', '스타일링', '스크런치', '말리기', '마무리'],
}

/** A step's title for the pager: its Korean name and, when it has one, the English headline. */
export function stepTitle(name: string | undefined, n: number): { ko: string; en?: string } {
  if (name && name in STEP_EN) return { ko: name, en: STEP_EN[name as StepName] }
  return { ko: name ?? `${n}단계` }
}
