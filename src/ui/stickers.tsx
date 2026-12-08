import type { Token } from '../content/palette'
import { Shapes } from './motifs'
import { illustrate, STICKER_BOX, stickerShapes, type StickerKind } from './motifPaths'

/**
 * A sticker. `illustrated` draws it in the illustration palette, as every decorative
 * sticker is; without it, brand colors carry meaning (care types, difficulty).
 */
export function Sticker({ kind, color, size, illustrated = false }: { kind: StickerKind; color?: Token; size: number; illustrated?: boolean }) {
  const box = STICKER_BOX[kind]
  const shapes = stickerShapes(kind, color)
  return (
    <svg
      width={size}
      height={(size * box.h) / box.w}
      viewBox={`0 0 ${box.w} ${box.h}`}
      aria-hidden="true"
      focusable="false"
      overflow="visible"
    >
      <Shapes shapes={illustrated ? illustrate(shapes) : shapes} />
    </svg>
  )
}
