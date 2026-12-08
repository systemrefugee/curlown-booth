import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { describe, parseKey } from '../../booth/result.ts'
import { minLabel } from '../art/phrases.ts'
import { Styrene } from '../art/Styrene.tsx'
import { Word } from '../art/Word.tsx'
import { buildRecipe } from '../content/recipe.ts'
import { PRODUCTS } from '../content/products.ts'
import { BleedStrand, strandLoops } from '../ui/BleedStrand.tsx'
import { Button } from '../ui/Button.tsx'
import { nearestLoop } from '../ui/loops.ts'
import { BOTTOM_BAR } from '../ui/layout.ts'
import { needsRoom, ProductCard } from '../ui/ProductCard.tsx'
import { Squircle } from '../ui/Squircle.tsx'
import { readProgress } from './labelLogic.ts'
import type { ScreenProps } from './types.ts'

// The 첫레시피 file (BI정리/symbol_261126_1Artboard 11 copy 3_첫레시피.ai; owner, 12/06 round 9), 1024 px wide like the
// screen. One column: the step numbers at 67 px, every line of text at 112 px, the product boxes from 106 to 918 px
// (106 px either side). The file is 1554 px tall and the screen 1366, so the list shows less of itself at once.

/** The CHEF'S TIP lines' highlighter: the light periwinkle behind the text, line by line (as ArticleDetail's quotes). */
const HIGHLIGHT = 'bg-periwinkle-page px-[3px] py-[0.5px] [-webkit-box-decoration-break:clone] [box-decoration-break:clone]'
/** The list's fades: how tall, at the bottom (the file's, above the buttons) and at the top (once it has scrolled). */
const FADE_BOTTOM = 110
const FADE_TOP = 40
/** The list has come to rest once no scroll came for this long: the strand then eases on to a whole loop. */
const SETTLE_MS = 150
/**
 * The buttons are centred on the nav's 처음으로 (its icon and label; BottomNav.tsx), as the file's [레시피 시작] is: 104 px
 * tall, 49 px over the edge.
 */
const BUTTONS_BOTTOM = BOTTOM_BAR - 23 - 104

export function Recipe({ state, dispatch }: ScreenProps) {
  const visit = state.visit
  const recipe = useMemo(() => (visit ? buildRecipe(visit.key, visit.stamps, PRODUCTS, visit.owned) : null), [visit])
  // the step cards are one height (owner, 12/05 round 8): room for 내 제품 and the texture word if one card has both
  const room = needsRoom((recipe?.steps ?? []).flatMap((s) => (s.pick ? [{ ...s.pick, mine: s.owned }] : [])))
  // the strand follows how far the visitor has read down the list, and once the list rests, eases on to the nearest
  // whole loop (owner, 12/06 round 11); the fades show where there is more
  const [read, setRead] = useState(0)
  const [moving, setMoving] = useState(false)
  const rest = useRef(0)
  useEffect(() => () => clearTimeout(rest.current), [])
  const [edge, setEdge] = useState({ up: false, down: false })
  const list = useRef<HTMLDivElement>(null)
  const scrolled = (el: HTMLElement) => {
    look(el)
    setMoving(true)
    clearTimeout(rest.current)
    rest.current = window.setTimeout(() => setMoving(false), SETTLE_MS)
  }
  const look = (el: HTMLElement) => {
    setRead(readProgress(el.scrollTop, el.scrollHeight, el.clientHeight))
    const up = el.scrollTop > 1
    const down = el.scrollTop < el.scrollHeight - el.clientHeight - 1
    setEdge((e) => (e.up === up && e.down === down ? e : { up, down }))
  }
  // measured on mount and on resize too: a list that fits never scrolls, so its strand must start complete
  useLayoutEffect(() => {
    const el = list.current
    if (!el) return
    const measure = () => look(el)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    for (const c of Array.from(el.children)) ro.observe(c)
    return () => ro.disconnect()
  }, [recipe])
  if (!visit || !recipe) return null
  const { curl } = parseKey(visit.key)
  // read to the end, it rests on the last whole loop on screen
  const shown = strandLoops(curl).visible
  const fade = (side: 'top' | 'bottom', on: boolean) => (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 transition-opacity duration-200 motion-reduce:transition-none ${side === 'top' ? 'top-0' : 'bottom-0'} ${on ? 'opacity-100' : 'opacity-0'}`}
      style={{
        height: side === 'top' ? FADE_TOP : FADE_BOTTOM,
        background: `linear-gradient(to ${side === 'top' ? 'top' : 'bottom'}, color-mix(in srgb, var(--color-page) 0%, transparent), var(--color-page) 85%)`,
      }}
      data-testid={`recipe-fade-${side}`}
      data-on={on ? 'true' : 'false'}
    />
  )

  return (
    // light tints on this screen (owner, 12/05 round 6): the product boxes and the tips light lavender, [앱 둘러보기]
    // light periwinkle with burgundy text; [레시피 시작] burgundy
    <div
      data-testid="screen-recipe"
      className="absolute inset-0 flex flex-col"
      style={{ '--scheme-obj': 'var(--color-lavender-page)', '--scheme-secondary': 'var(--color-periwinkle-page)' } as CSSProperties}
    >
      {/* RECIPE FOR C22, centred, the code on the light periwinkle highlighter (0.07 em before it, 0.14 em after,
          0.21 em over the caps, 0.17 em under the baseline, as in the file) */}
      <h1 className="flex shrink-0 items-end justify-center pt-[73px] text-headline" data-testid="recipe-head">
        <Word id="recipe-for" block />
        <span className="relative ml-[0.258em] block">
          <span aria-hidden="true" className="absolute -bottom-[0.17em] -left-[0.07em] -right-[0.14em] -top-[0.21em] bg-periwinkle-page" data-testid="recipe-code-mark" />
          <Styrene text={describe(visit.key).code} block className="relative" data-testid="recipe-code" />
        </span>
      </h1>
      {/* the strand across the screen with both ends off its edges (owner, 12/06 round 10: as the file crops it), drawn
          as the list is read; its straight run sits on the file's line (207 px) */}
      <div className="mt-[43px] flex h-[60px] shrink-0 flex-col justify-end">
        <BleedStrand curl={curl} loops={moving ? read * shown : nearestLoop(read * shown, shown)} track={moving} data-testid="recipe-strand" />
      </div>
      <div className="relative min-h-0 flex-1" style={{ marginBottom: BOTTOM_BAR }}>
        <div
          ref={list}
          className="h-full overflow-y-auto overscroll-none pb-[120px]"
          style={{ touchAction: 'pan-y', scrollbarWidth: 'none' }}
          data-testid="recipe-scroll"
          onScroll={(e) => scrolled(e.currentTarget)}
        >
          {/* CHEF'S TIP: a lavender dot, the words, and the recipe's method and amounts on the highlighter */}
          <section className="pl-[56px] pr-[106px] pt-[76px]" data-testid="recipe-summary">
            <div className="flex items-center">
              <span className="block h-[40px] w-[40px] shrink-0 rounded-full bg-lavender" />
              <Word id="chefs-tip" block className="ml-[19px] text-[31px]" />
            </div>
            <div className="mt-[15px] flex flex-col items-start pl-[56px]">
              <p className="text-sub font-medium leading-[46px]">
                <span className={HIGHLIGHT}>{recipe.method.join(' ')}</span>
              </p>
              <p className="text-sub font-medium leading-[46px]">
                <span className={HIGHLIGHT}>
                  제품 · {recipe.product} <span className="mx-1">×</span> 양 · {recipe.amount}
                </span>
              </p>
            </div>
          </section>
          {/* A step is not boxed: its number in the margin, its heading and lines on the column, its product box under
              them, then a big gap to the next step. */}
          {recipe.steps.map((s, i) => (
            <section key={s.n} className={`flex flex-col pl-[67px] pr-[106px] ${i ? 'mt-[60px]' : 'mt-[82px]'}`} data-testid={`recipe-step-${s.n}`}>
              <div className="flex items-baseline">
                <span className="w-[45px] shrink-0 text-headline leading-none">
                  <Styrene text={String(s.n)} />
                </span>
                {/* the file's title sits 3 px in and 7 px up from the number's baseline */}
                <span className="relative -top-[7px] ml-[3px] text-nav font-semibold leading-none">{s.title}</span>
                {s.minutes && (
                  <span className="ml-auto text-caption">
                    <Styrene text={minLabel(s.minutes)} />
                  </span>
                )}
              </div>
              <div className="mt-[9px] flex flex-col pl-[45px]">
                {s.lines.map((l, li) => (
                  <span key={`${li}:${l}`} className="text-sub leading-[46px]">
                    {l}
                  </span>
                ))}
              </div>
              {s.pick && (
                <div className="ml-[39px] mt-[28px]">
                  <ProductCard size="m" name={s.pick.name} brand={s.pick.brand} why={s.pick.why} texture={s.pick.texture} photo={s.pick.photo} mine={s.owned} room={room} />
                </div>
              )}
            </section>
          ))}
          {recipe.tips.length > 0 && (
            <Squircle className="mx-[106px] mt-[64px] flex flex-col gap-2 bg-obj p-6" data-testid="recipe-tips">
              <span className="text-heading font-semibold">내 도장 팁</span>
              {recipe.tips.map((t) => (
                <span key={t} className="text-body leading-normal">
                  {t}
                </span>
              ))}
            </Squircle>
          )}
        </div>
        {fade('top', edge.up)}
        {fade('bottom', edge.down)}
      </div>
      {/* The buttons sit on the nav's band, at its right end (the file's [레시피 시작 ›]; 처음으로 has the left end),
          their top on the icons' line. [앱 둘러보기] is not in the file: it stays, the light one, before it. */}
      <div className="absolute right-[54px] z-[6] flex items-center gap-4" style={{ bottom: BUTTONS_BOTTOM }} data-testid="recipe-buttons">
        <Button kind="secondary" size="bar" onPress={() => dispatch({ type: 'recipeDone' })} data-testid="recipe-done">
          앱 둘러보기
        </Button>
        <Button kind="primary" size="bar" forward onPress={() => dispatch({ type: 'open', detail: { kind: 'steps', recipeId: 'mine' } })} data-testid="recipe-steps">
          레시피 시작
        </Button>
      </div>
    </div>
  )
}
