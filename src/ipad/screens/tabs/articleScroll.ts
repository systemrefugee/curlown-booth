// The article page's photo giving way as the page scrolls (owner, 12/06 round 14: "스크롤하면 썸네일 흐려지게"), in px of
// scroll; ArticleDetail.tsx draws it. Pure, so the node tests and the check can read it.
//
// The photo scrolls with the page; a blurred copy over it fades in over BLUR_RANGE, and the page's header (the lemon
// band behind ☰ 목록 in 글 예시 - 스크롤했을때.ai: solid to HEAD_SOLID, gone at HEAD_H) over HEAD_RANGE. The scrolled
// file itself shows the photo fading under that band, not blurred; the blur is the owner's word. With reduced motion
// nothing follows the finger: past REDUCED_AT the page simply has the scrolled look.
//
// Both are opacity on a layer of its own, set as the page scrolls. The blur is a fixed filter, drawn once, so WebKit
// only blends two finished layers per frame; a blur radius that followed the scroll would redraw the blur every frame.
// The copy is a little larger than the photo (BLUR_SCALE), so its soft edges stay outside the frame.

export const BLUR_PX = 16
export const BLUR_SCALE = 1.08
export const BLUR_RANGE = 320
export const HEAD_RANGE = 220
export const REDUCED_AT = 120
export const HEAD_SOLID = 82
export const HEAD_H = 186
/** The least the page scrolls: the 16:9 photo (576 px at 1024 wide) up under the header's end. */
export const SCROLL_MIN = 576 - HEAD_H

/** How far along a range a scroll is, 0 to 1; with reduced motion only 0 or 1, at REDUCED_AT. */
export function scrollShare(y: number, range: number, reduced: boolean): number {
  if (reduced) return y > REDUCED_AT ? 1 : 0
  return Math.min(1, Math.max(0, y / range))
}
