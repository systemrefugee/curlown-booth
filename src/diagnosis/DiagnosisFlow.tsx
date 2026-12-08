import { useEffect, useState, type KeyboardEvent } from 'react'
import { useStore } from '../app/StoreContext'
import { diagnosis as copy } from '../content/copy'
import { Art } from '../ui/art'
import { CloseIcon } from '../ui/icons'
import { useReducedMotion } from '../ui/motion'
import { edgeClass, Paperclip, type EdgePattern } from '../ui/pattern'
import { Button, IconButton, ScreenTitle } from '../ui/primitives'
import { sectionOf } from './flow'
import { QuestionScreen } from './QuestionScreen'
import { ResultScreen } from './ResultScreen'

const LOADING_MS = 2200

function Intro() {
  const { state, dispatch } = useStore()
  const again = state.result !== null
  const draft = state.draft
  return (
    <div className="flex h-full flex-col bg-oat">
      <div className="relative flex min-h-0 flex-1 items-end justify-center overflow-hidden">
        <Art id="upDo" height={379} className="max-h-full w-auto" />
        <IconButton label={copy.close} className="absolute top-0 right-2" onClick={() => dispatch({ type: 'CLOSE_DIAGNOSIS' })}>
          <CloseIcon />
        </IconButton>
      </div>
      <div className="shrink-0 px-6 pt-1 pb-5">
        <div className={`bg-cream px-5 pt-4 pb-5 ${edgeClass('curl')}`}>
          <Paperclip height={44} className="absolute -top-5 left-2" />
          <ScreenTitle className="mt-2 text-display">{again ? copy.intro.titleAgain : copy.intro.titleFirst}</ScreenTitle>
          <p className="mt-2 text-body">{copy.intro.note}</p>
          {again && <p className="mt-1 text-body">{copy.intro.replaceNote}</p>}
        </div>
        {draft ? (
          <>
            <p className="mt-5 text-body font-semibold">{copy.intro.draft(sectionOf(draft.screen))}</p>
            <Button full className="mt-3" onClick={() => dispatch({ type: 'RESUME_QUIZ' })}>
              {copy.intro.resume}
            </Button>
            <Button variant="secondary" full className="mt-2" onClick={() => dispatch({ type: 'START_QUIZ' })}>
              {copy.intro.restart}
            </Button>
          </>
        ) : (
          <Button full className="mt-6" onClick={() => dispatch({ type: 'START_QUIZ' })}>
            {copy.intro.start}
          </Button>
        )}
      </div>
    </div>
  )
}

/** While it reads, the label's edge tries on each curl pattern in turn. */
const READING_EDGES: EdgePattern[] = ['wave', 'curl', 'spiral']

/** The splash's label on chocolate, holding the loading line; the clip bobs. */
function Loading() {
  const { dispatch } = useStore()
  const reduced = useReducedMotion()
  const [edge, setEdge] = useState(0)
  useEffect(() => {
    const timer = window.setTimeout(() => dispatch({ type: 'SHOW_RESULT' }), LOADING_MS)
    return () => window.clearTimeout(timer)
  }, [dispatch])
  useEffect(() => {
    if (reduced) return
    const cycle = window.setInterval(() => setEdge((e) => (e + 1) % READING_EDGES.length), 520)
    return () => window.clearInterval(cycle)
  }, [reduced])
  return (
    <div className="surface-dark relative h-full bg-chocolate text-cream">
      <IconButton
        label={copy.close}
        tone="onDark"
        className="absolute top-0 right-2 z-10"
        onClick={() => dispatch({ type: 'CLOSE_DIAGNOSIS' })}
      >
        <CloseIcon />
      </IconButton>
      <div role="status" aria-live="polite" aria-busy="true" className="flex h-full flex-col items-center justify-center px-6 pb-6">
        <div className={`relative flex w-[293.6px] flex-col items-center bg-cream px-6 pt-9 pb-8 text-center text-chocolate ${edgeClass(READING_EDGES[edge])}`}>
          <span className="anim-bob absolute" style={{ left: 2.1, top: -24.9 }}>
            <Paperclip />
          </span>
          <ScreenTitle className="text-h2">{copy.loading.title}</ScreenTitle>
          <p className="mt-2 text-caption text-cocoa">{copy.loading.caption}</p>
        </div>
      </div>
    </div>
  )
}

/** The diagnosis runs as a modal dialog over the whole screen; Escape anywhere in it closes it. */
export function DiagnosisFlow() {
  const { state, dispatch } = useStore()
  const d = state.diagnosis
  if (!d) return null

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      dispatch({ type: 'CLOSE_DIAGNOSIS' })
    }
  }

  let content
  switch (d.step.kind) {
    case 'intro':
      content = <Intro />
      break
    case 'question':
      content = <QuestionScreen screen={d.step.screen} attempted={d.step.attempted} answers={d.answers} dir={d.dir} />
      break
    case 'loading':
      content = <Loading />
      break
    case 'result':
      content = state.result && <ResultScreen result={state.result} mode="live" />
      break
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={copy.dialogLabel} className="absolute inset-0 z-10" onKeyDown={onKeyDown}>
      {content}
    </div>
  )
}
