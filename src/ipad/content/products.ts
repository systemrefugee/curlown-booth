// Product shelf: the bundled product sort, re-ranked by the stamps the visitor chose.
import type { Stamps } from '../state.ts'
import bundled from '../data/products.json' with { type: 'json' }

export type Category = 'wash' | 'condition' | 'leavein' | 'style' | 'oil'

export const CATEGORY_LABEL: Record<Category, string> = {
  wash: '세정',
  condition: '컨디셔너·트리트먼트',
  leavein: '리브인',
  style: '스타일러',
  oil: '오일·버터',
}

const ORDER: Category[] = ['wash', 'condition', 'leavein', 'style', 'oil']

export interface Pick {
  id: string
  name: string
  brand: string
  texture: string
  why: string
  tags: Record<string, string>
  flag?: string
  photo?: string
}

export interface ProductData {
  categories: Record<Category, string>
  stamps: Record<string, { label: string; w: Record<string, number> }>
  feature_why: Record<string, string>
  types: Record<string, { picks: Partial<Record<Category, { id: string; base: number; why: string }[]>>; dropped?: Record<string, string> }>
  products: Record<string, { name: string; brand: string; texture: string; cat: Category; tags: Record<string, string>; f: Record<string, number>; flag?: string; photo?: string }>
}

const TEXTURE_KO: Record<string, string> = {
  cream: '크림', foam: '폼', lotion: '로션', serum: '세럼', gel: '젤', 'spray/mist': '스프레이', bar: '바', oil: '오일',
  balm: '밤', butter: '버터', jelly: '젤리',
}

/** The data's English texture word in Korean; 'unknown' and anything new read as no texture (''). */
export function textureKo(t: string): string {
  return TEXTURE_KO[t] ?? ''
}

// The texture card (a product with no photo, spec 5.10) shows one of the designer's patterns (art/patterns p1–p8, index
// 0–7). Only the light patterns are used, so a card never adds a large burgundy area: drops for liquids, soft waves for
// creams and butters, bouncy waves for gels and foams, and the curl-loop pattern for anything unknown.
const TEXTURE_PATTERN: Record<string, number> = {
  oil: 7, serum: 7, 'spray/mist': 7,
  cream: 4, lotion: 4, balm: 4, butter: 4,
  gel: 1, jelly: 1, foam: 1, bar: 1,
}
/** The pattern for 'unknown' (and any texture the data adds later). */
export const GENERIC_TEXTURE_PATTERN = 3

/** The pattern index (for <Pattern>) of a texture card. */
export function texturePattern(t: string): number {
  return TEXTURE_PATTERN[t] ?? GENERIC_TEXTURE_PATTERN
}

const TAG_KO: Record<string, Record<string, string>> = {
  heaviness: { light: '가벼운 제형', medium: '보통 제형', rich: '리치한 제형' },
  build_up_risk: { high: '쌓임 많음', low: '쌓임 적음' },
  conditioning_strength: { rich: '컨디셔닝 강함' },
  hold: { firm: '단단한 고정', light: '가벼운 고정' },
  silicone_class: { none: '실리콘 없음', water_soluble: '수용성 실리콘', insoluble: '비수용성 실리콘', mixed: '실리콘 섞임' },
  sulfate_free: { yes: '설페이트 프리', no: '설페이트 있음' },
  cleansing_strength: { strong: '세정력 강함' },
  alcohol_class: { none: '알코올 없음', fatty_only: '지방 알코올만', drying_present: '건조 알코올 있음', mixed: '알코올 섞임' },
}

/** Plain Korean chips for a product's tags; unknown, n/a and unmeasured values are left out. */
export function tagChips(tags: Record<string, string>): string[] {
  return Object.entries(tags).flatMap(([k, v]) => TAG_KO[k]?.[v] ?? [])
}

const REASON_MIN = 0.3

/** The top `limit` (3) of a category: base + stamp weights x product features; [] when the category is absent. */
export function rankPicks(d: ProductData, code: string, cat: Category, s: Stamps, limit = 3): Pick[] {
  const pool = d.types[code]?.picks[cat]
  if (!pool) return []
  const chosen = (['BAL', 'POR', 'HP'] as const).flatMap((k) => (s[k] ? [`${k}:${s[k]}`] : []))
  const scored = pool.flatMap((c, order) => {
    const p = d.products[c.id]
    if (!p) return []
    let score = c.base
    let top = 0
    let topKey = ''
    for (const st of chosen) {
      for (const [k, w] of Object.entries(d.stamps[st]?.w ?? {})) {
        const term = w * (p.f[k] ?? 0)
        score += term
        if (term > top) {
          top = term
          topKey = k
        }
      }
    }
    const why = top >= REASON_MIN && d.feature_why[topKey] ? d.feature_why[topKey] : c.why
    return [{ order, score, pick: { id: c.id, name: p.name, brand: p.brand, texture: p.texture, why, tags: p.tags, ...(p.flag ? { flag: p.flag } : {}), ...(p.photo ? { photo: p.photo } : {}) } as Pick }]
  })
  scored.sort((a, b) => b.score - a.score || a.order - b.order)
  return scored.slice(0, limit).map((x) => x.pick)
}

/**
 * The visitor's own product for a category (and, for a styler row, one of some textures), if they have checked one
 * ("가지고 있어요"): the most recently checked that fits; `owned` is oldest first. It comes with the ranking's reason,
 * as on the shelf. Null when none fits.
 */
export function ownedPick(d: ProductData, code: string, s: Stamps, owned: readonly string[], cat: Category, textures?: readonly string[]): Pick | null {
  for (let i = owned.length - 1; i >= 0; i--) {
    const p = d.products[owned[i]]
    if (!p || p.cat !== cat || (textures && !textures.includes(p.texture))) continue
    const hit = rankPicks(d, code, cat, s, Infinity).find((x) => x.id === owned[i])
    if (hit) return hit
  }
  return null
}

/** The categories this type has, in step order, each with its top picks. */
export function shelf(d: ProductData, code: string, s: Stamps): { cat: Category; label: string; picks: Pick[] }[] {
  const picks = d.types[code]?.picks ?? {}
  return ORDER.filter((c) => picks[c]).map((cat) => ({ cat, label: CATEGORY_LABEL[cat], picks: rankPicks(d, code, cat, s) }))
}

export const PRODUCTS: ProductData | null = (bundled as unknown as ProductData) ?? null
