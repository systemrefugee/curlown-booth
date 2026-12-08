// The stamp page (owner, 12/06 round 16: "내 컬 탭에서 bal/por/hp 버튼(스탬프) 각각 누르면 내 상태에 대한 설명이나,
// 전체 단계에서 어디쯤에 있는지 … 앞으로의 목표를 추천"): what each stamp means, where it sits among the others, and
// the goal from here. A demo has no past records, so the plan starts today: the letters it goes through, one per 4
// weeks (the next diagnoses), and what to do meanwhile. Each `how` folds in the stamp's tip (stamps.ts, STAMP_TIPS),
// so the tip is not repeated under it.
import type { StampKind } from '../state.ts'

export interface StampPlan {
  /** 내 상태: what it means, under the sticker's own words (STAMP_QUESTIONS's desc). */
  about: string
  /** 다음 목표, in one line. */
  goal: string
  /** The letters after today's, one per 4 weeks; empty: keep today's (유지). */
  path: string[]
  /** 이렇게 해요: two or three short lines. */
  how: string[]
}

export type StampKey = 'BAL:P' | 'BAL:E' | 'BAL:M' | 'BAL:D' | 'POR:L' | 'POR:N' | 'POR:H' | 'HP:O' | 'HP:X'

export const STAMP_PLANS: Record<StampKey, StampPlan> = {
  'BAL:P': {
    about: '머리카락 속 단백질이 모자라 젖었을 때 버틸 힘이 없어요. 그래서 젖으면 흐물거리고 컬이 쉽게 풀려요.',
    goal: '균형(E)',
    path: ['E'],
    how: ['일주일에 한 번 단백질 트리트먼트', '수분 제품은 지금처럼'],
  },
  'BAL:E': {
    about: '수분과 단백질이 알맞게 들어 있어요. 젖어도 말라도 탄력이 그대로예요.',
    goal: '균형 유지',
    path: [],
    how: ['지금 루틴 그대로', '계절이 바뀔 때 다시 확인하기'],
  },
  'BAL:M': {
    about: '단백질은 충분한데 수분이 모자라요. 마르면서 수분이 빠져 거칠고 푸석해져요.',
    goal: '균형(E)',
    path: ['E'],
    how: ['수분 컨디셔너를 넉넉히', '리브인 빼먹지 않기', '단백질 제품은 잠시 쉬기'],
  },
  'BAL:D': {
    about: '수분과 단백질이 모두 모자라요. 시술이나 열로 지친 머리에서 흔해요.',
    goal: '4주 동안 수분 먼저(→P), 다음 4주 단백질(→E)',
    path: ['P', 'E'],
    how: ['매번 딥 컨디셔닝', '단백질은 수분이 찬 뒤에'],
  },
  'POR:L': {
    about: '겉면(큐티클)이 촘촘하게 닫혀 있어 물과 제품이 잘 스며들지 않아요. 대신 한번 들어간 수분은 오래 머물러요.',
    goal: '저다공성에 맞춰 쓰기',
    path: [],
    how: ['가벼운 제품을 조금씩', '따뜻한 물로 적신 뒤 바르기', '제품이 쌓이면 한 번씩 클렌징'],
  },
  'POR:N': {
    about: '물과 제품을 적당히 받아들이고 적당히 붙잡아요. 가장 다루기 쉬운 상태예요.',
    goal: '유지',
    path: [],
    how: ['지금 쓰는 양과 순서 그대로'],
  },
  'POR:H': {
    about: '겉면이 열려 있어 물이 금방 들어오고 금방 빠져나가요. 시술이나 열로 생긴 손상과 함께 오는 경우가 많아요.',
    goal: '중다공성(N) 쪽으로',
    path: ['N'],
    how: ['오일·버터로 끝을 감싸 수분 가두기', '손상된 끝을 조금씩 다듬기', '열 기구 줄이기'],
  },
  'HP:O': {
    about: '탈색·매직·펌을 한 부분은 구조가 바뀌어 새로 자란 머리와 다르게 반응해요. 같은 제품도 두 부분에 다르게 들어요.',
    goal: '자연 머리(X)로',
    path: ['X'],
    how: ['시술한 끝을 2–3달마다 조금씩 다듬기', '그동안 순한 샴푸와 트리트먼트'],
  },
  'HP:X': {
    about: '시술 이력이 없는 자연 머리예요. 컬이 뿌리부터 끝까지 고르게 나와요.',
    goal: '유지',
    path: [],
    how: ['열 기구 줄이기', '기본 워시데이로 지키기'],
  },
}

export const stampKey = (kind: StampKind, letter: string) => `${kind}:${letter}` as StampKey

/** The plan's track: today's letter, the 4-weekly checkpoints, and the goal's letter (today's when it is kept). */
export function stampTrack(kind: StampKind, letter: string): { checkpoints: string[]; goal: string; keep: boolean } {
  const p = STAMP_PLANS[stampKey(kind, letter)]
  const steps = Math.max(1, p.path.length)
  return { checkpoints: Array.from({ length: steps }, (_, i) => `${4 * (i + 1)}주 뒤`), goal: p.path.at(-1) ?? letter, keep: p.path.length === 0 }
}

/** 어디쯤: where each option sits, as the diagram draws it. */
export const STAMP_MAP = {
  /** BALANCE: 수분 across (충분, 부족), 단백질 down (충분, 부족). */
  BAL: { cols: ['수분 충분', '수분 부족'], rows: ['단백질 충분', '단백질 부족'], cells: [['E', 'M'], ['P', 'D']] },
  /** POROSITY: a line from L to H, its ends said in words. */
  POR: { order: ['L', 'N', 'H'], ends: ['물이 잘 안 들어가요', '잘 들어오고 잘 빠져요'] },
  /** HEALTH: from what was processed to natural hair. */
  HP: { order: ['O', 'X'], names: { O: '시술한 머리가 남아 있어요', X: '자연 머리' } as Record<string, string> },
} as const

export const FIRST_RECORD = '오늘이 첫 기록이에요. 다음 진단부터 변화가 여기에 쌓여요.'
export const NOT_YET = '아직 도장을 고르지 않았어요'
