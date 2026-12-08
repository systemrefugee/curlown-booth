import type { ReactNode } from 'react'
import { CHARACTER_KEYS, characterFor } from '../character/character'
import { CharacterArt } from '../character/CharacterArt'
import { characterBoard as copy, characterCaption, drawingCaption } from '../content/copy'
import { examples, variants, type ExampleId } from '../content/sample'
import { CurlCard } from '../diagnosis/CurlCard'
import { scoreDiagnosis } from '../diagnosis/score'

const EXAMPLE_IDS = Object.keys(examples) as ExampleId[]

/** A captioned review frame. The art is inert; the caption carries what it shows. */
function Frame({ caption, children }: { caption: string; children: ReactNode }) {
  return (
    <figure className="flex flex-col items-start">
      <figcaption className="mb-3 max-w-[322px] text-body font-semibold text-chocolate">{caption}</figcaption>
      <div inert aria-hidden="true">
        {children}
      </div>
    </figure>
  )
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="mt-12 first:mt-0">
      <h2 className="text-h2 text-chocolate">{title}</h2>
      {note && <p className="mt-1 text-caption text-cocoa">{note}</p>}
      <div className="mt-5 flex flex-wrap gap-8">{children}</div>
    </section>
  )
}

/** Review board for the result card character: examples, the length marks, and the nine drawings. */
export function CharacterBoard() {
  const curlCard = scoreDiagnosis(examples.C23.answers)
  const growingCard = scoreDiagnosis(variants.growing.answers)
  const toggles = [
    ...characterFor(curlCard, 'long').lengths.map((length) => ({ card: curlCard, length })),
    ...characterFor(growingCard, 'long').lengths.map((length) => ({ card: growingCard, length })),
  ]
  return (
    <div aria-label={copy.toggle} role="region" className="no-scrollbar h-dvh w-full overflow-y-auto px-10 py-10">
      <p className="sr-only">{copy.summary}</p>

      <Section title={copy.examples}>
        {EXAMPLE_IDS.map((id) => {
          const ex = examples[id]
          const card = scoreDiagnosis(ex.answers)
          return (
            <Frame key={id} caption={characterCaption(card, characterFor(card, ex.length))}>
              <CurlCard result={card} length={ex.length} />
            </Frame>
          )
        })}
      </Section>

      <Section title={copy.toggleStates}>
        {toggles.map(({ card, length }) => (
          <Frame key={`${card.code}-${length}`} caption={`${card.code} · ${copy.toggleCaption[length]}`}>
            <CurlCard result={card} length={length} />
          </Frame>
        ))}
      </Section>

      <Section title={copy.layers} note={copy.layersNote}>
        <div className="grid grid-cols-3 gap-6">
          {CHARACTER_KEYS.map((key) => (
            <Frame key={key} caption={drawingCaption(key)}>
              <div className="bg-cream p-2">
                <CharacterArt art={key} size={240} />
              </div>
            </Frame>
          ))}
        </div>
      </Section>
    </div>
  )
}
