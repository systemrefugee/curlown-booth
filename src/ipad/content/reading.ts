// Reading tab: one article picked by curl type, the rest in the owner's file's gallery order (readingLook.ts).
import { parseKey } from '../../booth/result.ts'
import type { CurlKey, LabelKey } from '../../booth/result.ts'
import { ARTICLES } from '../../content/articles.ts'
import type { Article } from '../../content/articles.ts'
import { GALLERY_ORDER } from './readingLook.ts'

const PICK: Record<CurlKey, string> = {
  Q: 'article-growing',
  N: 'article-check',
  W: 'article-afternoon',
  C: 'article-cast',
  S: 'article-towel',
}

export function todaysArticle(key: LabelKey): Article {
  const id = PICK[parseKey(key).curl]
  return ARTICLES.find((a) => a.id === id)!
}

/**
 * The gallery: every article but today's, in the file's order (12/06 round 14). The file lays out eleven tiles,
 * alternately in the left and the right column, and has no protein; protein, last in the order, takes today's place,
 * so each of the others keeps its column and its neighbours whichever article is today's.
 */
export function articleList(key: LabelKey): Article[] {
  const today = todaysArticle(key).id
  const ids = GALLERY_ORDER.filter((id) => id !== today)
  const at = GALLERY_ORDER.indexOf(today)
  if (at >= 0 && at < ids.length) ids.splice(at, 0, ids.pop()!)
  return ids.map((id) => ARTICLES.find((a) => a.id === id)!)
}

/** The gallery's two columns: the list alternately left and right, as in the file. */
export function galleryColumns<T>(list: readonly T[]): [T[], T[]] {
  return [list.filter((_, i) => i % 2 === 0), list.filter((_, i) => i % 2 === 1)]
}

/**
 * The owner's photo for each article (exhibition/ipad-reading-photos.md): 1920×1080 webp in public/reading/, named by
 * article id, relative like the product photos so they resolve under /curlown/ and the service worker caches them.
 * Each sits in its gallery tile and in 오늘의 한 편 where the owner's file puts it (readingLook.ts), and fills the top
 * of the article page whole (16:9).
 */
export const ARTICLE_PHOTOS: readonly string[] = [
  'article-order',
  'article-growing',
  'article-chop',
  'article-boundary',
  'article-sulfate',
  'article-comb',
  'article-check',
  'article-afternoon',
  'article-cast',
  'article-half',
  'article-towel',
  'article-protein',
]

export function articlePhoto(id: string): string | undefined {
  return ARTICLE_PHOTOS.includes(id) ? `reading/${id}.webp` : undefined
}
