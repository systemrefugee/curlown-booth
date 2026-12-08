// The four result variants used by the review board and jump buttons.
import type { HairLength } from '../character/character.ts'
import type { Answers, VariantId } from '../diagnosis/types.ts'

const base: Answers = {
  treatments: ['none'],
  treatmentWhen: null,
  treatmentRemains: null,
  pattern: 'C',
  thickness: 2,
  density: 3,
  goals: ['define'],
  scalpType: 'normal',
  scalpFlags: [],
  wetTest: 'unknown',
  moisture: 0,
  protein: 0,
  porosity: 'slow',
}

export const variants: Record<VariantId, { answers: Answers }> = {
  basic: { answers: base },
  growing: {
    answers: {
      ...base,
      treatments: ['straight'],
      treatmentWhen: 'gt6',
      treatmentRemains: 'yes',
      goals: ['chop', 'start'],
      wetTest: 'frizz',
      moisture: 1,
      protein: 0,
      porosity: 'medium',
    },
  },
  perm: {
    answers: {
      ...base,
      treatments: ['perm'],
      treatmentWhen: '1to6',
      treatmentRemains: 'yes',
      goals: ['define', 'volume'],
      scalpType: 'oily',
      wetTest: 'stretchSnap',
      moisture: 0,
      protein: 1,
      porosity: 'fast',
    },
  },
  expert: {
    answers: {
      ...base,
      treatments: ['bleach'],
      treatmentWhen: 'lt1',
      treatmentRemains: 'yes',
      goals: ['repair'],
      scalpType: 'dry',
      scalpFlags: ['redness', 'sting'],
      wetTest: 'stretchSnap',
      moisture: 2,
      protein: 1,
      porosity: 'slow',
    },
  },
}

export const VARIANT_IDS: VariantId[] = ['basic', 'growing', 'perm', 'expert']

export type ExampleId = 'W11' | 'C23' | 'S32' | 'S21' | 'G23'

/** Answer sets for the character examples, each with the length its card shows. */
export const examples: Record<ExampleId, { length: HairLength; answers: Answers }> = {
  // W11 · 수분 부족 · 저다공성
  W11: { length: 'short', answers: { ...base, pattern: 'W', thickness: 1, density: 1, goals: ['start'], moisture: 2 } },
  // C23 · 균형 · 저다공성
  C23: { length: 'long', answers: base },
  // S32 · 단백질 부족 · 중다공성
  S32: { length: 'long', answers: { ...base, pattern: 'S', thickness: 3, density: 2, protein: 2, porosity: 'medium' } },
  // S21 · 둘 다 부족 · 고다공성
  S21: {
    length: 'short',
    answers: { ...base, pattern: 'S', thickness: 2, density: 1, goals: ['repair'], moisture: 2, protein: 2, porosity: 'fast' },
  },
  // ?23 · 자라는 중 · 균형 · 저다공성
  G23: {
    length: 'long',
    answers: { ...base, treatments: ['straight'], treatmentWhen: 'gt6', treatmentRemains: 'yes', goals: ['chop', 'start'] },
  },
}
