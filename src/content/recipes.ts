// The recipe library: cookbook data only. Every recipe is brand-free; ingredients
// name a product type (tappable to its shortlist) with a hand-measure amount.
import type { CardData } from '../diagnosis/types.ts'
import type { ProductType } from './products.ts'

export type RecipeCategory = 'washday' | 'refresh' | 'intensive' | 'seasonal'
export type RecipeFilter = 'all' | RecipeCategory
export type Tool = 'comb' | 'towel' | 'scrunchie'

export const TOOLS: Record<Tool, string> = {
  comb: '넓은 빗',
  towel: '마이크로파이버 타월',
  scrunchie: '스크런치',
}

export interface RecipeStep {
  text: string
  /** Optional timer, shown as a chip. */
  minutes?: number
}

export interface Recipe {
  id: string
  title: string
  category: RecipeCategory
  minutes: number
  frequency: string
  difficulty: 1 | 2 | 3
  ingredients: { type: ProductType; amount: string }[]
  tools: Tool[]
  steps: RecipeStep[]
  tip: string
  caution?: string
}

export const RECIPES: Recipe[] = [
  {
    id: 'washday',
    title: '기본 워시데이',
    category: 'washday',
    minutes: 40,
    frequency: '주 1–2회',
    difficulty: 1,
    ingredients: [
      { type: 'cleanser', amount: '동전 크기' },
      { type: 'conditioner', amount: '손바닥 가득' },
      { type: 'leaveIn', amount: '동전 크기' },
      { type: 'gel', amount: '손바닥 반' },
    ],
    tools: ['comb', 'towel', 'scrunchie'],
    steps: [
      { text: '클렌저는 두피에만 묻혀 손끝으로 문질러요.' },
      { text: '컨디셔너를 끝부분부터 듬뿍 바르고 그대로 둬요.', minutes: 3 },
      { text: '넓은 빗으로 끝에서부터 엉킨 곳을 풀고 헹궈요.' },
      { text: '물기가 뚝뚝 떨어질 때 리브인, 젤 순서로 발라요.' },
      { text: '마이크로파이버 타월로 아래에서 위로 감싸 쥐어요.', minutes: 10 },
      { text: '다 마를 때까지 손대지 않고 기다려요.' },
    ],
    tip: '겨울엔 리브인 양을 조금 늘려요',
    caution: '빗질은 컨디셔너가 발린 상태에서만 해요. 마른 컬을 빗으면 부스스해져요.',
  },
  {
    id: 'refresh',
    title: '세컨데이 리프레시',
    category: 'refresh',
    minutes: 10,
    frequency: '감은 다음 날',
    difficulty: 1,
    ingredients: [
      { type: 'leaveIn', amount: '콩알 크기' },
      { type: 'gel', amount: '동전 크기' },
    ],
    tools: ['scrunchie', 'towel'],
    steps: [
      { text: '스크런치를 풀고 손가락으로 뿌리를 살살 털어요.' },
      { text: '분무기로 겉머리만 촉촉하게 적셔요.' },
      { text: '리브인을 손바닥에 펴서 처진 컬만 쥐어요.' },
      { text: '젤 조금으로 잔머리를 눌러 줘요.' },
      { text: '타월로 한 번 감싸 쥐고 자연 건조해요.', minutes: 5 },
    ],
    tip: '자기 전에 머리를 정수리 위로 느슨하게 묶어 두면 다음 날이 쉬워요',
    caution: '물을 너무 많이 뿌리면 오히려 컬이 더 처질 수 있어요.',
  },
  {
    id: 'deep',
    title: '주 1회 딥 컨디셔닝',
    category: 'intensive',
    minutes: 30,
    frequency: '주 1회',
    difficulty: 2,
    ingredients: [
      { type: 'cleanser', amount: '동전 크기' },
      { type: 'deep', amount: '손바닥 가득' },
      { type: 'leaveIn', amount: '동전 크기' },
    ],
    tools: ['comb', 'towel'],
    steps: [
      { text: '클렌저로 두피를 가볍게 씻어요.' },
      { text: '물기를 가볍게 짜고 딥 컨디셔너를 네 구역으로 나눠 발라요.' },
      { text: '넓은 빗으로 한 번 쓸어 고루 퍼지게 해요.' },
      { text: '샤워 캡을 쓰고 기다려요.', minutes: 15 },
      { text: '미지근한 물로 충분히 헹궈요.' },
      { text: '리브인을 바르고 타월로 감싸 쥐어요.', minutes: 10 },
    ],
    tip: '샤워 캡 위에 따뜻한 수건을 얹으면 더 잘 스며들어요',
    caution: '단백질 마스크는 너무 자주 쓰면 뻣뻣해질 수 있어요. 주 1회면 충분해요.',
  },
  {
    id: 'transition',
    title: '자라는 중 구간 케어',
    category: 'intensive',
    minutes: 20,
    frequency: '워시데이마다',
    difficulty: 3,
    ingredients: [
      { type: 'conditioner', amount: '손바닥 가득' },
      { type: 'leaveIn', amount: '동전 두 개' },
      { type: 'cream', amount: '동전 크기' },
    ],
    tools: ['comb', 'scrunchie'],
    steps: [
      { text: '뿌리 쪽 곱슬과 펴진 끝을 손으로 나눠 잡아요.' },
      { text: '경계선에 컨디셔너를 넉넉히 발라 미끄럽게 해요.', minutes: 3 },
      { text: '빗은 끝에서부터 짧게 쓰고, 경계는 손가락으로 풀어요.' },
      { text: '펴진 구간에만 컬 크림을 발라 가볍게 꼬아 줘요.' },
      { text: '스크런치로 느슨하게 묶어 모양을 잡아요.' },
    ],
    tip: '펴진 끝을 조금씩 다듬을수록 뿌리 컬이 더 잘 살아나요',
    caution: '펴진 구간과 뿌리 경계는 당기지 않아요. 가장 잘 끊기는 곳이에요.',
  },
  {
    id: 'winter',
    title: '겨울 보습 워시데이',
    category: 'seasonal',
    minutes: 45,
    frequency: '겨울 동안 주 1–2회',
    difficulty: 2,
    ingredients: [
      { type: 'cleanser', amount: '콩알 크기' },
      { type: 'conditioner', amount: '손바닥 가득' },
      { type: 'leaveIn', amount: '동전 두 개' },
      { type: 'oil', amount: '두세 방울' },
    ],
    tools: ['comb', 'towel', 'scrunchie'],
    steps: [
      { text: '미지근한 물로 두피만 씻어요.' },
      { text: '컨디셔너를 바르고 기다려요.', minutes: 5 },
      { text: '헹굴 때 컨디셔너를 조금 남겨 둬요.' },
      { text: '리브인을 평소보다 넉넉히 발라요.' },
      { text: '끝에 오일 두세 방울로 마무리해요.' },
      { text: '자기 전 스크런치로 느슨하게 묶어요.' },
    ],
    tip: '실내가 건조하면 자는 동안 가습기를 가까이 둬요',
    caution: '뜨거운 물은 컬의 수분을 더 빼앗아요.',
  },
  {
    id: 'monsoon',
    title: '장마철 부스스 잡기',
    category: 'seasonal',
    minutes: 25,
    frequency: '장마철 감는 날',
    difficulty: 2,
    ingredients: [
      { type: 'cleanser', amount: '동전 크기' },
      { type: 'conditioner', amount: '손바닥 가득' },
      { type: 'gel', amount: '손바닥 가득' },
    ],
    tools: ['towel', 'scrunchie'],
    steps: [
      { text: '클렌저로 두피를 씻고 컨디셔너로 엉킨 곳을 풀어요.', minutes: 3 },
      { text: '물기가 뚝뚝 떨어질 때 젤을 넉넉히 발라요.' },
      { text: '손바닥을 오목하게 모아 아래에서 위로 쥐어요.' },
      { text: '타월로 살짝만 눌러 물기를 빼요.', minutes: 5 },
      { text: '완전히 마르면 굳은 젤을 손으로 부숴 풀어요.' },
    ],
    tip: '젤 막이 습기를 막아 줘요. 다 마를 때까지 만지지 않는 게 핵심이에요',
    caution: '덜 마른 채로 나가면 부스스함이 더 심해질 수 있어요.',
  },
]

export function recipeById(id: string): Recipe | undefined {
  return RECIPES.find((r) => r.id === id)
}

/** Growing out gets the transition recipe; otherwise balanced hair starts with the basic wash day. */
export function recommendedRecipe(c: CardData): Recipe {
  const id = c.tags.includes('growing') ? 'transition' : c.balance === 'balanced' ? 'washday' : 'deep'
  return recipeById(id)!
}

/** The list for a result: recommendation first, then the rest in library order, filtered by category. */
export function recipesFor(c: CardData, filter: RecipeFilter): Recipe[] {
  const top = recommendedRecipe(c)
  const ordered = [top, ...RECIPES.filter((r) => r !== top)]
  return filter === 'all' ? ordered : ordered.filter((r) => r.category === filter)
}
