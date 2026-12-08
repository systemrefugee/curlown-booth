import { cardColor, type Balance, type Level3 } from '../content/palette.ts'
import type { Answers, CardData, CardTag, CurlCode, HairType, Remains, Scale3 } from './types.ts'

const POROSITY: Record<NonNullable<Answers['porosity']>, Level3> = { fast: 'high', medium: 'medium', slow: 'low' }
// 잘 모르겠어요 draws the middle type.
const HAIR: Record<NonNullable<Answers['pattern']>, HairType> = { W: 'wavy', C: 'curly', S: 'spiral', unknown: 'curly' }
const LEVELS: Level3[] = ['low', 'medium', 'high']

/** Turns a completed answer set into the result card's data. Pure; labels live in copy.ts. */
export function scoreDiagnosis(a: Answers): CardData {
  const has = (t: Answers['treatments'][number]) => a.treatments.includes(t)
  const remains = a.treatmentRemains === 'yes'

  const growing = has('straight') && remains
  // 자라는 중 wins over 임시 when both apply.
  const perm = has('perm') && remains && !growing
  const curl: CurlCode = growing || a.pattern === 'unknown' || a.pattern === null ? '?' : a.pattern
  const tags: CardTag[] = growing ? ['growing'] : perm ? ['temporary'] : []

  const moistureNeed = (a.moisture ?? 0) + (a.wetTest === 'frizz' ? 1 : 0)
  const proteinNeed = (a.protein ?? 0) + (a.wetTest === 'stretchSnap' ? 1 : 0) + (has('bleach') && remains ? 1 : 0)
  const balance: Balance =
    moistureNeed >= 2 && proteinNeed >= 2
      ? 'both'
      : moistureNeed >= 2
        ? 'moisture'
        : proteinNeed >= 2
          ? 'protein'
          : 'balanced'

  const porosity = POROSITY[a.porosity ?? 'medium']

  // Goals only pick content; they never count toward damage.
  const treatmentPts = remains
    ? 2 * Number(has('bleach')) + Number(has('straight')) + Number(has('perm')) + (a.treatmentWhen === 'lt1' ? 1 : 0)
    : 0
  const damagePts = treatmentPts + (a.wetTest === 'stretchSnap' ? 1 : 0)
  const damage = LEVELS[damagePts === 0 ? 0 : damagePts <= 2 ? 1 : 2]

  const thickness: Scale3 = a.thickness ?? 2
  const density: Scale3 = a.density ?? 2

  return {
    curl,
    thickness,
    density,
    code: `${curl}${thickness}${density}`,
    tags,
    balance,
    porosity,
    damage,
    scalpAlert: a.scalpFlags.length > 0,
    hair: HAIR[a.pattern ?? 'unknown'],
    color: cardColor(balance, porosity),
    treatment: treatmentOf(a),
    goals: a.goals,
  }
}

function treatmentOf(a: Answers): CardData['treatment'] {
  const done = a.treatments.filter((t) => t !== 'none')
  if (done.length === 0 || a.treatmentWhen === null) return null
  const remains: Remains =
    a.treatmentRemains !== 'yes' ? 'cut' : done.length > 1 ? 'multiple' : (done[0] as Exclude<Remains, 'multiple' | 'cut'>)
  return { when: a.treatmentWhen, remains }
}
