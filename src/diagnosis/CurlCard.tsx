import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { characterFor, type HairLength } from '../character/character'
import { CharacterArt } from '../character/CharacterArt'
import { card as copy, cardSubtitle } from '../content/copy'
import { edgeClass, LatinRow } from '../ui/pattern'
import { CARD, cardEdge, cardHeight, gaugeRows, lineTop } from './cardLayout'
import type { CardData } from './types'

const at = (x: number, y: number, w?: number, h?: number): CSSProperties => ({
  position: 'absolute',
  left: x,
  top: y,
  width: w,
  height: h,
})

const INNER = CARD.width - 2 * CARD.padX

/** L / S (and XS for 자라는 중) as square marks, chocolate when chosen. Each reads as its Korean length. */
function LengthMarks({ lengths, value, onChange }: { lengths: HairLength[]; value: HairLength; onChange: (l: HairLength) => void }) {
  const m = CARD.marks
  return (
    <div role="radiogroup" aria-label={copy.lengthToggle.label} className="flex" style={{ gap: m.gap }}>
      {lengths.map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={value === l}
          aria-label={copy.lengthToggle.options[l]}
          onClick={() => onChange(l)}
          // The marks are small; an invisible margin keeps each a 24×44 target.
          className={`latin relative flex items-center justify-center leading-none transition-colors duration-150 before:absolute before:-inset-x-[2px] before:-inset-y-[11px] before:content-[''] ${
            value === l ? 'bg-chocolate text-cream' : 'bg-stone text-chocolate hover:bg-[color:color-mix(in_srgb,var(--color-stone),var(--color-chocolate)_12%)]'
          }`}
          style={{ width: m.w[l], height: m.h, fontSize: m.size }}
        >
          <span aria-hidden="true">{copy.lengthMark[l]}</span>
        </button>
      ))}
    </div>
  )
}

/** 임시: a small oat tag on the marks' line. */
function Tag({ children }: { children: ReactNode }) {
  const m = CARD.marks
  return (
    <span
      className="inline-flex items-center bg-oat leading-none font-semibold whitespace-nowrap"
      style={{ height: m.h, fontSize: m.tagSize, paddingInline: m.tagPadX }}
    >
      {children}
    </span>
  )
}

/**
 * The collectible result card, after Pattern_261101: cream paper cut square, its
 * bottom edge in the curl type's own pattern. Fixed 322px layout; use FitWidth
 * to shrink it. The hair length is controlled by `length` + `onLengthChange`, or
 * kept by the card itself.
 */
export function CurlCard({
  result,
  className,
  length,
  onLengthChange,
}: {
  result: CardData
  className?: string
  length?: HairLength
  onLengthChange?: (l: HairLength) => void
}) {
  const [ownLength, setOwnLength] = useState<HairLength>('long')
  const character = characterFor(result, length ?? ownLength)
  const H = cardHeight(result)
  const { head, art, marks, code, desc, gauges, banner, metrics } = CARD
  // 자라는 중 shows as the ? code, HIDDEN, and its own drawings, as in the artwork; only 임시 gets a tag.
  const tags = result.tags.filter((t) => t !== 'growing').map(copy.tag)
  const descBottom = lineTop(desc.lastBaseline, desc.size, desc.line, metrics.text) + desc.line

  return (
    <div
      className={`relative bg-cream text-chocolate ${edgeClass(cardEdge(result, character.length))} ${className ?? ''}`}
      style={{ width: CARD.width, height: H }}
    >
      <div role="img" aria-label={copy.characterAria(result, character.length)} style={at(art.cx - art.side / 2, art.cy - art.side / 2)}>
        <CharacterArt art={character.key} size={art.side} />
      </div>

      <div style={at(CARD.padX, lineTop(head.baseline, head.size, head.size, metrics.latin), INNER)}>
        <LatinRow items={copy.latinRow(result)} size={head.size} />
      </div>

      <div style={at(marks.x, marks.y)}>
        <div className="flex items-center" style={{ gap: marks.gap * 2 }}>
          <LengthMarks lengths={character.lengths} value={character.length} onChange={onLengthChange ?? setOwnLength} />
          {tags.map((t) => (
            <Tag key={t}>{t}</Tag>
          ))}
        </div>
      </div>

      <h2
        style={{
          ...at(CARD.padX, lineTop(code.baseline, code.size, code.size, metrics.latin)),
          fontSize: code.size,
          letterSpacing: `${code.tracking}em`,
        }}
        className="latin leading-none whitespace-nowrap"
      >
        <span aria-hidden="true">{result.code}</span>
        <span className="sr-only">{copy.codeSpoken(result)}</span>
      </h2>
      <p
        style={{
          position: 'absolute',
          left: desc.x,
          width: CARD.width - CARD.padX - desc.x,
          bottom: H - descBottom,
          fontSize: desc.size,
          lineHeight: `${desc.line}px`,
        }}
        className="line-clamp-2 font-voice font-normal"
      >
        {cardSubtitle(result)}
      </p>

      <ul
        style={at(CARD.padX, lineTop(gauges.baseline, gauges.size, gauges.size, metrics.latin), INNER, gauges.size)}
        className="flex items-center justify-between"
      >
        {gaugeRows(result).map((row) => (
          <li key={row.short} className="flex items-center" style={{ gap: gauges.labelGap }}>
            <span aria-hidden="true" className="latin leading-none" style={{ fontSize: gauges.size, letterSpacing: `${gauges.tracking}em` }}>
              {row.short}
            </span>
            <span aria-hidden="true" className="flex" style={{ gap: gauges.dotGap }}>
              {row.dots.map((on, i) => (
                <span
                  key={i}
                  className={`rounded-full border-chocolate ${on ? 'bg-chocolate' : 'border-[1.1px]'}`}
                  style={{ width: gauges.dot, height: gauges.dot }}
                />
              ))}
            </span>
            <span className="sr-only">{row.spoken}</span>
          </li>
        ))}
      </ul>

      {result.scalpAlert && (
        <div role="note" className="bg-oat" style={{ ...at(CARD.padX, banner.y, INNER, banner.h), padding: `${banner.padY}px ${banner.padX}px` }}>
          <p style={{ fontSize: banner.headSize }} className="leading-snug font-semibold">
            {copy.alertHeading}
          </p>
          <p style={{ fontSize: banner.bodySize, lineHeight: banner.bodyLine }} className="mt-0.5 line-clamp-2">
            {copy.alertBody}
          </p>
        </div>
      )}
    </div>
  )
}

/** Scales a fixed-width child down to fit narrow containers, reserving the scaled height. */
export function FitWidth({
  width,
  height,
  fitHeight = false,
  children,
}: {
  width: number
  height: number
  /** Also shrink to the parent's height (the parent must have one of its own). */
  fitHeight?: boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    const el = ref.current
    const parent = el?.parentElement
    if (!el || !parent) return
    const update = () =>
      setScale(Math.min(1, el.clientWidth / width, fitHeight ? parent.clientHeight / height : Infinity))
    const observer = new ResizeObserver(update)
    observer.observe(el)
    if (fitHeight) observer.observe(parent)
    return () => observer.disconnect()
  }, [width, height, fitHeight])
  return (
    <div ref={ref} className="w-full" style={{ height: height * scale }}>
      <div className="mx-auto origin-top" style={{ width, transform: `scale(${scale})` }}>
        {children}
      </div>
    </div>
  )
}
