import { Pattern } from '../art/Art.tsx'
import { textureKo, texturePattern } from '../content/products.ts'
import { MineMark } from './Own.tsx'
import { Squircle } from './Squircle.tsx'

export interface ProductCardProps {
  name: string
  brand: string
  why: string
  /** The data's texture word (English, or 'unknown'); shown in Korean. */
  texture: string
  /** Product photos are the only photographs allowed in the app. */
  photo?: string
  size: 'l' | 'm'
  /** The visitor's own product (가지고 있어요): marked 내 제품. */
  mine?: boolean
  /** Room for every line (내 제품 and the texture word): a recipe's cards are then one height (see ProductCard). */
  room?: boolean
  onPress?(): void
}

// The photo slot is the same box with or without a photo, so rows of cards line up.
const SLOT = {
  s: 'h-[104px] w-[104px] shrink-0 justify-center',
  m: 'h-[132px] w-[132px] shrink-0 justify-center',
  l: 'h-[240px] w-full justify-start',
} as const
const CHIP = { s: 'px-3 py-0.5 text-caption', m: 'px-4 py-1 text-caption', l: 'px-4 py-2 text-heading' } as const

/**
 * Every product photo is a cut-out with the same empty margin round it: 3.75 % of the image on its long side (18 px of
 * 480; measured on all 103, today-design/work/photomargins.py). In a slot the photo is drawn that much larger, so what
 * shows fills the slot's height or width, and the slot's edge is where the bottle is (owner, 12/05 round 8: the boxes'
 * gaps are measured on what you see). In the 재료 rows (s) it sits on the slot's bottom: that is the row's last ink.
 */
const PHOTO_BLEED = { s: 'absolute -inset-[4.3px] h-[calc(100%+8.6px)] w-[calc(100%+8.6px)] object-bottom', m: 'absolute -inset-[5.4px] h-[calc(100%+10.8px)] w-[calc(100%+10.8px)]', l: '' } as const

/**
 * The product photo (a transparent cut-out, sitting straight on the card), or, for the many products with no photo,
 * a texture card: a squircle filled with the texture's pattern and the texture's Korean word (spec 5.10).
 */
export function ProductVisual({ photo, texture, name, size }: { photo?: string; texture: string; name: string; size: keyof typeof SLOT }) {
  const word = textureKo(texture)
  return (
    <div className={`${SLOT[size]} relative flex items-center`} data-testid={photo ? 'product-photo' : 'product-texture'}>
      {photo ? (
        <img src={photo} alt={name} className={size === 'l' ? 'max-h-full max-w-full object-contain' : `max-h-none max-w-none object-contain ${PHOTO_BLEED[size]}`} draggable={false} />
      ) : (
        <Squircle className="flex aspect-square h-full items-center justify-center overflow-hidden">
          <Pattern index={texturePattern(texture)} className="absolute inset-0 h-full w-full" />
          {word && (
            <Squircle className={`bg-cream font-semibold text-burgundy ${CHIP[size]}`}>
              {word}
            </Squircle>
          )}
        </Squircle>
      )}
    </div>
  )
}

/**
 * The brand, name, reason and (with a photo) texture word. Full-strength colour: the hierarchy is size and weight.
 * `mine` puts 내 제품 above them, its check in `check` (the colour behind the text).
 *
 * The column's first and last lines give up the room their line boxes keep above and below the letters (measured,
 * today-design/work/leads8.mjs: 내 제품 2 px over its check, the brand 5.5 px over its letters; the reason 8 px under its
 * letters, the texture word 6.5 px), so the column's box is its ink and a card can centre it exactly.
 */
export function ProductText({ brand, name, why, word, mine, check }: { brand: string; name: string; why: string; word: string; mine?: boolean; check?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 text-left" data-testid="product-text">
      {mine && <MineMark check={check} className="first:-mt-[2px]" />}
      <span className="font-latin text-caption font-medium first:-mt-[5.5px]" data-line="brand">
        {brand}
      </span>
      <span className="text-heading font-semibold leading-tight" data-line="name">
        {name}
      </span>
      <span className="text-body leading-normal last:-mb-[8px]" data-line="why">
        {why}
      </span>
      {word && (
        <span className="text-caption last:-mb-[6.5px]" data-line="word">
          {word}
        </span>
      )}
    </div>
  )
}

/**
 * A product with its reason and texture. No prices, no commerce badges.
 *
 * The box (owner, 12/05 rounds 7–8): the photo (or texture card) and the text are centred in it, and its padding is
 * ipad.css's pad-box: 24 px of ink gap at the top and sides, 26 at the bottom. Both the photo and the text column are
 * their ink (above), so that is what you see, and a line more or less (내 제품, the texture word) only moves the content
 * to stay centred: it never eats the bottom gap. A card is at least the photo slot's height; `room` makes it as tall as
 * one with every line (내 제품 and the texture word too), so a recipe's cards are all one height (Recipe.tsx, Steps.tsx).
 * In a list, the list makes its cards one height (MyCurl.tsx: auto-rows-fr, the card stretched in its row).
 */
export function ProductCard({ name, brand, why, texture, photo, size, mine, room, onPress }: ProductCardProps) {
  const large = size === 'l'
  // A texture card already shows the word; with a photo it goes under the reason, and only when there is one.
  const word = photo ? textureKo(texture) : ''
  const body = (
    <>
      <ProductVisual photo={photo} texture={texture} name={name} size={size} />
      <ProductText brand={brand} name={name} why={why} word={word} mine={mine} check="var(--color-obj)" />
    </>
  )
  const cls = `pad-box flex w-full bg-obj text-on-obj ${large ? 'flex-col gap-5' : 'flex-row items-center gap-5'} ${room ? 'min-h-[216px]' : 'min-h-[182px]'}`
  return onPress ? (
    <Squircle as="button" className={`${cls} active:opacity-80`} onClick={onPress} data-testid="product-card">
      {body}
    </Squircle>
  ) : (
    <Squircle className={cls} data-testid="product-card">
      {body}
    </Squircle>
  )
}

/** Whether a set of cards needs `room`: one of them shows both 내 제품 and the texture word (a photo with a texture). */
export const needsRoom = (cards: { mine?: boolean; photo?: string; texture: string }[]) => cards.some((c) => c.mine && c.photo && textureKo(c.texture))
