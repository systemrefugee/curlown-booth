import { useState } from 'react'
import { useStore } from '../app/StoreContext'
import { CareSection } from '../care/CareViews'
import { daysUntilRecheck, MILESTONES, milestoneProgress, recheckProgress } from '../care/schedule'
import { common, my, pages } from '../content/copy'
import { articleById } from '../content/articles'
import { recipeById } from '../content/recipes'
import { CARD, cardHeight } from '../diagnosis/cardLayout'
import { CurlCard, FitWidth } from '../diagnosis/CurlCard'
import { ExportControl } from '../diagnosis/ResultScreen'
import type { CardData } from '../diagnosis/types'
import { MiniCurlCard } from '../ui/contentCards'
import { CurlProgress, CurlSpiral } from '../ui/curl'
import { edgeClass, EDGE_DEPTH } from '../ui/pattern'
import { Button, Card, fill, SectionHeader } from '../ui/primitives'
import { Sticker } from '../ui/stickers'
import { PlaceholderPage } from './PlaceholderPage'

/** The mini card; tapping it expands the full collectible card with 이미지로 저장. */
function MyCard({ result }: { result: CardData }) {
  const { state, dispatch } = useStore()
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="my-full-card"
        onClick={() => setOpen(!open)}
        className="block w-full text-left transition-transform duration-150 active:scale-[0.98]"
      >
        <span className="sr-only">{my.cardToggle}, </span>
        <MiniCurlCard result={result} />
        <span className="mt-3 block text-center text-caption text-cocoa">{open ? my.collapseHint : my.expandHint}</span>
      </button>
      <div id="my-full-card" hidden={!open} className="mt-3 space-y-3">
        {open && (
          <>
            <FitWidth width={CARD.width} height={cardHeight(result) + EDGE_DEPTH}>
              <CurlCard
                result={result}
                className="anim-card-rise"
                length={state.hairLength}
                onLengthChange={(length) => dispatch({ type: 'SET_HAIR_LENGTH', length })}
              />
            </FitWidth>
            <ExportControl result={result} length={state.hairLength} variant="secondary" layout="inline" />
          </>
        )}
      </div>
    </div>
  )
}

function Recheck({ diagnosedAt }: { diagnosedAt: string }) {
  const { state, dispatch } = useStore()
  const left = daysUntilRecheck(diagnosedAt, state.today)
  return (
    <Card>
      <p className="text-h3">{left > 0 ? my.recheck(left) : my.recheckDue}</p>
      <CurlProgress progress={recheckProgress(diagnosedAt, state.today)} className="mt-2 h-7 w-full" />
      <p className="mt-1 text-caption">{my.recheckNote}</p>
      <Button
        id="cta-my-retake"
        variant="secondary"
        size="md"
        className="mt-3"
        onClick={() => dispatch({ type: 'OPEN_DIAGNOSIS', triggerId: 'cta-my-retake' })}
      >
        {pages.my.retake}
      </Button>
    </Card>
  )
}

/** For 자라는 중: a soft timeline from 시술 직후 to 내 컬 발견, with where you are now. */
function Milestone({ progress }: { progress: number }) {
  return (
    <section className={`relative bg-cream p-5 ${edgeClass('wave')}`}>
      <div aria-hidden="true" className="pointer-events-none absolute top-3 right-4 flex gap-1">
        <span style={{ transform: 'rotate(-10deg)' }}>
          <Sticker kind="heart" size={20} illustrated />
        </span>
        <span style={{ transform: 'rotate(12deg)' }}>
          <Sticker kind="star" size={24} illustrated />
        </span>
      </div>
      <h2 className="text-h3">{my.milestone.title}</h2>
      <div className="relative mt-6">
        <span
          className="absolute -top-6 -translate-x-1/2 bg-chocolate px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap text-cream"
          style={{ left: `${Math.min(88, Math.max(12, progress * 100))}%` }}
        >
          {my.milestone.here}
        </span>
        <CurlProgress progress={progress} className="h-7 w-full" />
      </div>
      <ol className="mt-2 grid grid-cols-5 gap-1 text-center">
        {MILESTONES.map((m, i) => (
          <li key={m.label} className="flex flex-col items-center">
            {i === MILESTONES.length - 1 ? (
              <Sticker kind="star" size={18} illustrated />
            ) : (
              <span aria-hidden="true" className="mt-1 size-2.5 rounded-full border-[1.5px] border-chocolate bg-cream" />
            )}
            <span className="mt-1 text-[11px] font-semibold text-chocolate">{my.milestone.month(m.month)}</span>
            <span className="text-[11px] leading-snug">{m.label}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-caption">{my.milestone.note}</p>
    </section>
  )
}

function SavedList({ title, empty, items }: { title: string; empty: string; items: { id: string; label: string; open: () => void }[] }) {
  return (
    <section>
      <SectionHeader title={title} />
      {items.length === 0 ? (
        <p className="text-body text-cocoa">{empty}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={item.open}
                className={`flex min-h-14 w-full items-center px-5 text-left text-body font-semibold text-chocolate transition-[background-color] ${fill.cream}`}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function MyCurl() {
  const { state, dispatch } = useStore()
  const result = state.result
  const milestone = result ? milestoneProgress(result) : null

  const savedRecipes = state.saved.flatMap((id) => {
    const recipe = id.startsWith('recipe-') ? recipeById(id.slice('recipe-'.length)) : undefined
    return recipe ? [{ id, label: recipe.title, open: () => dispatch({ type: 'OPEN_RECIPE', id: recipe.id }) }] : []
  })
  const savedArticles = state.saved.flatMap((id) => {
    const article = articleById(id)
    return article ? [{ id, label: article.title, open: () => dispatch({ type: 'OPEN_ARTICLE', id }) }] : []
  })

  return (
    <PlaceholderPage title={pages.my.title}>
      {result ? (
        <div className="space-y-8">
          <MyCard result={result} />
          {state.diagnosedAt && <Recheck diagnosedAt={state.diagnosedAt} />}
          {milestone !== null && <Milestone progress={milestone} />}
          <CareSection />
          <Card>
            <p className="text-h3">{my.pantry.title}</p>
            <p className="mt-1 text-body">{my.pantry.body}</p>
            <Button variant="secondary" size="md" className="mt-3" onClick={() => dispatch({ type: 'OPEN_PRODUCTS' })}>
              {my.pantry.open}
            </Button>
          </Card>
        </div>
      ) : (
        <Card edge="spiral" className="flex flex-col items-center text-center">
          <CurlSpiral />
          <p className="mt-3 text-body">{pages.my.empty}</p>
          <Button
            id="cta-my-start"
            className="mt-4"
            onClick={() => dispatch({ type: 'OPEN_DIAGNOSIS', triggerId: 'cta-my-start' })}
          >
            {common.startDiagnosis}
          </Button>
        </Card>
      )}
      <div className="space-y-8 pt-6">
        <SavedList title={my.savedRecipes} empty={my.savedRecipesEmpty} items={savedRecipes} />
        <SavedList title={my.savedArticles} empty={my.savedArticlesEmpty} items={savedArticles} />
      </div>
    </PlaceholderPage>
  )
}
