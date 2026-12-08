// Stamp board wording (spec §5.3). Strings are copied from the booth sticker.
import type { StampKind, Stamps } from '../state.ts'

export interface StampOption {
  letter: string
  /** '' where the sticker has none (HEALTH); the UI shows `ko || en`. */
  ko: string
  en: string
  desc: string
}

export const STAMP_QUESTIONS: Record<StampKind, { title: 'BALANCE' | 'POROSITY' | 'HEALTH'; question: string; options: StampOption[] }> = {
  BAL: {
    title: 'BALANCE',
    question: '머리가 젖었을 때와 말랐을 때, 만지면 어떤 느낌인가요?',
    options: [
      { letter: 'P', ko: '단백질 부족', en: 'PROTEIN DEFICIENCY', desc: '마르면 괜찮은데, 젖으면 흐물거리고 축 늘어져요.' },
      { letter: 'E', ko: '균형', en: 'EQUILIBRIUM', desc: '젖어도 말라도 부드럽고 탄탄해요.' },
      { letter: 'M', ko: '수분 부족', en: 'MOISTURE DEFICIENCY', desc: '젖으면 괜찮은데, 마르면 거칠고 푸석해요.' },
      { letter: 'D', ko: '둘 다 부족', en: 'DOUBLE DEFICIENCY', desc: '마르면 푸석하고, 젖으면 흐물흐물해요.' },
    ],
  },
  POR: {
    title: 'POROSITY',
    question: '자연 건조 했을때, 젖은 머리가 마르는 시간은 어느 정도인가요?',
    options: [
      { letter: 'L', ko: '저다공성', en: 'LOW POROSITY', desc: '오래 걸려요. 한참 지나도 속까지 축축해요.' },
      { letter: 'N', ko: '중다공성', en: 'NORMAL POROSITY', desc: '보통이에요. 적당히 걸려요.' },
      { letter: 'H', ko: '고다공성', en: 'HIGH POROSITY', desc: '금방 마르는 편이에요.' },
    ],
  },
  HP: {
    title: 'HEALTH',
    question: '탈색·매직·펌 한 머리가 아직 남아있나요?',
    options: [
      { letter: 'O', ko: '', en: 'PROCESSED', desc: '탈색·매직·펌 한 머리가 아직 남아 있어요.' },
      { letter: 'X', ko: '', en: 'NATURAL', desc: '한 적 없거나 다 잘라냈어요.' },
    ],
  },
}

export const STAMP_TIPS: Record<'BAL:P' | 'BAL:E' | 'BAL:M' | 'BAL:D' | 'POR:L' | 'POR:N' | 'POR:H' | 'HP:O' | 'HP:X', string> = {
  'BAL:P': '단백질 케어를 일주일에 한 번 해 주면 좋아요.',
  'BAL:E': '지금처럼 균형이 잘 맞아요. 쓰던 루틴을 그대로 이어가요.',
  'BAL:M': '수분을 채워 주는 컨디셔너로 촉촉함을 더해 주세요.',
  'BAL:D': '수분 케어와 단백질 케어를 번갈아 해 보세요.',
  'POR:L': '가벼운 제품을 조금씩 바르면 속까지 잘 말라요.',
  'POR:N': '지금 쓰는 양과 순서를 그대로 지켜 주세요.',
  'POR:H': '오일이나 버터로 끝을 감싸 수분이 빠져나가지 않게 해요.',
  'HP:O': '순한 샴푸와 트리트먼트로 부드럽게 다뤄 주세요.',
  'HP:X': '시술 이력이 없는 머리라 기본 워시데이만으로도 충분해요.',
}

const ORDER: StampKind[] = ['BAL', 'POR', 'HP']

/** One tip per chosen stamp, in BAL, POR, HP order. */
export function stampTips(s: Stamps): string[] {
  const out: string[] = []
  for (const k of ORDER) {
    const v = s[k]
    if (v) out.push(STAMP_TIPS[`${k}:${v}` as keyof typeof STAMP_TIPS])
  }
  return out
}
