// The result card's character: the designer's drawing, unchanged. Each file's
// viewBox is the card's drawing square, so it lands where the artwork puts it.
import type { CharacterKey } from './character'

const ART = import.meta.glob<string>('./art/*.svg', { query: '?raw', import: 'default', eager: true })

/** The drawing as a standalone SVG, `size` px square. */
export function characterMarkup(key: CharacterKey, size: number): string {
  const svg = ART[`./art/${key}.svg`]
  if (!svg) throw new Error(`no drawing for ${key}`)
  return svg.replace('<svg ', `<svg width="${size}" height="${size}" `)
}

/** Decorative: the card describes the character in its own label. */
export function CharacterArt({ art, size }: { art: CharacterKey; size: number }) {
  return (
    <span
      aria-hidden="true"
      className="block [&>svg]:block [&>svg]:size-full [&>svg]:overflow-visible"
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: characterMarkup(art, size) }}
    />
  )
}
