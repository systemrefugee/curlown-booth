import { useLayoutEffect, useRef } from 'react'
import { ARTICLES } from '../../../content/articles.ts'
import { Choyang } from '../../art/Choyang.tsx'
import { articlePhoto } from '../../content/reading.ts'
import { BIG_TITLE, READING_LOOK } from '../../content/readingLook.ts'
import { BOTTOM_BAR } from '../../ui/layout.ts'
import { BLUR_PX, BLUR_RANGE, BLUR_SCALE, HEAD_H, HEAD_RANGE, HEAD_SOLID, SCROLL_MIN, scrollShare } from './articleScroll.ts'
import { ListBack } from './parts.tsx'
import { PageFade } from './PageFade.tsx'

/**
 * The article page as in 글 예시.ai (12/06 round 14): the photo full width at the top (the whole 16:9 frame), ☰ 목록
 * over its top left, the title in SD Choyang (61 px, the file's line breaks) and the body in Pyeojin (32 px on a
 * 50 px pitch, 22 px between paragraphs; a quote is a paragraph like the others, as in the file), fading out into
 * the nav at the bottom. A lemon page (scheme base). The page scrolls as one: the photo goes up with it, blurring,
 * under the header that comes in behind 목록 (articleScroll.ts). It is its own scroll area (tab-body), so Page
 * (Tabs.tsx) gives it the whole page.
 */
export function ArticleDetail({ id, onBack, className = '' }: { id: string; onBack(): void; className?: string }) {
  const a = ARTICLES.find((x) => x.id === id)
  const look = READING_LOOK[id]
  const photo = articlePhoto(id)
  const body = useRef<HTMLDivElement>(null)
  const blur = useRef<HTMLImageElement>(null)
  const head = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = body.current
    if (!el) return
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    const apply = () => {
      const y = el.scrollTop
      if (blur.current) blur.current.style.opacity = String(scrollShare(y, BLUR_RANGE, reduced))
      // a photo dark at its top left has the header from the start, or 목록 would not read on it
      if (head.current) head.current.style.opacity = look?.darkCorner ? '1' : String(scrollShare(y, HEAD_RANGE, reduced))
    }
    apply()
    el.addEventListener('scroll', apply, { passive: true })
    return () => el.removeEventListener('scroll', apply)
  }, [look])

  return (
    <>
      <div
        ref={body}
        data-testid="tab-body"
        className={`relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-none ${className}`}
        style={{ marginBottom: BOTTOM_BAR }}
      >
        {/* a short article still scrolls far enough for the photo to go under the header (as the scrolled file shows) */}
        <div style={{ minHeight: `calc(100% + ${SCROLL_MIN}px)` }}>
          {photo && (
            <div className="relative aspect-video w-full overflow-hidden bg-obj" data-testid="article-top">
              <img src={photo} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} data-testid="article-top-photo" />
              <img
                ref={blur}
                src={photo}
                alt=""
                aria-hidden
                className="absolute inset-0 h-full w-full object-cover"
                style={{ filter: `blur(${BLUR_PX}px)`, transform: `scale(${BLUR_SCALE})`, opacity: 0, willChange: 'opacity' }}
                draggable={false}
                data-testid="article-top-blur"
              />
            </div>
          )}
          {/* the file: the title's first baseline 108 px under the photo, the body's 86 px under the title's last */}
          <div className="px-[75.5px] pb-[150px] pt-[53px]">
            {a && look ? (
              <Choyang
                lines={look.page}
                pitch={BIG_TITLE.pitch / BIG_TITLE.size}
                className="text-burgundy"
                style={{ fontSize: BIG_TITLE.size }}
                data-testid="detail-title"
              />
            ) : (
              <p className="text-heading" data-testid="detail-title">
                {a?.title ?? '글을 찾을 수 없어요'}
              </p>
            )}
            <div className="mt-[38px] flex flex-col gap-[22px] font-pyeojin text-[31.9px] font-medium leading-[49.9px]">
              {a?.body.map((b, i) => (
                <p key={i} className="break-keep" data-testid={b.kind === 'quote' ? 'article-quote' : undefined}>
                  {b.text}
                </p>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div
        ref={head}
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 z-[1]"
        style={{
          height: HEAD_H,
          background: `linear-gradient(to bottom, var(--scheme-page) ${HEAD_SOLID}px, transparent)`,
          opacity: 0,
          willChange: 'opacity',
        }}
        data-testid="article-head"
      />
      <ListBack onPress={onBack} />
      <PageFade />
    </>
  )
}
