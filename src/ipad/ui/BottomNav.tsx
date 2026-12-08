import { NavIcon } from '../art/Art.tsx'
import type { NavIconName } from '../art/design.generated.ts'
import type { Action, AppState, Tab } from '../state.ts'
import { BOTTOM_BAR } from './layout.ts'

const ITEMS: { id: Tab | 'home'; label: string; icon: NavIconName | 'home' }[] = [
  { id: 'today', label: '오늘', icon: 'today' },
  { id: 'recipes', label: '레시피', icon: 'recipes' },
  { id: 'reading', label: '읽을거리', icon: 'reading' },
  { id: 'mycurl', label: '내 컬', icon: 'mycurl' },
  { id: 'home', label: '처음으로', icon: 'home' },
]

/** Five equal columns, centred: the 오늘 file's item spacing (139.6 pt) scaled. */
const COL = 195
/**
 * The icons and labels (owner, 12/06 round 9: "조금씩 작게", after the 오늘 file): the file is 1554 px tall at the screen's
 * width and the screen 1366, so its nav (55 px icons, 29 px labels 29 px under them, the labels' foot 58 px over the
 * edge) is 1366/1554 of that next to the screen's height: 0.88, so 48 px icons and 25 px labels 25 px under them, the
 * labels' foot ~53 px over the edge. The bar and its touch areas stay as they are (176 px, a fifth of the width each).
 */
export const NAV_SCALE = 0.88
const ICON_BOX = Math.round(58 * NAV_SCALE)

/**
 * The bottom nav, as in the 오늘 file: an icon and a label per item, the selected one in the page's text colour, the
 * others in the scheme's soft colour (ipad.css, --color-nav-off). On the tabs it has all five items; on the label only
 * 처음으로, in its usual place (owner, 12/05 evening); on the recipe only 처음으로 too, in the first column (the 첫레시피
 * file, round 9: [레시피 시작] has the right end). 처음으로 asks before it ends the visit
 * (HomePrompt.tsx; owner, 12/05 round 4). Alone it is in the full text colour, burgundy, not the soft one (12/05 round 5).
 *
 * Changing tab cross-fades the items' colours (200 ms) and the bar's own background with the pages sliding over it
 * (380 ms on the slide's own curve; screens/tabs/Tabs.tsx; owner, 12/06 round 13); at once with reduced motion. No
 * underline marker (owner, 12/05 round 3).
 *
 * Its solid background is also what hides the camera's video for visitors (CameraLayer sits under every screen, at
 * the bottom left; ui/layout.ts).
 */
export function BottomNav({ state, dispatch }: { state: AppState; dispatch(a: Action): void }) {
  const full = state.screen === 'tabs'
  const selected = full ? ITEMS.findIndex((it) => it.id === state.tab) : -1
  const homeFirst = state.screen === 'recipe'
  return (
    <nav
      data-testid="bottom-nav"
      className="absolute inset-x-0 bottom-0 z-[5] flex justify-center bg-page transition-[background-color] duration-[380ms] ease-[cubic-bezier(0.22,0.8,0.32,1)] motion-reduce:transition-none"
      style={{ height: BOTTOM_BAR }}
    >
      <div className="grid h-full grid-cols-5" style={{ width: COL * ITEMS.length }}>
        {ITEMS.map((it, i) =>
          full || it.id === 'home' ? (
            <button
              key={it.id}
              type="button"
              className={`flex h-full flex-col items-center pt-[26px] transition-colors duration-200 ease-out motion-reduce:transition-none ${
                i === selected || !full ? 'text-ink' : 'text-nav-off'
              } active:opacity-60`}
              style={it.id === 'home' && homeFirst ? { gridColumnStart: 1, gridRowStart: 1 } : undefined}
              onClick={() => dispatch(it.id === 'home' ? { type: 'askHome' } : { type: 'tab', tab: it.id })}
              data-testid={it.id === 'home' ? 'home' : `tab-${it.id}`}
              aria-current={i === selected ? 'page' : undefined}
            >
              <span className="flex items-end" style={{ height: ICON_BOX }}>
                <NavIcon name={it.icon} scale={NAV_SCALE} />
              </span>
              <span className="mt-[23px] text-sub font-medium leading-none">{it.label}</span>
            </button>
          ) : (
            <span key={it.id} aria-hidden="true" style={homeFirst ? { gridRowStart: 1 } : undefined} />
          ),
        )}
      </div>
    </nav>
  )
}
