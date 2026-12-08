import type { ReactNode } from 'react'
import { useStore } from '../app/StoreContext'
import { common, home, treatmentCaption } from '../content/copy'
import { recipeById, recommendedRecipe } from '../content/recipes'
import { articleById, COVER_ID } from '../content/articles'
import { WeekAtHome } from '../care/CareViews'
import { careLabel, daysBetween, formatDay, nextCare, WEEKDAYS, weekdayOf } from '../care/schedule'
import type { CardData } from '../diagnosis/types'
import { Art } from '../ui/art'
import { ArticleCard, FeaturedArticle, MiniCurlCard } from '../ui/contentCards'
import { CurlDivider, CurlSpiral } from '../ui/curl'
import { edgeClass, Tagline, Wordmark } from '../ui/pattern'
import { Banner, Button, Card, Chip, ScreenTitle, SectionHeader, TextButton } from '../ui/primitives'

function Footer() {
  return (
    <footer className="flex flex-col items-center px-6 pt-6 pb-10 text-center text-cocoa">
      <CurlDivider className="w-full" />
      <Wordmark size={15} className="mt-5" />
      <Tagline size={10.5} className="mt-2" />
    </footer>
  )
}

/**
 * Home shows no illustrations for now: the hero's hair-everywhere drawing and
 * the cover article's drawing were too busy (designer's call). Set true to
 * bring both back.
 */
const SHOW_ILLUSTRATIONS = false

/** Chocolate hero cut into the oat page with a wave; hair everywhere along its bottom when illustrations are on. */
function Hero({ children }: { children: ReactNode }) {
  return (
    <section className={`surface-dark mb-4 flex flex-col bg-chocolate text-cream ${edgeClass('wave')}`}>
      <div className={`px-6 pt-3 ${SHOW_ILLUSTRATIONS ? 'pb-6' : 'pb-8'}`}>
        <div className="mb-5">
          <Wordmark size={15} className="text-cream" />
        </div>
        {children}
      </div>
      {SHOW_ILLUSTRATIONS && <Art id="hairEverywhere" width={393} className="block h-auto w-full" />}
    </section>
  )
}

export function Home() {
  const { state } = useStore()
  return state.result ? <HomeAfter result={state.result} /> : <HomeBefore />
}

function HomeBefore() {
  const { dispatch } = useStore()
  const start = (triggerId: string) => dispatch({ type: 'OPEN_DIAGNOSIS', triggerId })
  return (
    <>
      <Hero>
        <Chip tone="paper">{home.before.chip}</Chip>
        <ScreenTitle className="mt-3 text-h1">{home.before.title}</ScreenTitle>
        <p className="mt-2 text-body text-cream">{home.before.body}</p>
        <Button id="cta-home-start" variant="onDark" full className="mt-5" onClick={() => start('cta-home-start')}>
          {common.startDiagnosis}
        </Button>
      </Hero>

      <div className="space-y-10 px-6 pt-8">
        <section>
          <SectionHeader title={home.before.readFirst} />
          <div className="space-y-4">
            <FeaturedArticle article={articleById(COVER_ID)!} art={SHOW_ILLUSTRATIONS} />
            <ArticleCard article={articleById('article-boundary')!} />
          </div>
        </section>

        <section>
          <SectionHeader title={home.before.recipes} />
          <Card edge="spiral" className="flex flex-col items-center text-center">
            <CurlSpiral />
            <p className="mt-3 text-body">{home.before.recipesEmpty}</p>
            <Button
              id="cta-home-recipes-start"
              size="md"
              className="mt-4"
              onClick={() => start('cta-home-recipes-start')}
            >
              {common.startDiagnosis}
            </Button>
          </Card>
        </section>

        <section>
          <SectionHeader title={home.before.products} />
          <Card>
            <p className="text-body">{home.before.productsBody}</p>
          </Card>
        </section>
      </div>
      <Footer />
    </>
  )
}

function HomeAfter({ result }: { result: CardData }) {
  const { state, dispatch } = useStore()
  const caption = treatmentCaption(result)
  const t = home.after.today
  // 오늘: the next care from today on (or today's recipe when no routine is set), as one action.
  const next = nextCare(state.schedule, state.today)
  const recipe = (next && recipeById(next.entry.recipeId)) || recommendedRecipe(result)
  const onDay = next?.date === state.today
  const days = next ? daysBetween(state.today, next.date) : 0
  const title = !next
    ? home.after.todayRecipe
    : onDay
      ? t.onDay(careLabel[next.entry.type])
      : t.later(days === 1 ? t.tomorrow : `${WEEKDAYS[weekdayOf(next.date)]}요일`, careLabel[next.entry.type])
  const cook = () => {
    dispatch({ type: 'OPEN_RECIPE', id: recipe.id })
    dispatch({ type: 'START_COOKING' })
  }
  return (
    <>
      <Hero>
        {state.justDiagnosed && (
          <div className="mb-6">
            <Banner closeLabel={home.after.bannerClose} onClose={() => dispatch({ type: 'DISMISS_BANNER' })}>
              {home.after.banner(result.code)}
            </Banner>
          </div>
        )}
        <p className="text-[15px] font-semibold text-oat">{formatDay(state.today)}</p>
        <ScreenTitle className="mt-2 text-display">{title}</ScreenTitle>
        {next && !onDay && <p className="mt-3 text-body text-cream">{t.rest}</p>}
        <p className={`${next && !onDay ? 'mt-0.5' : 'mt-3'} text-[17px] font-semibold text-cream`}>
          {t.recipeLine(recipe.title, recipe.minutes)}
        </p>
        {next && !onDay ? (
          <Button variant="onDark" full className="mt-6" onClick={() => dispatch({ type: 'OPEN_RECIPE', id: recipe.id })}>
            {t.preview}
          </Button>
        ) : (
          <>
            <Button variant="onDark" full className="mt-6" onClick={cook}>
              {t.start}
            </Button>
            <TextButton tone="onDark" className="mt-2 w-full justify-center" onClick={() => dispatch({ type: 'OPEN_RECIPE', id: recipe.id })}>
              {t.open}
            </TextButton>
          </>
        )}
      </Hero>

      <div className="space-y-10 px-6 pt-8">
        <Slips />
        <WeekAtHome />
        <section>
          <SectionHeader title={home.after.cardHeading} />
          <button
            type="button"
            className="block w-full text-left"
            onClick={() => dispatch({ type: 'SELECT_TAB', tab: 'my' })}
          >
            <span className="sr-only">{home.after.viewCard}, </span>
            <MiniCurlCard result={result} />
          </button>
          {caption && <p className="mt-5 text-caption text-cocoa">{caption}</p>}
        </section>
      </div>
      <Footer />
    </>
  )
}

/** 오늘의 레시피를 쪽지로 고르기: four paper slips, each a feeling that opens a recipe. */
const SLIP_TILT = ['-rotate-[1.5deg]', 'rotate-[1deg]', 'rotate-[1.2deg]', '-rotate-[0.8deg]']

function Slips() {
  const { dispatch } = useStore()
  const s = home.after.slips
  return (
    <section>
      <SectionHeader title={s.heading} />
      <ul className="grid grid-cols-2 gap-x-3 gap-y-4">
        {s.items.map((item, i) => {
          const recipe = recipeById(item.recipeId)
          if (!recipe) return null
          return (
            <li key={item.recipeId}>
              <button
                type="button"
                onClick={() => dispatch({ type: 'OPEN_RECIPE', id: recipe.id })}
                className={`flex min-h-[104px] w-full flex-col justify-between bg-cream px-4 pt-3 pb-4 text-left transition-transform hover:rotate-0 ${SLIP_TILT[i % SLIP_TILT.length]} ${edgeClass('spiral')}`}
              >
                <span className="text-[17px] leading-snug font-semibold">{item.feel}</span>
                <span className="mt-3 text-caption text-cocoa">{t(recipe.title, recipe.minutes)}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
const t = (title: string, minutes: number) => home.after.today.recipeLine(title, minutes)
