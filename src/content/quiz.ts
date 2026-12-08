// Question screen data only: copy, options, layouts, motif keys.
import type { ScalpFlag, ScreenId, SingleField } from '../diagnosis/types.ts'

export type MotifKey =
  | 'wave'
  | 'curl'
  | 'coil'
  | 'question'
  | 'straight3'
  | 'rod'
  | 'sparkle'
  | 'growth15'
  | 'growth45'
  | 'growth75'
  | 'mixedStrand'
  | 'curlStrand'
  | 'strandThin'
  | 'strandMid'
  | 'strandThick'
  | 'bundleS'
  | 'bundleM'
  | 'bundleL'
  | 'sprout'
  | 'mend'
  | 'chop'
  | 'define'
  | 'volume'
  | 'dropEmpty'
  | 'dropHalf'
  | 'dropFull'
  | 'snap'
  | 'frizz'
  | 'drop1'
  | 'drop2'
  | 'drop3'

export type Layout = 'grid2' | 'grid3' | 'list'

export interface Option {
  value: string | number
  label: string
  sub?: string
  motif: MotifKey
}

interface Base {
  id: ScreenId
  sectionTitle: string
  title: string
  helper?: string
}

export type QuestionData =
  | (Base & {
      kind: 'single'
      field: SingleField
      layout: Layout
      options: Option[]
      instruction?: { slotLabel: string; steps: string[] }
    })
  | (Base & { kind: 'multi'; field: 'treatments' | 'goals'; layout: Layout; options: Option[] })
  | (Base & {
      kind: 'scalp'
      layout: Layout
      options: Option[]
      flags: { legend: string; helper: string; options: { value: ScalpFlag; label: string }[] }
    })
  | (Base & {
      kind: 'signals'
      scales: { field: 'moisture' | 'protein'; legend: string; labels: [string, string, string] }[]
    })

export const QUESTIONS: Record<ScreenId, QuestionData> = {
  treatment: {
    id: 'treatment',
    kind: 'multi',
    field: 'treatments',
    sectionTitle: '시술 이력',
    title: '어떤 시술을 해 봤어요?',
    helper: '해 본 시술을 모두 골라 주세요. 기억나는 만큼이면 돼요.',
    layout: 'grid2',
    options: [
      { value: 'straight', label: '매직·스트레이트', sub: '곧게 편 시술', motif: 'straight3' },
      { value: 'perm', label: '펌', sub: '컬을 넣은 시술', motif: 'rod' },
      { value: 'bleach', label: '탈색', sub: '색을 뺀 시술', motif: 'sparkle' },
      { value: 'none', label: '없음', sub: '해 본 적 없어요', motif: 'wave' },
    ],
  },
  treatmentWhen: {
    id: 'treatmentWhen',
    kind: 'single',
    field: 'treatmentWhen',
    sectionTitle: '시술 이력',
    title: '가장 최근 시술은 언제였어요?',
    helper: '여러 번 했다면 가장 최근 시술을 기준으로 골라 주세요.',
    layout: 'grid3',
    options: [
      { value: 'lt1', label: '1개월 이내', motif: 'growth15' },
      { value: '1to6', label: '1–6개월', motif: 'growth45' },
      { value: 'gt6', label: '6개월 이상', motif: 'growth75' },
    ],
  },
  treatmentRemains: {
    id: 'treatmentRemains',
    kind: 'single',
    field: 'treatmentRemains',
    sectionTitle: '시술 이력',
    title: '시술한 부분이 아직 남아 있어요?',
    helper: '끝부분의 결이나 색이 뿌리 쪽과 다르다면 남아 있는 거예요.',
    layout: 'grid2',
    options: [
      { value: 'yes', label: '아직 남아 있어요', motif: 'mixedStrand' },
      { value: 'no', label: '거의 다 잘라 냈어요', motif: 'curlStrand' },
    ],
  },
  pattern: {
    id: 'pattern',
    kind: 'single',
    field: 'pattern',
    sectionTitle: '컬 패턴',
    title: '마른 머리의 컬은 어떤 모양이에요?',
    helper: '아무것도 바르지 않은 채 거울로 봐 주세요. 가장 가까운 모양이면 돼요.',
    layout: 'grid2',
    options: [
      { value: 'W', label: '물결(W)', sub: '느슨한 S자 물결', motif: 'wave' },
      { value: 'C', label: '곱슬(C)', sub: '동그란 고리', motif: 'curl' },
      { value: 'S', label: '강곱슬(S)', sub: '촘촘한 스프링', motif: 'coil' },
      { value: 'unknown', label: '잘 모르겠어요', sub: '아직 잘 안 보여요', motif: 'question' },
    ],
  },
  thickness: {
    id: 'thickness',
    kind: 'single',
    field: 'thickness',
    sectionTitle: '굵기',
    title: '머리카락 굵기는 어때요?',
    helper: '머리카락 한 가닥을 손가락 사이에 비벼 보세요',
    layout: 'grid3',
    options: [
      { value: 1, label: '가늘다', sub: '거의 안 느껴져요', motif: 'strandThin' },
      { value: 2, label: '보통', sub: '살짝 느껴져요', motif: 'strandMid' },
      { value: 3, label: '굵다', sub: '또렷하게 느껴져요', motif: 'strandThick' },
    ],
  },
  density: {
    id: 'density',
    kind: 'single',
    field: 'density',
    sectionTitle: '숱',
    title: '숱은 얼마나 돼요?',
    helper: '한 손으로 머리를 묶듯 쥐어 보세요',
    layout: 'grid3',
    options: [
      { value: 1, label: '적다', sub: '손이 남아요', motif: 'bundleS' },
      { value: 2, label: '보통', sub: '딱 쥐어져요', motif: 'bundleM' },
      { value: 3, label: '많다', sub: '한 손이 버거워요', motif: 'bundleL' },
    ],
  },
  goals: {
    id: 'goals',
    kind: 'multi',
    field: 'goals',
    sectionTitle: '목표',
    title: '컬로운에서 어떤 걸 해 보고 싶어요?',
    helper: '여러 개 골라도 돼요.',
    layout: 'list',
    options: [
      { value: 'start', label: '시작해보고 싶어요', motif: 'sprout' },
      { value: 'repair', label: '손상 회복', motif: 'mend' },
      { value: 'chop', label: '펴진 부분 자르기(chop)', motif: 'chop' },
      { value: 'define', label: '컬 정의', motif: 'define' },
      { value: 'volume', label: '볼륨', motif: 'volume' },
    ],
  },
  scalp: {
    id: 'scalp',
    kind: 'scalp',
    sectionTitle: '두피',
    title: '두피는 어떤 편이에요?',
    helper: '머리를 감고 하루 지났을 때를 떠올려 보세요.',
    layout: 'grid3',
    options: [
      { value: 'dry', label: '건성', sub: '당기고 각질이 보여요', motif: 'dropEmpty' },
      { value: 'normal', label: '중성', sub: '별다른 느낌이 없어요', motif: 'dropHalf' },
      { value: 'oily', label: '지성', sub: '금방 기름져요', motif: 'dropFull' },
    ],
    flags: {
      legend: '요즘 이런 신호도 있어요?',
      helper: '있는 것만 골라 주세요. 없으면 그냥 넘어가도 돼요.',
      options: [
        { value: 'redness', label: '붉음' },
        { value: 'sting', label: '따가움' },
        { value: 'odor', label: '냄새' },
      ],
    },
  },
  wetTest: {
    id: 'wetTest',
    kind: 'single',
    field: 'wetTest',
    sectionTitle: '젖은 모발 테스트',
    title: '젖은 머리카락을 살짝 당겨 볼까요?',
    layout: 'list',
    instruction: {
      slotLabel: '[새 일러스트] 젖은 모발 테스트',
      steps: ['빠진 머리카락 한 가닥을 물에 적셔요', '양 끝을 잡고 천천히 당겨요', '어떻게 변하는지 지켜봐요'],
    },
    options: [
      { value: 'stretchSnap', label: '쭉 늘어나다 끊김', sub: '고무줄처럼 늘어나다 툭 끊겨요', motif: 'snap' },
      { value: 'frizz', label: '부스스함', sub: '거칠게 부풀어요', motif: 'frizz' },
      { value: 'unknown', label: '잘 모르겠어요', sub: '지금은 해 보기 어려워요', motif: 'question' },
    ],
  },
  signals: {
    id: 'signals',
    kind: 'signals',
    sectionTitle: '수분·단백질 신호',
    title: '요즘 머리가 보내는 신호를 골라 주세요',
    helper: '딱 맞지 않아도 가장 가까운 쪽이면 돼요.',
    scales: [
      { field: 'moisture', legend: '마른 머리를 만지면', labels: ['부드러워요', '조금 거칠어요', '푸석푸석해요'] },
      { field: 'protein', legend: '젖은 머리를 만지면', labels: ['탄탄해요', '조금 말랑해요', '흐물흐물해요'] },
    ],
  },
  porosity: {
    id: 'porosity',
    kind: 'single',
    field: 'porosity',
    sectionTitle: '다공성',
    title: '적신 머리가 마르는 데 얼마나 걸려요?',
    helper: '드라이어 없이 자연 건조할 때를 떠올려 보세요.',
    layout: 'grid3',
    options: [
      { value: 'fast', label: '금방', sub: '생각보다 빨리 말라요', motif: 'drop1' },
      { value: 'medium', label: '보통', sub: '적당히 걸려요', motif: 'drop2' },
      { value: 'slow', label: '오래', sub: '한참 축축해요', motif: 'drop3' },
    ],
  },
}
