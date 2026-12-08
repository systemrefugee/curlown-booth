import type { CSSProperties } from 'react'
import type { Article } from '../../../content/articles.ts'
import { Choyang } from '../../art/Choyang.tsx'
import { CHOYANG } from '../../art/choyang.generated.ts'
import { articleList, articlePhoto, galleryColumns, todaysArticle } from '../../content/reading.ts'
import { BIG_TITLE, HERO, READING_LOOK, TILE_RADIUS, TILE_TITLE } from '../../content/readingLook.ts'
import type { Detail, Visit } from '../../state.ts'
import { H } from './parts.tsx'

/**
 * 읽을거리 as the owner's file lays it out (symbol_261126_1읽을거리.ai; 12/06 round 14): the burgundy page, TODAY'S READ
 * over a big rounded card with the photo and its title in SD Choyang, then MORE TO READ, a two-column gallery of
 * rounded photo tiles of different heights, each title on its photo where the file puts it. Margins and gaps are
 * the file's (px at 1024 wide), the columns made even: 72 px from both edges, 40 px between them.
 */
const GAP_X = 40
/** Between two tiles in a column (the file has 50.6 on the left and 43 on the right). */
const GAP_Y = 46
/** From 오늘의 한 편's card to MORE TO READ's top (the file: 843.7 -> 1006.4). */
const TO_MORE = 162.7
/** From a heading's subline box to the card (the file: 오늘의 한 편's baseline 145.5, the card 210.4) and to the tiles (지난 글 1080.3, 1134). */
const UNDER_TODAY = 64
const UNDER_MORE = 53

const pct = (v: number, of: number) => `${(v / of) * 100}%`

/**
 * A photo in its box where the file puts it: left, top, width and height of the box's. A pixel larger all round, so
 * the box's ground never shows as a hairline at a clipped edge.
 */
function Photo({ id, at, box }: { id: string; at: readonly [number, number, number, number]; box: readonly [number, number] }) {
  const [x, y, w, h] = at
  return (
    <img
      src={articlePhoto(id)}
      alt=""
      className="absolute max-w-none object-cover"
      style={{
        left: `calc(${pct(x, box[0])} - 1px)`,
        top: `calc(${pct(y, box[1])} - 1px)`,
        width: `calc(${pct(w, box[0])} + 2px)`,
        height: `calc(${pct(h, box[1])} + 2px)`,
      }}
      draggable={false}
      decoding="async"
      data-testid="article-photo"
    />
  )
}

/** A gallery tile: the photo in its rounded box, the title on it (29.34 px), the whole tile one button. */
function Tile({ article, onPress, testid }: { article: Article; onPress(): void; testid: string }) {
  const look = READING_LOOK[article.id]
  const t = look.title
  const at: CSSProperties = t.bottom
    ? { bottom: TILE_TITLE.bottom - CHOYANG.descent * TILE_TITLE.size }
    : { top: TILE_TITLE.top - CHOYANG.ascent * TILE_TITLE.size }
  if (t.align === 'left') at.left = t.x
  else if (t.align === 'right') at.right = t.x
  else Object.assign(at, { left: '50%', transform: 'translateX(-50%)' })
  return (
    <button
      type="button"
      className="relative block w-full overflow-hidden bg-obj active:opacity-80"
      style={{
        aspectRatio: `${look.box[0]} / ${look.box[1]}`,
        borderRadius: TILE_RADIUS,
      }}
      onClick={onPress}
      data-testid={testid}
      data-article={article.id}
    >
      <Photo id={article.id} at={look.photo} box={look.box} />
      <Choyang
        lines={look.lines}
        pitch={TILE_TITLE.pitch / TILE_TITLE.size}
        step={(t.step ?? 0) / TILE_TITLE.size}
        align={t.align}
        className={`absolute ${t.light ? 'text-lemon-page' : 'text-burgundy'}`}
        style={{ ...at, fontSize: TILE_TITLE.size }}
        data-testid="tile-title"
      />
    </button>
  )
}

/** 오늘의 한 편: the photo full height in the big card, from its left (or where readingLook puts it), the title at 61 px. */
function Hero({ article, onPress }: { article: Article; onPress(): void }) {
  const look = READING_LOOK[article.id]
  const hero = look.hero ?? { x: 0, side: 'left' as const }
  const [bw, bh] = HERO.box
  return (
    <button
      type="button"
      className="relative block w-full overflow-hidden bg-obj active:opacity-80"
      style={{ aspectRatio: `${bw} / ${bh}`, borderRadius: HERO.radius }}
      onClick={onPress}
      data-testid="today-article"
      data-article={article.id}
    >
      <Photo id={article.id} at={[hero.x, 0, (bh * 16) / 9, bh]} box={HERO.box} />
      <Choyang
        lines={look.lines}
        pitch={BIG_TITLE.pitch / BIG_TITLE.size}
        align={hero.side}
        className="absolute text-burgundy"
        style={{
          top: HERO.top - CHOYANG.ascent * BIG_TITLE.size,
          [hero.side]: HERO.x,
          fontSize: BIG_TITLE.size,
        }}
        data-testid="hero-title"
      />
    </button>
  )
}

/** Scheme c: a burgundy page with lemon headings. No reading times. */
export function Reading({ visit, open }: { visit: Visit; open(d: Detail): void }) {
  const today = todaysArticle(visit.key)
  const columns = galleryColumns(articleList(visit.key))
  return (
    <div className="mx-3" data-testid="reading">
      <H en="todays-read" ko="오늘의 한 편" style={{ marginBottom: UNDER_TODAY }} />
      <Hero article={today} onPress={() => open({ kind: 'article', id: today.id })} />

      <H en="more-to-read" ko="지난 글" style={{ marginTop: TO_MORE, marginBottom: UNDER_MORE }} />
      <div className="flex items-start" style={{ gap: GAP_X }} data-testid="gallery">
        {columns.map((col, k) => (
          <div key={k} className="flex min-w-0 flex-1 flex-col" style={{ gap: GAP_Y }} data-testid="gallery-column">
            {col.map((a) => (
              <Tile key={a.id} article={a} onPress={() => open({ kind: 'article', id: a.id })} testid={`article-${a.id}`} />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
