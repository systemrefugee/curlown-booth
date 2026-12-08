import type { Answers, ScreenId } from './types.ts'

export const ALL_SCREENS: ScreenId[] = [
  'treatment',
  'treatmentWhen',
  'treatmentRemains',
  'pattern',
  'thickness',
  'density',
  'goals',
  'scalp',
  'wetTest',
  'signals',
  'porosity',
]

export const SECTION_COUNT = 9

export function emptyAnswers(): Answers {
  return {
    treatments: [],
    treatmentWhen: null,
    treatmentRemains: null,
    pattern: null,
    thickness: null,
    density: null,
    goals: [],
    scalpType: null,
    scalpFlags: [],
    wetTest: null,
    moisture: null,
    protein: null,
    porosity: null,
  }
}

/** The screens this answer set walks through: 없음 skips the two treatment follow-ups. */
export function screensFor(a: Answers): ScreenId[] {
  if (!a.treatments.includes('none')) return ALL_SCREENS
  return ALL_SCREENS.filter((s) => s !== 'treatmentWhen' && s !== 'treatmentRemains')
}

export function sectionOf(screen: ScreenId): number {
  const index = ALL_SCREENS.indexOf(screen)
  return index < 3 ? 1 : index - 1
}

/** 0–1 position on the progress curl. Section 1 advances by thirds across its three screens. */
export function progressOf(screen: ScreenId): number {
  const sub = screen === 'treatmentWhen' ? 1 : screen === 'treatmentRemains' ? 2 : 0
  return (sectionOf(screen) - 1 + sub / 3) / SECTION_COUNT
}

export function isComplete(screen: ScreenId, a: Answers): boolean {
  switch (screen) {
    case 'treatment':
      return a.treatments.length > 0
    case 'goals':
      return a.goals.length > 0
    case 'scalp':
      return a.scalpType !== null
    case 'signals':
      return a.moisture !== null && a.protein !== null
    case 'treatmentWhen':
      return a.treatmentWhen !== null
    case 'treatmentRemains':
      return a.treatmentRemains !== null
    case 'pattern':
      return a.pattern !== null
    case 'thickness':
      return a.thickness !== null
    case 'density':
      return a.density !== null
    case 'wetTest':
      return a.wetTest !== null
    case 'porosity':
      return a.porosity !== null
  }
}
