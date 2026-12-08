import { useState } from 'react'
import { describe, type CurlKey, type Length, type Level } from '../../booth/result.ts'
import { Button } from '../ui/Button.tsx'
import { Chip } from './Chip.tsx'
import { KEY_PAIRS, keyFrom, SLIDERS } from './keypad.ts'
import { StopSlider } from './StopSlider.tsx'
import type { ScreenProps } from './types.ts'

type CurlPick = 'W' | 'C' | 'S' | '?'

const CURL_MEANING: Record<CurlKey, string> = { W: '웨이브', C: '곱슬', S: '강한곱슬', Q: '자라는 중', N: '숨은 컬' }
const THICKNESS_MEANING: Record<Level, string> = { 1: '가는', 2: '중간', 3: '굵은' }
const DENSITY_MEANING: Record<Level, string> = { 1: '적은', 2: '적당한', 3: '많은' }
const LENGTH_MEANING: Record<Length, string> = { L: '긴 머리', S: '짧은 머리' }

function Row({ title, meaning, slider, children }: { title: string; meaning?: string; slider?: boolean; children: React.ReactNode }) {
  return (
    // a slider row: the track close under its title (its 88 px touch area reaches up behind the title), more room between rows
    <section className={`flex flex-col gap-3 ${slider ? 'mt-6' : ''}`}>
      <div className="flex items-baseline justify-between px-2">
        <h2 className="text-heading font-semibold">{title}</h2>
        <span className="text-body">{meaning ?? ''}</span>
      </div>
      {slider ? <div className="-mt-[14px]">{children}</div> : <div className="flex gap-4">{children}</div>}
    </section>
  )
}

/** Step 0 → keypad: the 컬 keys and three sliders (굵기, 숱, 길이), no text field, so the iPadOS keyboard never appears. */
export function Keypad({ dispatch }: ScreenProps) {
  const [pick, setPick] = useState<CurlPick | null>(null)
  const [hidden, setHidden] = useState<'Q' | 'N' | null>(null)
  const [thickness, setThickness] = useState<Level>()
  const [density, setDensity] = useState<Level>()
  const [length, setLength] = useState<Length>()

  const curl: CurlKey | undefined = pick === '?' ? (hidden ?? undefined) : (pick ?? undefined)
  const key = keyFrom({ curl, thickness, density, length })
  const code = key ? describe(key).code : `${pick ?? "·"}${thickness ?? "·"}${density ?? "·"}`

  return (
    <div data-testid="screen-keypad" className="absolute inset-0 flex flex-col gap-6 bg-page px-16 pb-10 pt-14 text-burgundy">
      <div className="flex items-center justify-between px-2">
        <h1 className="text-title font-semibold">라벨의 코드를 눌러 주세요</h1>
        <span data-testid="keypad-code" className="text-title font-medium tracking-[0.2em]">
          {code}
        </span>
      </div>

      <Row title="컬" meaning={pick === '?' ? (hidden ? CURL_MEANING[hidden] : '아래에서 하나 더 골라 주세요') : curl ? CURL_MEANING[curl] : undefined}>
        {(['W', 'C', 'S', '?'] as const).map((c) => (
          <Chip key={c} pair={KEY_PAIRS.curl[c]} selected={pick === c} onPress={() => { setPick(c); if (c !== '?') setHidden(null) }} className="flex-1" data-testid={`curl-${c}`}>
            {c}
          </Chip>
        ))}
      </Row>
      {pick === '?' && (
        <div className="flex gap-4">
          <Chip pair={KEY_PAIRS.hidden.Q} selected={hidden === 'Q'} onPress={() => setHidden('Q')} className="flex-1" small data-testid="curl-Q">
            자라는 중 (펴진 머리가 남아 있어요)
          </Chip>
          <Chip pair={KEY_PAIRS.hidden.N} selected={hidden === 'N'} onPress={() => setHidden('N')} className="flex-1" small data-testid="curl-N">
            숨은 컬 (지금은 직모 같아요)
          </Chip>
        </div>
      )}

      {/* 굵기, 숱 and 길이 as sliders (owner, 12/05 round 8; keypad.ts, SLIDERS); 컬 stays keys */}
      <Row title="굵기" meaning={thickness ? THICKNESS_MEANING[thickness] : undefined} slider>
        <StopSlider<Level>
          label="굵기"
          testid="thickness"
          colour={SLIDERS.thickness.colour}
          stops={SLIDERS.thickness.stops.map((n) => ({ value: n, label: String(n), meaning: THICKNESS_MEANING[n] }))}
          value={thickness}
          onChange={setThickness}
        />
      </Row>
      <Row title="숱" meaning={density ? DENSITY_MEANING[density] : undefined} slider>
        <StopSlider<Level>
          label="숱"
          testid="density"
          colour={SLIDERS.density.colour}
          stops={SLIDERS.density.stops.map((n) => ({ value: n, label: String(n), meaning: DENSITY_MEANING[n] }))}
          value={density}
          onChange={setDensity}
        />
      </Row>
      <Row title="길이" meaning={length ? LENGTH_MEANING[length] : undefined} slider>
        <StopSlider<Length>
          label="길이"
          testid="length"
          colour={SLIDERS.length.colour}
          stops={SLIDERS.length.stops.map((l) => ({ value: l, label: `${l} ${LENGTH_MEANING[l]}`, meaning: '' }))}
          value={length}
          onChange={setLength}
        />
      </Row>

      <div className="mt-auto flex justify-end gap-6">
        <Button kind="secondary" onPress={() => dispatch({ type: 'closeKeypad' })} data-testid="keypad-close">
          닫기
        </Button>
        <Button kind="primary" disabled={!key} onPress={() => key && dispatch({ type: 'entered', key })} data-testid="keypad-open">
          열기
        </Button>
      </div>
    </div>
  )
}
