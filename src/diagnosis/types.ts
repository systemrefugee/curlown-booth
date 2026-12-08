import type { Balance, Level3 } from '../content/palette.ts'

export type ScreenId =
  | 'treatment'
  | 'treatmentWhen'
  | 'treatmentRemains'
  | 'pattern'
  | 'thickness'
  | 'density'
  | 'goals'
  | 'scalp'
  | 'wetTest'
  | 'signals'
  | 'porosity'

export type Treatment = 'straight' | 'perm' | 'bleach' | 'none'
export type TreatmentWhen = 'lt1' | '1to6' | 'gt6'
export type Pattern = 'W' | 'C' | 'S' | 'unknown'
export type Goal = 'start' | 'repair' | 'chop' | 'define' | 'volume'
export type ScalpType = 'dry' | 'normal' | 'oily'
export type ScalpFlag = 'redness' | 'sting' | 'odor'
export type WetTest = 'stretchSnap' | 'frizz' | 'unknown'
export type Porosity = 'fast' | 'medium' | 'slow'
export type Scale3 = 1 | 2 | 3
export type Signal = 0 | 1 | 2

export interface Answers {
  treatments: Treatment[]
  treatmentWhen: TreatmentWhen | null
  treatmentRemains: 'yes' | 'no' | null
  pattern: Pattern | null
  thickness: Scale3 | null
  density: Scale3 | null
  goals: Goal[]
  scalpType: ScalpType | null
  scalpFlags: ScalpFlag[]
  wetTest: WetTest | null
  /** 부드러워요 / 조금 거칠어요 / 푸석푸석해요 */
  moisture: Signal | null
  /** 탄탄해요 / 조금 말랑해요 / 흐물흐물해요 */
  protein: Signal | null
  porosity: Porosity | null
}

export type MultiField = 'treatments' | 'goals' | 'scalpFlags'
export type SingleField = Exclude<keyof Answers, MultiField>

export type CurlCode = 'W' | 'C' | 'S' | '?'
/** The character's hair: the curl type, or the closest one when the code says ?. */
export type HairType = 'wavy' | 'curly' | 'spiral'
export type CardTag = 'growing' | 'temporary'
/** What the treatment caption says remains: one treatment, several, or mostly cut off. */
export type Remains = 'straight' | 'perm' | 'bleach' | 'multiple' | 'cut'

export interface CardData {
  curl: CurlCode
  thickness: Scale3
  density: Scale3
  code: string
  tags: CardTag[]
  balance: Balance
  porosity: Level3
  damage: Level3
  scalpAlert: boolean
  hair: HairType
  color: string
  treatment: { when: TreatmentWhen; remains: Remains } | null
  goals: Goal[]
}

export type VariantId = 'basic' | 'growing' | 'perm' | 'expert'
