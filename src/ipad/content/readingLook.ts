// 읽을거리 as the owner's files lay it out (BI정리/symbol_261126_1읽을거리.ai and 글 예시.ai; 12/06 round 14): each
// article's title as the file breaks it, its gallery tile (the box, the photo's place in it, where the title sits) and
// its 오늘의 한 편 card. No imports, so scripts/ipad/words.py can read the titles (scripts/ipad/choyangLines.ts) and set
// them in SD Choyang outlines (art/choyang.generated.ts; the font itself is never shipped).
//
// Numbers are the file's px at 1024 wide (the iPad's width; 739 pt artboards x 1.386).

export interface TileTitle {
  /** left: the first line's pen at x from the box's left; right: the lines end x from its right; center: centred. */
  align: 'left' | 'right' | 'center'
  x?: number
  /** px each line starts further right than the one above (the file's stepped titles). */
  step?: number
  /** The last baseline TITLE_BOTTOM above the box's bottom, not the first TITLE_TOP below its top. */
  bottom?: boolean
  /** Light lemon (#FFFEF5) on a darker photo, not burgundy. */
  light?: boolean
}

export interface ReadingLook {
  /** The title in the gallery and on 오늘의 한 편, line by line as the file sets it. */
  lines: readonly string[]
  /** The title on the article page (61 px, the page's width): one or two lines. */
  page: readonly string[]
  /** The gallery tile in the file: width, height. */
  box: readonly [number, number]
  /** The 16:9 photo in that box: left, top, width, height (the file's crop: a negative left shows the photo's middle). */
  photo: readonly [number, number, number, number]
  title: TileTitle
  /**
   * 오늘의 한 편 (the five articles a curl type can pick): the photo's left in the card (0 or less: the file's card
   * shows the photo's left 77 %, full height) and the side the title is on. Only check's is in the file.
   */
  hero?: { x: number; side: 'left' | 'right' }
  /** The photo's top left is dark (hair), so 목록 gets the page's header behind it from the start (ArticleDetail). */
  darkCorner?: boolean
}

/** Tile titles: SD Choyang 29.34 px on a 33.8 px pitch, the first baseline 60.7 px below the box's top (or the last 36.1 above its bottom). */
export const TILE_TITLE = {
  size: 29.34,
  pitch: 33.8,
  top: 60.7,
  bottom: 36.1,
  inset: 35.4,
} as const
/** 오늘의 한 편 and the article page: SD Choyang 61 px on a 73.2 px pitch. */
export const BIG_TITLE = { size: 61, pitch: 73.2 } as const
/** 오늘의 한 편's card in the file (870 x 633.3, 66 px corners) and its title: the pen 63.8 px in, the first baseline 116.5 down. */
export const HERO = {
  box: [870, 633.3],
  radius: 66.1,
  x: 63.8,
  top: 116.5,
} as const
/** The gallery tiles' corners (circular, 70.6 px in the file). */
export const TILE_RADIUS = 70.6

const STD: readonly [number, number] = [416.7, 331.3]

/**
 * The file's gallery, in its order: alternately left and right column (comb left, check right, afternoon left…).
 * The file has eleven tiles and no protein; the app's gallery is every article but 오늘의 한 편, so protein takes the
 * place of whichever article is today's (reading.ts, articleList) and the file's arrangement holds.
 */
export const READING_LOOK: Record<string, ReadingLook> = {
  'article-comb': {
    lines: ['곱슬머리', '제대로', '빗기'],
    page: ['곱슬머리 제대로 빗기'],
    box: STD,
    photo: [-109.3, -10.2, 624.8, 351.7],
    title: { align: 'right', x: 35.4 },
  },
  'article-check': {
    lines: ['곱슬일까,', '손상일까?', '내 머리', '구분법'],
    page: ['곱슬일까, 손상일까?', '내 머리 구분법'],
    box: STD,
    photo: [-6.6, -4.8, 608.7, 342.5],
    title: { align: 'left', x: 35.4 },
    hero: { x: 0, side: 'left' },
  },
  'article-afternoon': {
    lines: ['컬이', '풀리는', '나른한', '오후에는'],
    page: ['컬이 풀리는', '나른한 오후에는'],
    box: STD,
    photo: [-7.1, -8.9, 617.5, 347.5],
    title: { align: 'left', x: 35.4 },
    hero: { x: 0, side: 'left' },
  },
  'article-order': {
    lines: ['비밀 레시피는 없어요,', '순서가 있을 뿐'],
    page: ['비밀 레시피는 없어요,', '순서가 있을 뿐'],
    box: [416.7, 486.3],
    photo: [-370, -3, 923, 519.5],
    title: { align: 'left', x: 35.4 },
  },
  'article-sulfate': {
    lines: ['설페이트프리가 다 순한 건', '아니에요'],
    page: ['설페이트프리가 다 순한 건', '아니에요'],
    box: STD,
    photo: [-51, 0, 588.7, 331.3],
    title: { align: 'center', bottom: true, light: true },
  },
  'article-towel': {
    lines: ['마이크로', '파이버', '타월이', '다른', '이유'],
    page: ['마이크로 파이버 타월이', '다른 이유'],
    box: [415.6, 331.3],
    photo: [0, 0, 642.2, 361.4],
    title: { align: 'left', x: 35.4 },
    hero: { x: -255.2, side: 'right' },
  },
  'article-growing': {
    lines: ['자라는', '중인', '머리를', '대하는', '법'],
    page: ['자라는 중인 머리를', '대하는 법'],
    box: STD,
    photo: [-242.1, -8.5, 658.8, 370.8],
    title: { align: 'left', x: 267.9, step: 7.25 },
    hero: { x: 0, side: 'left' },
  },
  'article-chop': {
    lines: ['스몰 찹 vs 빅 찹,', '언제 자를까'],
    page: ['스몰 찹 vs 빅 찹,', '언제 자를까'],
    box: [416.7, 471.1],
    photo: [-389.3, 0, 842.4, 474.1],
    title: { align: 'right', x: 35.4 },
    darkCorner: true,
  },
  'article-boundary': {
    lines: ['매직 졸업 중,', '경계는 언제', '다듬죠?'],
    page: ['매직 졸업 중,', '경계는 언제 다듬죠?'],
    box: [416.7, 362.1],
    photo: [-168.5, -6.2, 654.5, 368.3],
    title: { align: 'left', x: 206.1, step: 19.08 },
    darkCorner: true,
  },
  'article-half': {
    lines: ['반은 펴지고', '반은 컬,', '반반 머리', '다루기'],
    page: ['반은 펴지고 반은 컬,', '반반 머리 다루기'],
    box: [416.7, 331.2],
    photo: [-169.6, -2.1, 624.8, 351.7],
    title: { align: 'left', x: 219.95, step: 13.17 },
  },
  'article-cast': {
    lines: ['젤', '캐스트,', '부숴야', '완성'],
    page: ['젤 캐스트,', '부숴야 완성'],
    box: [416.7, 362.3],
    photo: [-214.4, -6, 657.2, 369.9],
    title: { align: 'left', x: 269.4, step: 11.36 },
    hero: { x: 0, side: 'left' },
  },
  // not in the file: the whole frame (16:9), so both hands keep their fingertips; the title between them, at the bottom
  'article-protein': {
    lines: ['단백질,', '많을수록', '좋을까요?'],
    page: ['단백질,', '많을수록 좋을까요?'],
    box: [416.7, 234.4],
    photo: [0, 0, 416.7, 234.4],
    title: { align: 'center', bottom: true },
  },
}

/** The file's order of the gallery (protein, not in the file, last). */
export const GALLERY_ORDER = Object.keys(READING_LOOK)

/** The title as one string (screen readers, the checks). */
export const titleText = (lines: readonly string[]) => lines.join(' ')

/** Every line set in SD Choyang: the generator outlines exactly these. */
export function choyangLines(): string[] {
  return [...new Set(Object.values(READING_LOOK).flatMap((l) => [...l.lines, ...l.page]))]
}
