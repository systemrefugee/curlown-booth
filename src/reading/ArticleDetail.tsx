import { useStore } from '../app/StoreContext'
import { reading } from '../content/copy'
import { edgeClass } from '../ui/pattern'
import { categoryLabel, type Article } from '../content/articles'
import { recipeById } from '../content/recipes'
import { Art, IllustrationSlot } from '../ui/art'
import { RecipeListCard } from '../ui/contentCards'
import { CurlUnderline } from '../ui/curl'
import { BackButton, SaveButton, ScreenTitle, SectionHeader } from '../ui/primitives'


/** An article page: illustrated header, roomy body, display-size pull quotes, and a related recipe. */
export function ArticleDetail({ article }: { article: Article }) {
  const { state, dispatch } = useStore()
  const recipe = recipeById(article.recipeId)
  return (
    <article>
      <div className="px-4 pt-2">
        <BackButton label={reading.back} onClick={() => dispatch({ type: 'CLOSE_ARTICLE' })} />
      </div>
      <div className="mt-2 flex h-[230px] items-end justify-center overflow-hidden">
        {article.art === 'brewing' ? (
          <Art id="brewing" height={214} />
        ) : (
          <IllustrationSlot label={reading.slot(article.title)} className="mx-6 mb-6 h-[180px] w-full" />
        )}
      </div>

      <div className={`mt-3 bg-cream px-6 pb-12 ${edgeClass('wave', true)}`}>
        <p className="pt-6 text-caption font-semibold text-cocoa">
          {categoryLabel[article.category]} · {reading.minutes(article.minutes)}
        </p>
        <ScreenTitle className="mt-2 text-display">{article.title}</ScreenTitle>
        <p className="mt-3 text-[17px] leading-relaxed text-cocoa">{article.dek}</p>
        <div className="mt-4 flex items-center justify-between border-y border-chocolate py-1 pl-1">
          <span className="text-caption font-semibold text-cocoa">{reading.issueLine}</span>
          <SaveButton
            title={article.title}
            pressed={state.saved.includes(article.id)}
            onToggle={() => dispatch({ type: 'TOGGLE_SAVED', id: article.id })}
          />
        </div>

        {article.body.map((block, i) =>
          block.kind === 'p' ? (
            <p key={i} className="mt-5 text-[17px] leading-[1.85]">
              {block.text}
            </p>
          ) : (
            <figure key={i} className="my-9">
              <blockquote className="text-h1">{block.text}</blockquote>
              <CurlUnderline width={168} loops={6} className="mt-3" />
            </figure>
          ),
        )}

        {recipe && (
          <section className="mt-12">
            <SectionHeader title={reading.related} />
            <RecipeListCard
              recipe={recipe}
              recommended={false}
              onOpen={() => dispatch({ type: 'OPEN_RECIPE', id: recipe.id })}
            />
          </section>
        )}
      </div>
    </article>
  )
}
