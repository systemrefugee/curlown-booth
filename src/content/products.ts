// The product shortlist: fictional brands and products, no prices, ranks, or
// ratings. Each product says which results it fits and why; the list shows only
// the candidates that fit, in catalog order (not a ranking).
import type { CardData } from '../diagnosis/types.ts'
import { hairPhrase } from './copy.ts'
import type { Token } from './palette.ts'

/** Ingredient types named by recipes; each opens a category (and texture) of the shortlist. */
export type ProductType = 'cleanser' | 'conditioner' | 'deep' | 'leaveIn' | 'cream' | 'gel' | 'oil'

export const PRODUCT_TYPES: ProductType[] = ['cleanser', 'conditioner', 'deep', 'leaveIn', 'cream', 'gel', 'oil']

export const productTypeLabel: Record<ProductType, string> = {
  cleanser: '저자극 클렌저',
  conditioner: '컨디셔너',
  deep: '딥 컨디셔너',
  leaveIn: '리브인',
  cream: '컬 크림',
  gel: '젤',
  oil: '오일',
}

export type ProductCategory = 'cleanse' | 'conditioner' | 'leaveIn' | 'styler'
export const CATEGORIES: ProductCategory[] = ['cleanse', 'conditioner', 'leaveIn', 'styler']
export const categoryLabel: Record<ProductCategory, string> = {
  cleanse: '세정',
  conditioner: '컨디셔너',
  leaveIn: '리브인',
  styler: '스타일러',
}

export type Texture = '젤' | '크림' | '로션' | '폼' | '오일' | '마스크' | '미스트'
export type Weight = '가벼움' | '보통' | '묵직함'
export type PriceBand = '낮음' | '보통' | '높음'
export type Silicone = 'none' | 'soluble' | 'insoluble'

export const WEIGHTS: Weight[] = ['가벼움', '보통', '묵직함']
export const PRICES: PriceBand[] = ['낮음', '보통', '높음']
export const siliconeLabel: Record<Silicone, string> = {
  none: '실리콘 없음',
  soluble: '수용성 실리콘',
  insoluble: '비수용성 실리콘',
}

export interface Product {
  id: string
  category: ProductCategory
  brand: string
  name: string
  texture: Texture
  weight: Weight
  price: PriceBand
  silicone: Silicone
  /** Fact tags beyond silicone, e.g. 설페이트 없음. */
  facts: string[]
  tone: Token
  confidence: '낮음' | '보통' | '높음'
  fits: (c: CardData) => boolean
  reason: (hair: string) => string
  /** How to use it, for the 제품 정보 sheet. */
  use: string
}

const always = () => true
const fineOrMedium = (c: CardData) => c.thickness <= 2
const needsMoisture = (c: CardData) => c.balance === 'moisture' || c.balance === 'both'
const needsProtein = (c: CardData) => c.balance === 'protein' || c.balance === 'both'

export const PRODUCTS: Product[] = [
  {
    id: 'p-cleanse-1',
    category: 'cleanse',
    brand: '결결상회',
    name: '순한 컬 샴푸',
    texture: '젤',
    weight: '가벼움',
    price: '보통',
    silicone: 'none',
    facts: ['설페이트 없음'],
    tone: 'sky',
    confidence: '보통',
    fits: always,
    reason: () => '두피는 개운하게 씻고 컬의 수분은 덜 빼앗아요.',
    use: '두피에만 동전 크기를 묻혀 손끝으로 문지르고, 길이는 흘러내리는 거품으로 충분해요.',
  },
  {
    id: 'p-cleanse-2',
    category: 'cleanse',
    brand: '느린물결',
    name: '컨디셔닝 클렌저',
    texture: '크림',
    weight: '보통',
    price: '낮음',
    silicone: 'none',
    facts: ['설페이트 없음', '거품 적음'],
    tone: 'pink',
    confidence: '보통',
    fits: (c) => needsMoisture(c) || c.density === 3,
    reason: (hair) => `${hair}에는 거품이 적은 클렌저가 건조함을 덜어 줘요.`,
    use: '두피를 손끝으로 오래 문질러 주세요. 거품이 적어도 씻기는 힘은 있어요.',
  },
  {
    id: 'p-cleanse-3',
    category: 'cleanse',
    brand: '동그라미 헤어',
    name: '리셋 딥 클렌징 샴푸',
    texture: '젤',
    weight: '가벼움',
    price: '보통',
    silicone: 'none',
    facts: ['설페이트 포함', '한 달 1–2회'],
    tone: 'mustard',
    confidence: '높음',
    fits: (c) => c.porosity === 'low' || c.balance === 'balanced',
    reason: () => '젤과 크림이 쌓였을 때 한 달에 한두 번 리셋하기 좋아요.',
    use: '매일 쓰지 말고, 머리가 무겁고 컬이 처지는 날에만 써 주세요.',
  },
  {
    id: 'p-cleanse-4',
    category: 'cleanse',
    brand: '소복소복',
    name: '두피 밸런스 샴푸',
    texture: '젤',
    weight: '가벼움',
    price: '낮음',
    silicone: 'none',
    facts: ['설페이트 없음', '향 없음'],
    tone: 'sage',
    confidence: '보통',
    fits: (c) => c.scalpAlert || needsProtein(c),
    reason: () => '향이 없고 자극이 적어 두피가 예민한 날 쓰기 편해요.',
    use: '미지근한 물로 충분히 적신 뒤 두피에만 발라 주세요.',
  },
  {
    id: 'p-cond-1',
    category: 'conditioner',
    brand: '오후세시',
    name: '가벼운 컨디셔너',
    texture: '로션',
    weight: '가벼움',
    price: '보통',
    silicone: 'none',
    facts: ['글리세린 포함'],
    tone: 'lilac',
    confidence: '보통',
    fits: fineOrMedium,
    reason: (hair) => `${hair}에는 무겁지 않아서 컬이 덜 눌려요.`,
    use: '끝부분부터 손바닥 가득 바르고 3분 뒤 헹궈요.',
  },
  {
    id: 'p-cond-2',
    category: 'conditioner',
    brand: '몽글몽글랩',
    name: '수분 컨디셔너',
    texture: '크림',
    weight: '보통',
    price: '보통',
    silicone: 'soluble',
    facts: ['글리세린 포함', '미끄러움 넉넉'],
    tone: 'sky',
    confidence: '보통',
    fits: (c) => needsMoisture(c) || c.balance === 'balanced',
    reason: () => '미끄러움이 넉넉해서 엉킨 곳을 손가락으로 풀기 쉬워요.',
    use: '듬뿍 바른 채 넓은 빗으로 엉킨 곳을 풀고, 조금 남겨 헹궈도 괜찮아요.',
  },
  {
    id: 'p-cond-3',
    category: 'conditioner',
    brand: '결결상회',
    name: '단백질 헤어 마스크',
    texture: '마스크',
    weight: '묵직함',
    price: '높음',
    silicone: 'none',
    facts: ['단백질 포함', '주 1회'],
    tone: 'pink',
    confidence: '보통',
    fits: (c) => needsProtein(c) || c.damage === 'high',
    reason: () => '젖었을 때 말랑하다면 컬의 탄력을 도와줄 수 있어요.',
    use: '샴푸 후 물기를 짜고 바른 뒤 샤워 캡을 쓰고 15분 기다려요.',
  },
  {
    id: 'p-cond-4',
    category: 'conditioner',
    brand: '느린물결',
    name: '수분 헤어 마스크',
    texture: '마스크',
    weight: '묵직함',
    price: '보통',
    silicone: 'none',
    facts: ['글리세린 포함', '주 1회'],
    tone: 'sage',
    confidence: '보통',
    fits: always,
    reason: () => '푸석한 날 수분을 먼저 채워 줘요.',
    use: '구간을 나눠 바르고 15분 뒤 미지근한 물로 헹궈요.',
  },
  {
    id: 'p-cond-5',
    category: 'conditioner',
    brand: '동그라미 헤어',
    name: '데일리 컨디셔너',
    texture: '크림',
    weight: '보통',
    price: '낮음',
    silicone: 'insoluble',
    facts: ['엉킴 완화'],
    tone: 'oat',
    confidence: '보통',
    fits: (c) => c.thickness === 3 || c.density === 3,
    reason: () => '숱이 많을 때 엉킴을 줄이는 데 도움이 될 수 있어요. 대신 가끔 딥 클렌징이 필요해요.',
    use: '길이에만 바르고 충분히 헹궈 주세요.',
  },
  {
    id: 'p-leave-1',
    category: 'leaveIn',
    brand: '소복소복',
    name: '가벼운 리브인 로션',
    texture: '로션',
    weight: '가벼움',
    price: '보통',
    silicone: 'none',
    facts: ['글리세린 포함'],
    tone: 'mustard',
    confidence: '보통',
    fits: (c) => fineOrMedium(c) || c.porosity === 'low',
    reason: (hair) => `${hair}에는 묽은 로션이 뿌리를 덜 무겁게 해요.`,
    use: '물기가 뚝뚝 떨어질 때 동전 크기를 손바닥에 펴서 쥐어 주세요.',
  },
  {
    id: 'p-leave-2',
    category: 'leaveIn',
    brand: '몽글몽글랩',
    name: '촉촉 리브인 크림',
    texture: '크림',
    weight: '보통',
    price: '보통',
    silicone: 'none',
    facts: ['글리세린 포함', '시어버터 소량'],
    tone: 'pink',
    confidence: '보통',
    fits: (c) => needsMoisture(c) || c.porosity === 'high' || c.thickness === 3,
    reason: () => '헹구지 않는 수분이 컬을 오래 붙잡아 줘요.',
    use: '끝부분부터 바르고, 뿌리 쪽은 손에 남은 양으로 충분해요.',
  },
  {
    id: 'p-leave-3',
    category: 'leaveIn',
    brand: '오후세시',
    name: '리브인 미스트',
    texture: '미스트',
    weight: '가벼움',
    price: '낮음',
    silicone: 'none',
    facts: ['리프레시용'],
    tone: 'sky',
    confidence: '낮음',
    fits: always,
    reason: () => '다음 날 리프레시에 뿌리기 좋아요.',
    use: '겉머리에 몇 번 뿌리고 처진 컬만 쥐어 주세요.',
  },
  {
    id: 'p-leave-4',
    category: 'leaveIn',
    brand: '결결상회',
    name: '단백질 리브인',
    texture: '로션',
    weight: '가벼움',
    price: '높음',
    silicone: 'soluble',
    facts: ['단백질 포함'],
    tone: 'lilac',
    confidence: '보통',
    fits: needsProtein,
    reason: () => '가볍게 탄력을 더하고 싶을 때 쓰기 좋아요.',
    use: '워시데이에 리브인 대신 바르고, 매일 쓰진 않아도 돼요.',
  },
  {
    id: 'p-style-1',
    category: 'styler',
    brand: '동그라미 헤어',
    name: '탄탄 컬 젤',
    texture: '젤',
    weight: '보통',
    price: '보통',
    silicone: 'none',
    facts: ['캐스트 단단함'],
    tone: 'sage',
    confidence: '높음',
    fits: always,
    reason: (hair) => `${hair}에는 잡아 주는 힘이 있어서 모양이 오래가요.`,
    use: '물기가 뚝뚝 떨어질 때 손바닥 반만큼 얹고 아래에서 위로 쥐어요.',
  },
  {
    id: 'p-style-2',
    category: 'styler',
    brand: '느린물결',
    name: '부드러운 컬 젤',
    texture: '젤',
    weight: '가벼움',
    price: '낮음',
    silicone: 'none',
    facts: ['캐스트 약함'],
    tone: 'sky',
    confidence: '보통',
    fits: (c) => fineOrMedium(c) || c.curl === 'W',
    reason: () => '힘이 순해서 모양만 살짝 잡고 싶은 날에 맞아요.',
    use: '리브인 위에 얇게 덮듯이 발라 주세요.',
  },
  {
    id: 'p-style-3',
    category: 'styler',
    brand: '몽글몽글랩',
    name: '컬 크림',
    texture: '크림',
    weight: '보통',
    price: '보통',
    silicone: 'soluble',
    facts: ['글리세린 포함'],
    tone: 'pink',
    confidence: '보통',
    fits: (c) => c.thickness >= 2,
    reason: () => '수분을 채우면서 컬 덩어리를 모아 줘요.',
    use: '동전 크기를 손바닥에 펴서 컬 덩어리마다 쓸어내려요.',
  },
  {
    id: 'p-style-4',
    category: 'styler',
    brand: '오후세시',
    name: '컬 무스',
    texture: '폼',
    weight: '가벼움',
    price: '보통',
    silicone: 'none',
    facts: ['볼륨'],
    tone: 'lilac',
    confidence: '보통',
    fits: (c) => c.thickness === 1 || c.curl === 'W' || c.porosity === 'low',
    reason: () => '볼륨을 살리면서 가볍게 잡아요.',
    use: '거품을 손바닥 가득 내서 뿌리부터 쥐어 올려요.',
  },
  {
    id: 'p-style-5',
    category: 'styler',
    brand: '소복소복',
    name: '마무리 오일',
    texture: '오일',
    weight: '가벼움',
    price: '높음',
    silicone: 'insoluble',
    facts: ['두세 방울'],
    tone: 'mustard',
    confidence: '보통',
    fits: always,
    reason: () => '마지막 몇 방울로 수분이 날아가는 걸 늦출 수 있어요.',
    use: '다 마른 뒤 손바닥에 두세 방울을 펴서 굳은 젤을 부수며 발라요.',
  },
]

export interface ProductFilters {
  price: PriceBand | null
  texture: Texture | null
  weight: Weight | null
  siliconeFree: boolean
}

export const noFilters: ProductFilters = { price: null, texture: null, weight: null, siliconeFree: false }

/** Products in a category that fit the result, in catalog order. */
export function candidates(c: CardData, category: ProductCategory): Product[] {
  return PRODUCTS.filter((p) => p.category === category && p.fits(c))
}

export function filterProducts(list: Product[], f: ProductFilters): Product[] {
  return list.filter(
    (p) =>
      (f.price === null || p.price === f.price) &&
      (f.texture === null || p.texture === f.texture) &&
      (f.weight === null || p.weight === f.weight) &&
      (!f.siliconeFree || p.silicone === 'none'),
  )
}

export function texturesIn(category: ProductCategory): Texture[] {
  return [...new Set(PRODUCTS.filter((p) => p.category === category).map((p) => p.texture))]
}

/** Where a recipe ingredient chip lands in the shortlist. */
export function ingredientTarget(type: ProductType): { category: ProductCategory; texture: Texture | null } {
  const map: Record<ProductType, { category: ProductCategory; texture: Texture | null }> = {
    cleanser: { category: 'cleanse', texture: null },
    conditioner: { category: 'conditioner', texture: null },
    deep: { category: 'conditioner', texture: '마스크' },
    leaveIn: { category: 'leaveIn', texture: null },
    cream: { category: 'styler', texture: '크림' },
    gel: { category: 'styler', texture: '젤' },
    oil: { category: 'styler', texture: '오일' },
  }
  return map[type]
}

/** Home's three: the first fitting conditioner, leave-in, and styler. */
export function productsFor(c: CardData): Product[] {
  return (['conditioner', 'leaveIn', 'styler'] as const).map((cat) => candidates(c, cat)[0])
}

export const productReason = (p: Product, c: CardData) => p.reason(hairPhrase(c))

export function productById(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id)
}
