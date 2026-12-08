import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useStore } from '../app/StoreContext'
import type { HairLength } from '../character/character'
import { diagnosis as copy } from '../content/copy'
import { CloseIcon } from '../ui/icons'
import { Button, IconButton, ScreenTitle, TextButton } from '../ui/primitives'
import { cardHeight, CARD } from './cardLayout'
import { EDGE_DEPTH } from '../ui/pattern'
import { CurlCard, FitWidth } from './CurlCard'
import { saveCard } from './exportCard'
import type { CardData } from './types'

type ExportStatus = 'idle' | 'working' | 'done' | 'error'

const STATUS_TEXT: Record<ExportStatus, string> = {
  idle: '',
  working: copy.export.working,
  done: copy.export.done,
  error: copy.export.error,
}

/**
 * A button row led by 이미지로 저장, with its persistent status line. The result
 * screen floats the status as a pill above the row; 내 컬 shows it inline below.
 */
export function ExportControl({
  result,
  length,
  variant,
  layout,
  children,
}: {
  result: CardData
  length: HairLength
  variant: 'secondary'
  layout: 'floating' | 'inline'
  children?: ReactNode
}) {
  const [status, setStatus] = useState<ExportStatus>('idle')
  const doneTimer = useRef(0)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      window.clearTimeout(doneTimer.current)
    }
  }, [])

  const onSave = async () => {
    if (status === 'working') return
    window.clearTimeout(doneTimer.current)
    setStatus('working')
    try {
      const outcome = await saveCard(result, length)
      if (!mounted.current) return
      if (outcome === 'cancelled') {
        setStatus('idle')
        return
      }
      setStatus('done')
      doneTimer.current = window.setTimeout(() => setStatus('idle'), 3000)
    } catch {
      if (mounted.current) setStatus('error')
    }
  }

  return (
    <div>
      <div className="relative flex gap-[11px]">
        <Button variant={variant} aria-busy={status === 'working'} onClick={onSave} className="flex-1">
          {copy.result.save}
        </Button>
        {children}
        {layout === 'floating' && (
          <p role="status" className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2">
            {status !== 'idle' && (
              <span className="inline-flex h-8 items-center bg-chocolate px-4 text-[13px] font-semibold whitespace-nowrap text-cream">
                {STATUS_TEXT[status]}
              </span>
            )}
          </p>
        )}
      </div>
      {layout === 'inline' && (
        <p role="status" className={`mt-2 min-h-5 text-caption ${status === 'error' ? 'text-tomato' : 'text-chocolate'}`}>
          {STATUS_TEXT[status]}
        </p>
      )}
    </div>
  )
}

/**
 * The result screen, after Pattern_261101 page 2: oat page, a quiet centered
 * title, the card, a blob button row as wide as the card, and 다시 진단하기 with
 * the curl arrow. Board mode renders the same layout with no motion, timers, or
 * interaction.
 */
export function ResultScreen({ result, mode }: { result: CardData; mode: 'live' | 'board' }) {
  const { state, dispatch } = useStore()
  const live = mode === 'live'
  const setLength = (length: HairLength) => dispatch({ type: 'SET_HAIR_LENGTH', length })
  const title = <span className="text-[16.7px] leading-5 font-semibold">{copy.result.title}.</span>

  return (
    <div className="flex h-full flex-col bg-oat text-chocolate">
      <div className="relative flex h-11 shrink-0 justify-end px-2">
        <IconButton label={copy.result.close} onClick={live ? () => dispatch({ type: 'CLOSE_DIAGNOSIS' }) : undefined}>
          <CloseIcon />
        </IconButton>
      </div>
      <div className="flex shrink-0 justify-center pt-10 pb-12">{live ? <ScreenTitle>{title}</ScreenTitle> : <h1>{title}</h1>}</div>

      <div className="flex min-h-0 flex-1 flex-col justify-center px-[35.5px]">
        <FitWidth width={CARD.width} height={cardHeight(result) + EDGE_DEPTH} fitHeight>
          {live ? (
            <CurlCard result={result} className="anim-card-rise" length={state.hairLength} onLengthChange={setLength} />
          ) : (
            <CurlCard result={result} />
          )}
        </FitWidth>
      </div>

      <div className="shrink-0 px-[36px] pt-6">
        {live ? (
          <ExportControl result={result} length={state.hairLength} variant="secondary" layout="floating">
            <Button variant="primary" className="flex-1" onClick={() => dispatch({ type: 'VIEW_RECIPES' })}>
              {copy.result.recipes}
            </Button>
          </ExportControl>
        ) : (
          <div className="flex gap-[11px]">
            <Button variant="secondary" className="flex-1">
              {copy.result.save}
            </Button>
            <Button variant="primary" className="flex-1">
              {copy.result.recipes}
            </Button>
          </div>
        )}
        <div className="mt-[21px] flex justify-center">
          <TextButton curl onClick={live ? () => dispatch({ type: 'RETAKE' }) : undefined}>
            {copy.result.retake}
          </TextButton>
        </div>
      </div>
      <p className="flex min-h-[37px] shrink-0 items-center justify-center px-4 text-center text-[11.5px] text-cocoa">{copy.result.disclaimer}</p>
    </div>
  )
}
