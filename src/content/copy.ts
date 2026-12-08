// Every user-facing string lives here. Data and small template functions only.
import type { Balance, Level3 } from './palette.ts'
import type { Character, CharacterKey, HairLength } from '../character/character.ts'
import type { CardData, CardTag, CurlCode, HairType, Remains, Scale3, TreatmentWhen, VariantId } from '../diagnosis/types.ts'

export const brand = {
  name: '컬로운',
  tagline: 'your own curl recipe.',
  logoAlt: '컬로운',
}

export const splash = {
  status: '컬로운을 준비하고 있어요',
}

export const onboarding = {
  back: '이전',
  skip: '건너뛰기',
  steps: [
    {
      title: '숨어 있던 내 컬, 다시 만나 볼까요?',
      body: '몇 년 동안 펴 온 머리여도 괜찮아요. 새로 자라는 뿌리부터 천천히 알아 가요.',
      cta: '다음',
    },
    {
      title: '내 컬 타입부터 알아봐요',
      body: '질문에 하나씩 답하면 컬 타입 카드가 나와요. 정답은 없어요. 내 머리가 있을 뿐이에요.',
      cta: '다음',
    },
    {
      title: '요리책처럼 따라 하는 컬 케어',
      body: '재료와 순서가 적힌 레시피로 시작해요. 매일 같은 컬이 나오진 않아도, 매일 조금씩 친해질 거예요.',
      cta: '컬로운 시작하기',
    },
  ],
  counter: (n: number) => `${n} / 3`,
  progressText: (n: number) => `3단계 중 ${n}단계`,
}

export const tabs = {
  navLabel: '주 메뉴',
  home: '오늘',
  recipes: '레시피',
  reading: '읽을거리',
  my: '내 컬',
}

export const common = {
  startDiagnosis: '진단 시작하기',
  goHome: '홈으로 가기',
  save: (title: string) => `${title} 저장`,
  slotLabel: (tab: string) => `[새 캐릭터 일러스트] ${tab}`,
}

export const home = {
  before: {
    chip: '진단 전',
    title: '내 컬 레시피는 아직 백지예요',
    body: '몇 가지 질문으로 내 컬 타입부터 알아봐요. 결과는 언제든 다시 진단해서 바꿀 수 있어요.',
    readFirst: '진단 전에 읽어 보면 좋아요',
    recipes: '컬 레시피',
    recipesEmpty: '진단을 마치면 첫 레시피가 여기에 놓여요.',
    products: '제품 고르기',
    productsBody: '컬로운은 순위를 매기지 않아요. 내 컬에 맞는 이유가 있는 제품만 골라 보여 드려요.',
  },
  after: {
    banner: (code: string) => `내 컬 카드가 나왔어요. 오늘부터 ${code}에 맞춰 채워 둘게요.`,
    bannerClose: '알림 닫기',
    cardHeading: '내 컬 카드',
    viewCard: '내 컬 카드 보기',
    todayRecipe: '오늘의 레시피',
    today: {
      onDay: (care: string) => `오늘은 ${care}`,
      later: (when: string, care: string) => `${when}은 ${care}`,
      tomorrow: '내일',
      rest: '오늘은 쉬는 날이에요.',
      recipeLine: (title: string, minutes: number) => `${title} · ${minutes}분`,
      start: '요리 모드 시작',
      preview: '레시피 미리 보기',
      open: '레시피 보기',
    },
    /** 오늘의 레시피를 쪽지로 고르기: how the hair feels today → a recipe. */
    slips: {
      heading: '오늘 머리는 어때요?',
      items: [
        { feel: '감을 때가 됐어요', recipeId: 'washday' },
        { feel: '눌리고 처졌어요', recipeId: 'refresh' },
        { feel: '푸석하고 끊겨요', recipeId: 'deep' },
        { feel: '부스스해요', recipeId: 'monsoon' },
      ],
    },
  },
}

export const pages = {
  recipes: {
    title: '레시피',
    before: '진단을 마치면 첫 레시피가 여기에 놓여요.',
    caption: '레시피는 참고용이에요. 머리 상태를 보며 양과 시간을 조절해 주세요.',
  },
  reading: {
    title: '읽을거리',
    note: '첫 호를 편집하고 있어요. 곧 읽을 수 있어요.',
  },
  products: {
    title: '내 재료함',
    back: { recipes: '레시피로 돌아가기', my: '내 컬로 돌아가기', home: '오늘로 돌아가기', reading: '읽을거리로 돌아가기' },
  },
  my: {
    title: '내 컬',
    empty: '아직 만난 컬이 없어요. 진단을 마치면 내 컬 카드가 여기에 놓여요.',
    retake: '다시 진단하기',
  },
}

export const recipeUi = {
  filterGroup: '레시피 종류',
  filters: { all: '전체', washday: '워시데이', refresh: '리프레시', intensive: '집중 케어', seasonal: '계절' },
  recommended: '추천',
  emptyFilter: '이 종류의 레시피는 아직 쓰고 있어요.',
  number: (n: number) => String(n).padStart(2, '0'),
  slot: (title: string) => `[새 일러스트] ${title}`,
  slotShort: '[새 일러스트]',
  minutes: (m: number) => `${m}분`,
  meta: { time: '소요시간', frequency: '빈도', difficulty: '난이도' },
  difficulty: { 1: '쉬움', 2: '보통', 3: '어려움' } as Record<1 | 2 | 3, string>,
  back: '레시피 목록',
  sections: { ingredients: '재료', tools: '도구', steps: '순서', tip: '셰프의 팁', caution: '주의' },
  ingredientsHint: '재료를 누르면 맞는 제품을 볼 수 있어요.',
  ingredientLabel: (type: string, amount: string) => `${type} ${amount}, 쇼트리스트 보기`,
  timer: {
    start: (m: number) => `${m}분 타이머 시작`,
    running: (left: string) => `타이머 멈추기, ${left} 남음`,
    done: '다 됐어요',
    doneLabel: '타이머 끝, 다시 누르면 지워져요',
    finished: (m: number) => `${m}분 타이머가 끝났어요`,
  },
  cookingButton: '요리 모드',
  cooking: {
    dialog: '요리 모드',
    close: '요리 모드 끝내기',
    counter: (n: number, total: number) => `${n} / ${total}`,
    stepDone: '이 단계 끝냈어요',
    prev: '이전 단계',
    next: '다음 단계',
    finish: '완성',
    doneTitle: '오늘의 레시피 완성이에요',
    doneBody: '수고했어요. 다 마를 때까지 손대지 않는 게 마지막 재료예요.',
    backToRecipe: '레시피로 돌아가기',
  },
}

export const care = {
  section: '케어 일정',
  weekHeading: '이번 주 케어',
  views: { week: '주간', month: '스티커 수첩' },
  viewGroup: '보기 방식',
  today: '오늘',
  legend: '스티커 설명',
  setRoutine: '루틴 설정',
  emptyTitle: '아직 케어 일정이 없어요',
  emptyBody: '내 컬 카드에 맞춘 추천으로 한 번에 채울 수 있어요.',
  fill: '추천대로 채우기',
  rest: '이날은 쉬는 날이에요. 컬도 쉬어야 하니까요.',
  noCareToday: '오늘은 쉬는 날이에요. 컬도 쉬어야 하니까요.',
  todayCare: '오늘의 케어',
  done: '완료',
  moveOnce: '이번만 옮기기',
  moveTo: '어느 날로 옮길까요?',
  moved: '이번만 옮긴 일정',
  recorded: '기록한 케어',
  openRecipe: '레시피 열기',
  dayCell: (day: string, items: string[]) => (items.length ? `${day}, ${items.join(', ')}` : day),
  doneSuffix: '완료',
  monthTitle: (month: number) => `${month}월 스티커 수첩`,
  stickerCount: (n: number) => `스티커 ${n}장`,
  routine: {
    title: '루틴 설정',
    type: '케어 종류',
    days: '반복 요일',
    reminder: '알림 받기',
    time: '알림 시간',
    recipe: '연결할 레시피',
    save: '저장',
    remove: '이 루틴 지우기',
    preview: '잠금 화면 알림 미리 보기',
    needsDay: '요일을 하나 이상 골라 주세요',
  },
  recordPrompt: '완료로 기록할까요?',
  recordButton: '완료로 기록하기',
  recordedToday: (label: string) => `오늘 ${label}를 기록했어요`,
  addToSchedule: '일정에 추가',
  lock: {
    label: '잠금 화면 미리 보기',
    app: '컬로운',
    now: '지금',
    unlock: '알림을 누르면 레시피가 열려요',
    close: '잠금 화면 닫기',
  },
  sheetClose: '닫기',
}

export const reading = {
  cover: (day: string) => `오늘의 한 편 · ${day}`,
  issueLine: '컬로운 읽을거리',
  archive: '지난 글',
  filterGroup: '읽을거리 종류',
  all: '전체',
  forMyType: '내 타입에게',
  back: '읽을거리',
  related: '관련 레시피',
  minutes: (m: number) => `${m}분 읽기`,
  empty: '이 조건의 글은 다음 호에 실을게요.',
  readCover: '읽어 보기',
  slot: (title: string) => `[새 일러스트] ${title}`,
}

export const productsUi = {
  note: '순위 없이 내 모질에 맞는 후보만 모았어요',
  tabsLabel: '제품 종류',
  filterGroup: '필터',
  filters: { price: '가격대', texture: '제형', weight: '무게감' },
  siliconeFree: '실리콘 없음',
  any: '전체',
  reason: '내 머리에 맞는 이유:',
  confidence: (level: string) => `근거 신뢰도: ${level}`,
  info: '제품 정보 보기',
  infoUse: '쓰는 법',
  infoNote: '가상의 브랜드와 제품이에요. 실제 판매처는 없어요.',
  infoBasis: '근거 신뢰도는 성분표와 사용 후기를 바탕으로 매겼어요.',
  empty: '조건에 맞는 후보가 없어요. 필터를 하나 풀어 볼까요?',
  clear: '필터 지우기',
  slot: '[제품 일러스트]',
  pickFilter: (name: string) => `${name} 고르기`,
}

export const my = {
  cardToggle: '내 컬 카드',
  pantry: { title: '내 재료함', body: '레시피 재료마다 내 모질에 맞는 제품 후보를 이유와 함께 모아 뒀어요.', open: '재료함 열기' },
  expandHint: '눌러서 크게 보기',
  collapseHint: '눌러서 작게 보기',
  recheck: (n: number) => `다음 재진단까지 ${n}일`,
  recheckDue: '다시 진단할 때가 됐어요',
  recheckNote: '6주마다 다시 보면 변화가 잘 보여요.',
  savedRecipes: '저장한 레시피',
  savedArticles: '저장한 글',
  savedRecipesEmpty: '마음에 드는 레시피에 책갈피를 눌러 보세요.',
  savedArticlesEmpty: '마음에 드는 글에 책갈피를 눌러 보세요.',
  milestone: {
    title: '내 컬 발견까지',
    here: '지금 여기',
    note: '자라는 속도는 사람마다 달라요. 대략적인 길잡이로 봐 주세요.',
    month: (m: number) => (m === 0 ? '시작' : `${m}개월`),
  },
}

export const diagnosis = {
  dialogLabel: '컬 진단',
  close: '진단 닫기',
  intro: {
    titleFirst: '내 컬, 처음 만나볼까요?',
    titleAgain: '내 컬, 다시 만나볼까요?',
    note: '약 5분 · 거울과 물 한 컵이 필요해요',
    replaceNote: '새 결과가 나오면 지금 카드 대신 보여 드려요.',
    start: '진단 시작',
    draft: (section: number) => `답하던 진단이 있어요. ${section} / 9에서 멈췄어요.`,
    resume: '이어서 하기',
    restart: '처음부터 다시',
  },
  question: {
    back: '이전 질문',
    backToIntro: '진단 소개로 돌아가기',
    counter: (section: number) => `${section} / 9`,
    progressText: (section: number) => `9단계 중 ${section}단계`,
    next: '다음',
    seeResult: '결과 보기',
    hint: {
      single: '답을 하나 골라 주세요',
      multi: '하나 이상 골라 주세요',
      scalp: '두피 타입을 하나 골라 주세요',
      signals: '두 질문 모두 골라 주세요',
    },
  },
  loading: {
    title: '컬을 읽는 중이에요',
    caption: '답을 하나씩 맞춰 보고 있어요',
  },
  result: {
    title: '내 컬 카드가 나왔어요',
    close: '결과 닫기',
    save: '이미지로 저장',
    recipes: '내 레시피 보기',
    retake: '다시 진단하기',
    disclaimer: '결과는 참고용이에요. 머리는 계절과 컨디션에 따라 달라져요.',
  },
  export: {
    working: '이미지를 만들고 있어요',
    done: '이미지를 저장했어요',
    error: '이미지를 만들지 못했어요. 다시 눌러 주세요',
    shareTitle: '내 컬 카드',
  },
}

const curlLabel: Record<CurlCode, string> = { W: '물결', C: '곱슬', S: '강곱슬', '?': '숨은 컬' }
const curlWord: Record<CurlCode, string> = { W: '물결', C: '곱슬', S: '강곱슬', '?': '머리' }
const thicknessLabel: Record<Scale3, string> = { 1: '가늚', 2: '보통', 3: '굵음' }
const densityLabel: Record<Scale3, string> = { 1: '적음', 2: '보통', 3: '많음' }
// The card's one-line description, in the wording of Pattern_261101 ("얇은 굵기에 숱이 많은 웨이브").
const thicknessPhrase: Record<Scale3, string> = { 1: '얇은 굵기에', 2: '중간 굵기에', 3: '굵은 모발에' }
const densityPhrase: Record<Scale3, string> = { 1: '숱이 적은', 2: '숱이 적당한', 3: '숱이 많은' }
const subtitleWord: Record<CurlCode, string> = { W: '웨이브', C: '곱슬', S: '강한 곱슬', '?': '머리' }
// The card's Latin head row: WAVY | FINE | DENSE.
const curlLatin: Record<CurlCode, string> = { W: 'WAVY', C: 'CURLY', S: 'SPIRAL', '?': 'HIDDEN' }
const thicknessLatin: Record<Scale3, string> = { 1: 'FINE', 2: 'MEDIUM', 3: 'COARSE' }
const densityLatin: Record<Scale3, string> = { 1: 'SPARSE', 2: 'MODERATE', 3: 'DENSE' }
const tagLabel: Record<CardTag, string> = { growing: '자라는 중', temporary: '임시' }
const hairWord: Record<HairType, string> = { wavy: '물결', curly: '곱슬', spiral: '강곱슬' }
const lengthLabel: Record<HairLength, string> = { short: '짧은 머리', long: '긴 머리', extrashort: '아주 짧은 머리' }
export const levelLabel: Record<Level3, string> = { low: '낮음', medium: '보통', high: '높음' }
export const balanceValue: Record<Balance, string> = {
  balanced: '균형',
  moisture: '수분 부족',
  protein: '단백질 부족',
  both: '둘 다 부족',
}
const balanceChip: Record<Balance, string> = {
  balanced: '수분·단백질 균형',
  moisture: '수분 부족',
  protein: '단백질 부족',
  both: '둘 다 부족',
}
const guidanceLabel: Record<Balance, string> = {
  balanced: '균형 유지',
  protein: '단백질 보충',
  moisture: '수분 먼저',
  both: '수분 먼저 · 단백질 조금',
}
const whenLabel: Record<TreatmentWhen, string> = { lt1: '1개월 이내', '1to6': '1–6개월', gt6: '6개월 이상' }
const remainsLabel: Record<Remains, string> = {
  straight: '펴진 부분이 남아 있어요',
  perm: '펌한 부분이 남아 있어요',
  bleach: '탈색한 부분이 남아 있어요',
  multiple: '시술한 부분이 남아 있어요',
  cut: '시술한 부분은 거의 잘라 냈어요',
}

export const card = {
  headers: ['CURL', 'THICKNESS', 'DENSITY'] as const,
  gauges: { balance: '수분·단백질 밸런스', porosity: '다공성', damage: '손상' },
  gaugeShort: { balance: 'BAL', porosity: 'POR', damage: 'DMG' },
  /** WAVY | FINE | DENSE. Decorative: the code's spoken label says the same in Korean. */
  latinRow: (c: CardData) => [curlLatin[c.curl], thicknessLatin[c.thickness], densityLatin[c.density]],
  /** The L / S (/ XS) marks; each reads as its Korean length. */
  lengthMark: { long: 'L', short: 'S', extrashort: 'XS' } satisfies Record<HairLength, string>,
  alertHeading: '전문가 상담을 권해요',
  alertBody: '두피에 신호가 있어요. 피부과 상담을 함께 권해요',
  curlLabel: (c: CardData) => curlLabel[c.curl],
  thicknessLabel: (c: CardData) => thicknessLabel[c.thickness],
  densityLabel: (c: CardData) => densityLabel[c.density],
  tag: (t: CardTag) => tagLabel[t],
  codeSpoken: (c: CardData) =>
    `컬 타입 ${c.curl === '?' ? '물음표' : c.curl}, 굵기 ${c.thickness}, 숱 ${c.density}`,
  characterAria: (c: CardData, length: HairLength) =>
    c.curl === '?' ? `컬이 아직 숨어 있는 ${lengthLabel[length]} 캐릭터` : `${hairWord[c.hair]} ${lengthLabel[length]} 캐릭터`,
  lengthToggle: { label: '머리 길이', options: lengthLabel },
  guidance: (c: CardData) => guidanceLabel[c.balance],
}

export function cardSubtitle(c: CardData): string {
  return `${thicknessPhrase[c.thickness]} ${densityPhrase[c.density]} ${subtitleWord[c.curl]}`
}

/** "숱이 많은 곱슬" — the hair described in product reasons. */
export function hairPhrase(c: CardData): string {
  return `${densityPhrase[c.density]} ${curlWord[c.curl]}`
}

export function homeChips(c: CardData): string[] {
  const chips = [balanceChip[c.balance], `다공성 ${levelLabel[c.porosity]}`, `손상 ${levelLabel[c.damage]}`]
  return c.scalpAlert ? [...chips, card.alertHeading] : chips
}

export function treatmentCaption(c: CardData): string | null {
  if (c.treatment === null) return null
  return `시술 후 ${whenLabel[c.treatment.when]} · ${remainsLabel[c.treatment.remains]}`
}

const porosityShort: Record<Level3, string> = { low: '저', medium: '중', high: '고' }

/** The type a recipe is tuned to, e.g. `C23 · 균형 · 저다공성 맞춤`. */
export function recipeTag(c: CardData): string {
  return `${c.code} · ${balanceValue[c.balance]} · ${porosityShort[c.porosity]}다공성 맞춤`
}

export const variantName: Record<VariantId, string> = {
  basic: '기본',
  growing: '자라는 중',
  perm: '펌 컬',
  expert: '전문가 안내',
}

export function boardLabel(id: VariantId, c: CardData): string {
  const code = c.tags.includes('temporary') ? `${c.code} ${tagLabel.temporary}` : c.code
  return `${variantName[id]} · ${code} · ${balanceValue[c.balance]}`
}

export const stage = {
  panelLabel: '프로토타입 바로가기',
  flowHeading: '흐름',
  flow: {
    splash: '스플래시부터 보기',
    onboarding: '온보딩 보기',
    homeBefore: '홈 · 진단 전',
    homeAfter: '홈 · 진단 후',
    intro: '진단 시작 화면',
  },
  resultHeading: '결과 카드',
  lockScreen: '잠금 화면 알림',
  boardToggle: '결과 카드 4종 보기',
  note: '실제 앱 화면에는 나오지 않아요.',
  /** Shown beside the wordmark: which design this build is. */
  version: 'V2 | PATTERN',
  boardSummary:
    '결과 카드 네 가지를 나란히 보여 주는 검토용 보드예요. 기본, 자라는 중, 펌 컬, 전문가 안내 순서예요. 각 카드는 왼쪽 패널의 버튼으로 휴대폰 화면에 불러와 직접 볼 수 있어요.',
}

const drawingLetter: Record<HairType | 'growing', string> = { wavy: 'W', curly: 'C', spiral: 'S', growing: '?' }
const drawingWord: Record<HairType | 'growing', string> = { ...hairWord, growing: '숨은 컬' }
const porosityWord: Record<Level3, string> = { low: '저다공성', medium: '중다공성', high: '고다공성' }

/** One line per example frame: the code, which drawing it shows, then balance and porosity. */
export function characterCaption(c: CardData, ch: Character): string {
  const look = c.curl === '?' ? `숨은 컬 ${lengthLabel[ch.length]}` : `${hairWord[c.hair]} ${lengthLabel[ch.length]}`
  return [c.code, look, balanceValue[c.balance], porosityWord[c.porosity]].join(' · ')
}

/** `W · 물결 · 긴 머리`, `? · 자라는 중 · 아주 짧은 머리`. */
export function drawingCaption(key: CharacterKey): string {
  const [kind, length] = key.split('-') as [HairType | 'growing', HairLength]
  return `${drawingLetter[kind]} · ${drawingWord[kind]} · ${lengthLabel[length]}`
}

export const characterBoard = {
  panelHeading: '캐릭터',
  toggle: '캐릭터 예시 · 원본 그림',
  summary:
    '결과 카드 캐릭터를 검토하는 보드예요. 예시 카드 다섯 장, 길이 표시의 상태, 디자이너가 그린 캐릭터 아홉 가지를 차례로 보여 줘요.',
  examples: '예시 카드',
  toggleStates: '길이 표시 L / S / XS',
  toggleCaption: {
    short: '짧은 머리(S)를 고른 상태',
    long: '긴 머리(L)를 고른 상태 · 기본',
    extrashort: '아주 짧은 머리(XS)를 고른 상태 · 자라는 중만',
  } satisfies Record<HairLength, string>,
  layers: '캐릭터 원본',
  layersNote: '디자이너가 그린 그대로예요(BI정리/SVG). 숱과 굵기에 따라 모양을 바꾸지 않아요.',
}
