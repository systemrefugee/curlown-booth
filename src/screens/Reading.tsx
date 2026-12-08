import { useStore } from '../app/StoreContext'
import { reading } from '../content/copy'
import { articleById, articlesFor, categoryLabel, todayArticle, type Article, type ArticleFilter } from '../content/articles'
import { formatDay } from '../care/schedule'
import { ArticleDetail } from '../reading/ArticleDetail'
import { edgeClass, Paperclip } from '../ui/pattern'
import { Button, Card, ChipRow, ScreenTitle, SectionHeader, Switch, ToggleChip } from '../ui/primitives'

const FILTERS: ArticleFilter[] = ['all', 'intro', 'transition', 'ingredients', 'styling', 'tools']

/** 하루 한 편: today's piece on chocolate, the headline itself as the page title. */
function Cover({ article }: { article: Article }) {
  const { state, dispatch } = useStore()
  return (
    <section className={`surface-dark mb-3 bg-chocolate px-6 pt-4 pb-8 text-cream ${edgeClass('wave')}`}>
      <Paperclip height={52} className="absolute top-3 right-6 rotate-[28deg]" />
      <p className="text-[15px] font-semibold text-oat">{reading.cover(formatDay(state.today))}</p>
      <ScreenTitle className="mt-3 pr-10 text-display">{article.title}</ScreenTitle>
      <p className="mt-3 text-body text-oat">{article.dek}</p>
      <div className="mt-5 grid h-[160px] place-items-center border border-dashed border-oat/70 px-6 text-center text-caption text-oat">
        {reading.slot(article.title)}
      </div>
      <p className="mt-4 text-caption font-semibold text-oat">
        {categoryLabel[article.category]} · {reading.minutes(article.minutes)}
      </p>
      <Button
        id={`article-card-${article.id}`}
        variant="onDark"
        className="mt-4"
        onClick={() => dispatch({ type: 'OPEN_ARTICLE', id: article.id })}
      >
        {reading.readCover}
      </Button>
    </section>
  )
}

/** 지난 글 as a table of contents: one cream sheet, a row per piece. */
function ArchiveRow({ article }: { article: Article }) {
  const { dispatch } = useStore()
  return (
    <button
      type="button"
      id={`article-card-${article.id}`}
      onClick={() => dispatch({ type: 'OPEN_ARTICLE', id: article.id })}
      className="flex w-full items-baseline gap-3 py-3.5 text-left transition-[background-color] hover:bg-oat"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-caption font-semibold text-cocoa">{categoryLabel[article.category]}</span>
        <span className="mt-0.5 block text-[16px] leading-snug font-semibold">{article.title}</span>
      </span>
      <span className="shrink-0 text-caption text-cocoa">{reading.minutes(article.minutes)}</span>
    </button>
  )
}

export function Reading() {
  const { state, dispatch } = useStore()
  const open = state.article ? articleById(state.article) : undefined
  if (open) return <ArticleDetail article={open} />

  const today = todayArticle(state.today)
  const list = articlesFor(state.result, state.readingFilter, state.forMyType, today.id)
  return (
    <div className="pb-10">
      <Cover article={today} />
      <div className="space-y-4 px-6 pt-6">
        <SectionHeader title={reading.archive} />
        <ChipRow label={reading.filterGroup}>
          {FILTERS.map((f) => (
            <ToggleChip
              key={f}
              pressed={state.readingFilter === f}
              onClick={() => dispatch({ type: 'SET_READING_FILTER', filter: f })}
            >
              {f === 'all' ? reading.all : categoryLabel[f]}
            </ToggleChip>
          ))}
        </ChipRow>
        {state.result && (
          <Switch
            label={reading.forMyType}
            checked={state.forMyType}
            onChange={() => dispatch({ type: 'TOGGLE_FOR_MY_TYPE' })}
          />
        )}
        {list.length === 0 ? (
          <Card>
            <p className="text-body">{reading.empty}</p>
          </Card>
        ) : (
          <ul className="divide-y divide-stone bg-cream px-4">
            {list.map((a) => (
              <li key={a.id}>
                <ArchiveRow article={a} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
