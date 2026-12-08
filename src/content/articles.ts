// The 읽을거리 magazine: article data only. Tags decide what the 내 타입에게
// toggle keeps; size shapes the magazine grid; recipeId is the closing card.
import type { CardData } from '../diagnosis/types.ts'
import type { Token } from './palette.ts'

export type ArticleCategory = 'intro' | 'transition' | 'ingredients' | 'styling' | 'tools'
export type ArticleFilter = 'all' | ArticleCategory
export type ArticleTag =
  | 'growing'
  | 'treated'
  | 'wave'
  | 'curl'
  | 'coil'
  | 'unknown'
  | 'moisture'
  | 'protein'
  | 'lowPorosity'
  | 'highPorosity'

export type Block = { kind: 'p'; text: string } | { kind: 'quote'; text: string }

export interface Article {
  id: string
  category: ArticleCategory
  title: string
  dek: string
  minutes: number
  tags: ArticleTag[]
  size: 'wide' | 'tall' | 'small'
  tone: Token
  /** Supplied art for the header; others show a labeled illustration slot. */
  art?: 'brewing'
  body: Block[]
  recipeId: string
}

const p = (text: string): Block => ({ kind: 'p', text })
const quote = (text: string): Block => ({ kind: 'quote', text })

export const COVER_ID = 'article-order'

export const ARTICLES: Article[] = [
  {
    id: 'article-order',
    category: 'intro',
    title: '비밀 레시피는 없어요, 순서가 있을 뿐이에요',
    dek: '곱슬 케어가 어렵게 느껴진다면, 제품보다 순서를 먼저 바꿔 봐요.',
    minutes: 3,
    tags: ['unknown', 'treated', 'growing'],
    size: 'wide',
    tone: 'pink',
    art: 'brewing',
    recipeId: 'washday',
    body: [
      p('컬을 살리는 비밀 제품을 찾느라 서랍이 가득 찼다면, 잠깐 멈춰도 괜찮아요. 같은 제품도 언제, 어떤 순서로 바르느냐에 따라 전혀 다른 머리가 나와요.'),
      p('기본 순서는 단순해요. 두피만 씻고, 컨디셔너로 엉킨 곳을 풀고, 물기가 뚝뚝 떨어질 때 리브인과 젤을 차례로 얹어요. 그다음은 다 마를 때까지 손대지 않는 거예요.'),
      quote('좋은 컬은 비싼 병보다 기다리는 마음에서 시작돼요.'),
      p('처음 몇 번은 결과가 들쭉날쭉할 수 있어요. 매번 무엇을 얼마나 썼는지 적어 두면, 몇 주 뒤엔 내 머리만의 레시피가 생겨요.'),
    ],
  },
  {
    id: 'article-growing',
    category: 'transition',
    title: '자라는 중인 머리를 대하는 법',
    dek: '뿌리는 곱슬, 끝은 생머리. 두 결이 함께 있는 시기를 편하게 보내는 법이에요.',
    minutes: 6,
    tags: ['growing', 'treated'],
    size: 'wide',
    tone: 'sky',
    recipeId: 'transition',
    body: [
      p('매직을 그만두고 몇 달이 지나면 뿌리에서 낯선 컬이 올라와요. 반가우면서도, 펴진 끝과 섞여 어색해 보이는 게 자연스러워요.'),
      p('이 시기엔 두 구간을 다르게 대해요. 뿌리 쪽 컬은 수분과 젤로 모양을 잡아 주고, 펴진 끝은 가볍게 꼬거나 묶어서 경계가 덜 보이게 해요.'),
      quote('지금의 어색함은 내 컬이 돌아오는 중이라는 신호예요.'),
      p('경계선은 가장 약한 곳이라 당기거나 열을 주면 쉽게 끊겨요. 빗질은 끝에서부터 짧게, 경계는 손가락으로 풀어 주세요.'),
      p('언제 자를지는 정답이 없어요. 거울 속 내 모습이 편해지는 길이를 기준으로 조금씩 다듬어도 충분해요.'),
    ],
  },
  {
    id: 'article-chop',
    category: 'transition',
    title: '스몰 찹 vs 빅 찹, 언제 자를까',
    dek: '펴진 부분을 한 번에 자를까, 조금씩 자를까. 두 방법을 나란히 놓고 봐요.',
    minutes: 5,
    tags: ['growing', 'treated'],
    size: 'tall',
    tone: 'lilac',
    recipeId: 'transition',
    body: [
      p('빅 찹은 펴진 부분을 한 번에 잘라 내는 방법이에요. 짧아지는 대신 바로 내 컬만 남아서 관리가 단순해져요.'),
      p('스몰 찹은 몇 달에 걸쳐 조금씩 다듬는 방법이에요. 길이를 지키면서 천천히 익숙해질 수 있지만, 두 결을 함께 돌보는 시간이 길어져요.'),
      quote('자르는 날은 달력이 아니라 마음이 정해요.'),
      p('뿌리 컬이 5센티미터쯤 자라면 어떤 방법이든 고르기 쉬워져요. 미용실에 갈 땐 젖은 컬을 당겨 자르지 않는 곳인지 먼저 물어보세요.'),
    ],
  },
  {
    id: 'article-boundary',
    category: 'transition',
    title: '매직 졸업 중, 경계선은 언제 자를까요?',
    dek: '경계선이 자꾸 끊긴다면 다듬을 때가 됐다는 뜻일 수 있어요.',
    minutes: 4,
    tags: ['growing', 'treated'],
    size: 'small',
    tone: 'pink',
    recipeId: 'transition',
    body: [
      p('경계선은 곱슬과 펴진 결이 만나는 곳이라 꺾이기 쉬워요. 빗에 끊긴 머리카락이 자주 보인다면 그 구간이 지쳤다는 신호예요.'),
      p('한 번에 많이 자르기 부담스럽다면 경계선 바로 아래까지만 정리해도 끊김이 줄어들 수 있어요.'),
      quote('경계선을 지키는 가장 쉬운 방법은 덜 당기는 거예요.'),
      p('잘라 낸 뒤 몇 주는 컬이 가벼워져서 모양이 달라 보일 수 있어요. 젤 양을 조금 늘리면 금방 자리를 잡아요.'),
    ],
  },
  {
    id: 'article-sulfate',
    category: 'ingredients',
    title: '설페이트프리가 다 순한 건 아니에요',
    dek: '라벨 한 줄보다 성분표 전체를 보는 연습을 해 봐요.',
    minutes: 4,
    tags: ['lowPorosity', 'moisture', 'unknown'],
    size: 'wide',
    tone: 'mustard',
    recipeId: 'washday',
    body: [
      p('설페이트프리는 강한 세정 성분 몇 가지가 빠졌다는 뜻이에요. 대신 들어간 다른 세정 성분이 여전히 강할 수도 있어요.'),
      p('성분표 앞쪽에 세정 성분이 여러 개 있거나, 감은 뒤 머리가 뽀득하게 마른다면 내 머리에는 센 편일 수 있어요.'),
      quote('순한지 아닌지는 라벨이 아니라 감은 뒤의 머리가 알려 줘요.'),
      p('반대로 젤과 크림을 매일 쓴다면 가끔은 세정력이 있는 샴푸가 필요해요. 한 달에 한두 번 리셋하는 날을 정해 두면 편해요.'),
    ],
  },
  {
    id: 'article-comb',
    category: 'tools',
    title: '빗은 언제 쓰나요',
    dek: '마른 컬을 빗으면 부스스해져요. 빗이 필요한 순간은 따로 있어요.',
    minutes: 3,
    tags: ['curl', 'coil', 'wave'],
    size: 'tall',
    tone: 'sky',
    recipeId: 'washday',
    body: [
      p('컬은 마른 상태에서 빗는 순간 모양이 흩어져요. 그래서 곱슬 케어에서 빗은 대부분 젖은 머리, 그것도 컨디셔너가 발린 상태에서만 등장해요.'),
      p('살이 넓은 빗으로 끝에서부터 짧게 풀고, 점점 위로 올라가요. 뿌리부터 한 번에 내리면 엉킨 곳이 끊기기 쉬워요.'),
      quote('빗은 컬을 만드는 도구가 아니라 엉킴을 푸는 도구예요.'),
      p('마른 날엔 손가락으로 컬 덩어리를 살짝 나누는 정도면 충분해요. 볼륨이 필요할 땐 뿌리만 손끝으로 털어 주세요.'),
    ],
  },
  {
    id: 'article-check',
    category: 'intro',
    title: '곱슬일까, 손상일까? 내 머리 구분법',
    dek: '부스스함이 다 곱슬은 아니에요. 몇 가지로 나눠 봐요.',
    minutes: 3,
    tags: ['unknown', 'treated'],
    size: 'small',
    tone: 'oat',
    recipeId: 'deep',
    body: [
      p('젖었을 때 일정한 S자나 고리가 보인다면 곱슬일 가능성이 커요. 반대로 젖어도 결이 제각각이고 끝이 갈라져 있다면 손상이 섞여 있을 수 있어요.'),
      p('구분이 어렵다면 뿌리 쪽 새로 난 머리를 먼저 보세요. 시술을 거치지 않은 뿌리는 내 원래 결을 가장 정직하게 보여 줘요.'),
      quote('뿌리는 내 머리의 원래 모습을 기억하고 있어요.'),
      p('손상이 섞였다면 수분과 단백질을 번갈아 채우며 몇 주를 지켜보세요. 그사이 컬이 또렷해진다면 곱슬이 숨어 있었던 거예요.'),
    ],
  },
  {
    id: 'article-afternoon',
    category: 'styling',
    title: '오후만 되면 컬이 풀리는 이유',
    dek: '아침엔 괜찮았는데 오후엔 처진다면 수분과 무게를 살펴봐요.',
    minutes: 3,
    tags: ['wave', 'curl', 'highPorosity'],
    size: 'small',
    tone: 'lilac',
    recipeId: 'monsoon',
    body: [
      p('컬이 오후에 풀리는 가장 흔한 이유는 무게예요. 크림이나 오일을 많이 쓰면 시간이 갈수록 컬이 아래로 늘어져요.'),
      p('다공성이 높은 머리는 습한 공기를 빨리 머금어 부풀기도 해요. 이럴 땐 젤로 겉을 한 번 감싸 주면 오래가요.'),
      quote('오래가는 컬은 가볍게 시작해서 단단하게 마무리해요.'),
      p('오후에 다시 살리고 싶다면 손바닥에 물을 조금 묻혀 처진 컬만 쥐어 주세요. 다시 바르는 것보다 덜 무거워요.'),
    ],
  },
  {
    id: 'article-cast',
    category: 'styling',
    title: '젤 캐스트, 부숴야 완성이에요',
    dek: '바삭하게 굳은 젤은 실패가 아니라 중간 단계예요.',
    minutes: 3,
    tags: ['curl', 'coil'],
    size: 'wide',
    tone: 'pink',
    recipeId: 'monsoon',
    body: [
      p('젤을 바르고 마르면 머리가 딱딱하게 굳어요. 이 막을 캐스트라고 부르는데, 컬 모양을 붙잡아 주는 역할을 해요.'),
      p('완전히 마른 뒤 손바닥에 오일 한 방울을 펴고 컬을 아래에서 위로 쥐어 부숴 주세요. 굳은 막이 풀리면서 부드러운 컬만 남아요.'),
      quote('덜 마른 채로 부수면 부스스함만 남아요. 기다림이 반이에요.'),
      p('캐스트가 너무 딱딱하다면 젤을 조금 줄이거나, 리브인을 먼저 바르고 젤을 얹어 보세요.'),
    ],
  },
  {
    id: 'article-half',
    category: 'transition',
    title: '반은 펴지고 반은 컬, 반반 머리 다루는 법',
    dek: '두 결을 한 번에 같은 방법으로 다루지 않는 게 요령이에요.',
    minutes: 5,
    tags: ['growing'],
    size: 'small',
    tone: 'sage',
    recipeId: 'transition',
    body: [
      p('반반 머리는 뿌리는 수분을, 끝은 무게를 원해요. 같은 크림을 같은 양으로 바르면 한쪽은 처지고 한쪽은 부스스해지기 쉬워요.'),
      p('뿌리 쪽엔 가벼운 리브인과 젤을, 펴진 끝엔 크림을 조금 더 얹어 가볍게 꼬아 보세요. 마르면 꼬임이 풀리며 컬과 비슷한 결이 생겨요.'),
      quote('같은 머리 안에도 다른 레시피가 필요할 수 있어요.'),
      p('자기 전엔 정수리 위로 느슨하게 묶어 두면 다음 날 두 결의 차이가 덜 보여요.'),
    ],
  },
  {
    id: 'article-towel',
    category: 'tools',
    title: '마이크로파이버 타월이 다른 이유',
    dek: '수건만 바꿔도 부스스함이 줄어들 수 있어요.',
    minutes: 3,
    tags: ['wave', 'curl', 'coil', 'highPorosity'],
    size: 'small',
    tone: 'sage',
    recipeId: 'washday',
    body: [
      p('일반 수건은 올이 거칠어서 젖은 머리카락 겉을 일으켜 세워요. 그게 마른 뒤 부스스함으로 남아요.'),
      p('마이크로파이버 타월은 올이 가늘고 매끈해서 물기만 가볍게 가져가요. 문지르지 말고 아래에서 위로 감싸 쥐는 게 핵심이에요.'),
      quote('머리는 닦는 게 아니라 눌러서 말리는 거예요.'),
      p('타월이 없다면 면 티셔츠도 좋은 대안이에요. 쓰던 것으로 오늘 바로 시작할 수 있어요.'),
    ],
  },
  {
    id: 'article-protein',
    category: 'ingredients',
    title: '단백질, 많을수록 좋을까요?',
    dek: '탄력이 부족할 땐 도움이 되지만, 너무 많으면 뻣뻣해질 수 있어요.',
    minutes: 4,
    tags: ['protein', 'treated'],
    size: 'small',
    tone: 'mustard',
    recipeId: 'deep',
    body: [
      p('젖은 머리를 당겼을 때 고무줄처럼 늘어나다 끊긴다면 단백질이 부족하다는 신호일 수 있어요. 이럴 땐 단백질 마스크가 탄력을 도와줘요.'),
      p('반대로 머리가 뻣뻣하고 바스락거린다면 이미 충분하다는 뜻일 수 있어요. 그땐 수분 위주로 돌아가 주세요.'),
      quote('단백질은 매일 먹는 밥보다 가끔 챙기는 영양제에 가까워요.'),
      p('처음엔 주 1회로 시작해서 머리의 반응을 보며 간격을 조절해 보세요.'),
    ],
  },
]

export const categoryLabel: Record<ArticleCategory, string> = {
  intro: '입문',
  transition: '전환기·chop',
  ingredients: '성분 읽기',
  styling: '스타일링',
  tools: '도구',
}

export function articleById(id: string): Article | undefined {
  return ARTICLES.find((a) => a.id === id)
}

function hasTag(c: CardData, tag: ArticleTag): boolean {
  switch (tag) {
    case 'growing':
      return c.tags.includes('growing')
    case 'treated':
      return c.treatment !== null
    case 'wave':
      return c.curl === 'W'
    case 'curl':
      return c.curl === 'C'
    case 'coil':
      return c.curl === 'S'
    case 'unknown':
      return c.curl === '?'
    case 'moisture':
      return c.balance === 'moisture' || c.balance === 'both'
    case 'protein':
      return c.balance === 'protein' || c.balance === 'both'
    case 'lowPorosity':
      return c.porosity === 'low'
    case 'highPorosity':
      return c.porosity === 'high'
  }
}

/**
 * 하루 한 편: one article a day, the cover first. The day is counted from a
 * fixed date, so everyone reads the same piece on the same day.
 */
export function todayArticle(today: string): Article {
  const order = [articleById(COVER_ID)!, ...ARTICLES.filter((a) => a.id !== COVER_ID)]
  const day = Math.floor(Date.parse(`${today}T00:00:00Z`) / 86_400_000)
  return order[((day % order.length) + order.length) % order.length]
}

/** 지난 글: everything but today's piece, by category, optionally only what fits the result. */
export function articlesFor(c: CardData | null, filter: ArticleFilter, mine: boolean, todayId: string = COVER_ID): Article[] {
  return ARTICLES.filter(
    (a) =>
      a.id !== todayId &&
      (filter === 'all' || a.category === filter) &&
      (!mine || !c || a.tags.some((t) => hasTag(c, t))),
  )
}

/** The text card that follows the featured article on home once a result exists. */
export function articleFor(c: CardData): Article {
  return articleById(c.tags.includes('growing') ? 'article-half' : 'article-afternoon')!
}
