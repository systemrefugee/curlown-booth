import { useContext } from 'react'
import { SmallSymbol, Wordmark } from '../../art/Art.tsx'
import { Word } from '../../art/Word.tsx'
import type { WordId } from '../../art/words.generated.ts'
import { AppContext } from '../../context.ts'
import { useLongPress } from '../../press.ts'
import { TextLink } from '../../ui/TextLink.tsx'

/** ‹ 뒤로: a text link in the header's place, at the content's left edge. */
export function Back({ onPress }: { onPress(): void }) {
  return (
    <TextLink back onPress={onPress} className="text-sub" data-testid="back">
      뒤로
    </TextLink>
  )
}

/**
 * ☰ 목록: the article page's way back (글 예시.ai; 12/06 round 14), in the header's place over the photo's top left:
 * three lines (30.7 px, 2.36 px strokes, 12.9 px apart) and 목록 in Pyeojin 32 px, as in the file (the lines from
 * x 66, the word's baseline at y 84). The button around them is 96 px tall.
 */
export function ListBack({ onPress }: { onPress(): void }) {
  return (
    <button
      type="button"
      onClick={onPress}
      className="absolute left-[38px] top-[24px] z-[2] flex h-[96px] items-center gap-[15px] px-[28px] font-pyeojin text-[32px] font-medium leading-none text-ink active:opacity-60"
      data-testid="back"
    >
      <svg width="31" height="28" viewBox="0 0 31 28" aria-hidden focusable="false" style={{ display: 'block' }}>
        <path d="M0 1.18H30.73M0 14.05H30.73M0 26.93H30.73" stroke="currentColor" strokeWidth="2.36" fill="none" />
      </svg>
      <span>목록</span>
    </button>
  )
}

/**
 * The header of 오늘, as in its file: the small C and the CURLOWN wordmark. A 3 s hold on it opens the staff panel.
 * The other tabs have no wordmark (owner, 12/06 round 14): their pages start where it was. touch-action none: a
 * small finger drift must not start a scroll, which would cancel the hold.
 */
export function Header() {
  const { openStaff } = useContext(AppContext)
  const press = useLongPress(openStaff)
  return (
    <div
      className="-m-4 flex w-fit items-center gap-[25px] p-4 text-ink"
      style={{ touchAction: 'none' }}
      {...press}
      onContextMenu={(e) => e.preventDefault()}
      data-testid="wordmark"
    >
      <SmallSymbol block className="h-[58px] w-auto" />
      <Wordmark className="h-[27px] w-auto" />
    </div>
  )
}

/**
 * A section title, as in the 오늘 file: the English headline in Styrene (outlines, 43 px) and the Korean title under it
 * as its subline (25 px). `right` sits at the right end of the subline's line (a text link). The space above is the
 * section gap (ipad.css); below it, the 25 px of the file between the subline and the circles. `style` sets other
 * margins where a page's file has them (읽을거리).
 */
export function H({ en, ko, right, style }: { en: WordId; ko: string; right?: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div className="mt-section mb-[25px] flex items-end justify-between first:mt-0" style={style}>
      <h2 className="flex flex-col">
        <Word id={en} block className="text-headline" />
        <span className="mt-[18px] text-sub font-medium leading-none">{ko}</span>
      </h2>
      {right}
    </div>
  )
}
