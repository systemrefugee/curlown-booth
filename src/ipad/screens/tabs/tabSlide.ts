// The tabs slide sideways (owner, 12/06 round 13): a tap on the nav pushes the next page in from the side its tab is on,
// and a sideways swipe anywhere drags the pages with the finger. Pure logic, for the node tests.
import type { Tab } from '../../state.ts'
import { AXIS_LOCK, TURN_SPEED } from '../swipe.ts'

/** The tabs in the nav's order, left to right. */
export const TAB_ORDER: readonly Tab[] = ['today', 'recipes', 'reading', 'mycurl']

/** A tap's slide, and a swipe's from wherever it was let go, take at most this long (ease-out). */
export const SLIDE_MS = 380
/** A swipe let go short of a commit springs back in this long. */
export const SPRING_MS = 260
/** Let go past this share of the width, a swipe goes to the next tab… */
export const COMMIT_SHARE = 0.25
/** …or flicked this fast (px per ms) its way, past a short way. */
export const FLICK_SPEED = TURN_SPEED
/** Past either end (no tab before 오늘 nor after 내 컬), the page gives this much of the finger's way. */
export const EDGE_GIVE = 0.2

/** The tab beside `tab`: +1 is the next (to the right), -1 the previous; null past the ends. */
export function neighbour(tab: Tab, dir: 1 | -1): Tab | null {
  const i = TAB_ORDER.indexOf(tab) + dir
  return i >= 0 && i < TAB_ORDER.length ? TAB_ORDER[i] : null
}

/** Which way a slide from `from` to `to` goes: +1 when the new page comes in from the right (a later tab). */
export const slideDir = (from: Tab, to: Tab): 1 | -1 => (TAB_ORDER.indexOf(to) > TAB_ORDER.indexOf(from) ? 1 : -1)

/** A finger `dx` px sideways (left negative) shows the tab beside: the next one for a swipe left. */
export const swipeDir = (dx: number): 1 | -1 => (dx < 0 ? 1 : -1)

/** Where the page sits for a finger `dx` px sideways: with it, 1:1, or held back past the ends. */
export const dragOffset = (dx: number, hasNeighbour: boolean) => (hasNeighbour ? dx : dx * EDGE_GIVE)

/**
 * On letting go `dx` px sideways at `speed` px per ms (right positive): does it go to the tab beside? Past a quarter
 * of the width, or flicked its way past a short way, and only where there is a tab.
 */
export function swipeCommits(dx: number, width: number, speed: number, hasNeighbour: boolean): boolean {
  if (!hasNeighbour || dx === 0) return false
  if (Math.abs(dx) >= width * COMMIT_SHARE) return true
  return Math.abs(dx) >= AXIS_LOCK * 2 && Math.abs(speed) >= FLICK_SPEED && Math.sign(speed) === Math.sign(dx)
}

/** How long the rest of a slide takes, from `share` of the way (0 for a tap): what's left of SLIDE_MS, at least 160 ms. */
export const slideMs = (share: number) => Math.round(Math.max(160, SLIDE_MS * (1 - Math.min(1, Math.abs(share)))))
