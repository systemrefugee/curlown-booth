// Booth result model: four answers → a label key → the words printed on the label.
// Copy follows the designer's label master (BI정리/label-design-261118-2.ai): W13 is verbatim,
// the other values extend its pattern (exhibition/paper-brief.md §0).

export type CurlKey = 'W' | 'C' | 'S' | 'Q' | 'N' // Q = unknown / growing out, N = straight; both print as ?
export type Level = 1 | 2 | 3
export type Length = 'L' | 'S'

export interface BoothAnswers {
  curl: CurlKey | null
  thickness: Level | null
  density: Level | null
  length: Length | null
}

/** `${CurlKey}${thickness}${density}-${length}`, e.g. W13-L. */
export type LabelKey = string

export interface LabelText {
  code: string
  triad: [string, string, string]
  sentence: string
  recipe: { product: string; amount: string; method: [string, string] }
  /** Silhouette art id: curl + length, e.g. W-L (thickness and density do not change it). */
  silhouette: string
}

const CURLS: CurlKey[] = ['W', 'C', 'S', 'Q', 'N']
const LEVELS: Level[] = [1, 2, 3]
const LENGTHS: Length[] = ['L', 'S']

const CURL_NAME: Record<CurlKey, string> = { W: 'WAVY', C: 'CURLY', S: 'SPIRAL', Q: 'UNKNOWN', N: 'STRAIGHT' }
const THICKNESS_NAME: Record<Level, string> = { 1: 'FINE', 2: 'MEDIUM', 3: 'COARSE' }
const DENSITY_NAME: Record<Level, string> = { 1: 'SPARSE', 2: 'MODERATE', 3: 'DENSE' }

const THICKNESS_WORD: Record<Level, string> = { 1: '가는', 2: '중간', 3: '굵은' }
const DENSITY_WORD: Record<Level, string> = { 1: '적은', 2: '적당한', 3: '많은' }
// Q and N stay short so the sentence fits one line under the code.
const CURL_WORD: Record<CurlKey, string> = { W: '웨이브', C: '곱슬', S: '강한곱슬', Q: '모르는 컬', N: '숨은 컬' }

const PRODUCT: Record<Level, string> = { 1: '무스, 가벼운 젤', 2: '크림, 젤', 3: '리치 크림, 버터, 오일' }
const AMOUNT: Record<Level, string> = { 1: '적게, 한 번에', 2: '적당히, 두 구역으로 나눠서', 3: '넉넉히, 네 구역으로 나눠서' }
const METHOD: Record<CurlKey, [string, string]> = {
  W: ['젖은 머리에 쓸어내리듯 바르고,', '아래에서 위로 쥐어올리기'],
  C: ['크림 다음 젤, 두 겹으로 바르고,', '마를 때까지 만지지 않기'],
  S: ['수분 크림을 넉넉히 바르고,', '손가락으로 한 가닥씩 감기'],
  Q: ['펴진 끝과 새로 자란 뿌리를', '나눠서 따로 다루기'],
  N: ['가벼운 리브인을 바르고,', '마를 때 숨은 결 살펴보기'],
}

export function labelKey(a: BoothAnswers): LabelKey | null {
  if (!a.curl || !a.thickness || !a.density || !a.length) return null
  return `${a.curl}${a.thickness}${a.density}-${a.length}`
}

export function allLabelKeys(): LabelKey[] {
  const keys: LabelKey[] = []
  for (const c of CURLS) for (const t of LEVELS) for (const d of LEVELS) for (const l of LENGTHS) keys.push(`${c}${t}${d}-${l}`)
  return keys
}

export function parseKey(key: LabelKey): { curl: CurlKey; thickness: Level; density: Level; length: Length } {
  const m = /^([WCSQN])([123])([123])-([LS])$/.exec(key)
  if (!m) throw new Error(`bad label key: ${key}`)
  return { curl: m[1] as CurlKey, thickness: Number(m[2]) as Level, density: Number(m[3]) as Level, length: m[4] as Length }
}

export function describe(key: LabelKey): LabelText {
  const { curl, thickness, density, length } = parseKey(key)
  const shown = curl === 'Q' || curl === 'N' ? '?' : curl
  return {
    code: `${shown}${thickness}${density}`,
    triad: [CURL_NAME[curl], THICKNESS_NAME[thickness], DENSITY_NAME[density]],
    sentence: `${THICKNESS_WORD[thickness]} 모발에 숱이 ${DENSITY_WORD[density]} ${CURL_WORD[curl]}`,
    recipe: { product: PRODUCT[thickness], amount: AMOUNT[density], method: METHOD[curl] },
    silhouette: `${curl}-${length}`,
  }
}

export function labelUrl(key: LabelKey): string {
  return `/labels/${encodeURIComponent(key)}.png`
}
