import { WORDS, type WordId } from './words.generated.ts'

/**
 * One of the designer's fixed English words in Styrene A, drawn from outlines (words.generated.ts; the trial font is
 * never shipped). It is sized by the font size around it, like text: a text-* class on it or its parent sets the
 * size, and it takes the text colour. Its baseline sits on the line's baseline; the box is the ink, so a block Word's
 * top is the cap height (or the ink above it, for ’ and ?). Screen readers read the text.
 */
export function Word({ id, className, block }: { id: WordId; className?: string; block?: boolean }) {
  const w = WORDS[id]
  const h = w.top - w.bottom
  return (
    <svg
      viewBox={`0 ${-w.top} ${w.advance} ${h}`}
      width={`${w.advance}em`}
      height={`${h}em`}
      className={className}
      // inline styles, so Tailwind's preflight (svg { display: block; vertical-align: middle }) can't move it
      style={{ display: block ? 'block' : 'inline-block', verticalAlign: `${w.bottom}em`, overflow: 'visible' }}
      role="img"
      aria-label={w.text}
      focusable="false"
    >
      <path d={w.d} fill="currentColor" />
    </svg>
  )
}
