import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { recipeUi } from '../content/copy'
import { fill } from '../ui/primitives'
import { remainingMs, startTimer, stopTimer, type Timers } from './timers'

interface TimerStore {
  timers: Timers
  now: number
  start: (key: string, minutes: number) => void
  stop: (key: string) => void
}

const TimerContext = createContext<TimerStore | null>(null)

/** Holds step timers above the recipe screens so they keep running across steps and 요리 모드. */
export function TimerProvider({ children }: { children: ReactNode }) {
  const [timers, setTimers] = useState<Timers>({})
  const [now, setNow] = useState(() => Date.now())
  const [announcement, setAnnouncement] = useState('')
  const minutes = useRef<Record<string, number>>({})
  const announced = useRef(new Set<string>())

  useEffect(() => {
    if (Object.keys(timers).length === 0) return
    const tick = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(tick)
  }, [timers])

  useEffect(() => {
    for (const key of Object.keys(timers)) {
      if (remainingMs(timers, key, now) === 0 && !announced.current.has(key)) {
        announced.current.add(key)
        setAnnouncement(recipeUi.timer.finished(minutes.current[key]))
        navigator.vibrate?.(300)
      }
    }
  }, [timers, now])

  const store: TimerStore = {
    timers,
    now,
    start: (key, m) => {
      announced.current.delete(key)
      minutes.current[key] = m
      const t = Date.now()
      setNow(t)
      setTimers((current) => startTimer(current, key, m * 60_000, t))
    },
    stop: (key) => {
      announced.current.delete(key)
      setTimers((current) => stopTimer(current, key))
    },
  }

  return (
    <TimerContext.Provider value={store}>
      {children}
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </TimerContext.Provider>
  )
}

function useTimers() {
  const store = useContext(TimerContext)
  if (!store) throw new Error('useTimers must be used inside TimerProvider')
  return store
}

const clock = (ms: number) => {
  const total = Math.ceil(ms / 1000)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

/** Tap to start; tap again to stop. A finished timer reads 다 됐어요 until tapped. */
export function TimerChip({ timerKey, minutes, size = 'md' }: { timerKey: string; minutes: number; size?: 'md' | 'lg' }) {
  const { timers, now, start, stop } = useTimers()
  const left = remainingMs(timers, timerKey, now)
  const state = left === null ? 'idle' : left === 0 ? 'done' : 'running'
  const label =
    state === 'idle'
      ? recipeUi.timer.start(minutes)
      : state === 'running'
        ? recipeUi.timer.running(clock(left!))
        : recipeUi.timer.doneLabel
  const text = state === 'idle' ? recipeUi.minutes(minutes) : state === 'running' ? clock(left!) : recipeUi.timer.done
  // Running is chocolate; done is stone with a check in the label; idle is a paper tone off its background.
  const tone = state === 'running' ? 'bg-chocolate text-cream' : state === 'done' ? 'bg-stone text-chocolate' : `text-chocolate ${size === 'lg' ? fill.cream : fill.oat}`

  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => (state === 'idle' ? start(timerKey, minutes) : stop(timerKey))}
      className={`inline-flex shrink-0 items-center gap-1.5 font-semibold whitespace-nowrap tabular-nums transition-[background-color,transform] duration-150 active:scale-[0.96] ${tone} ${
        size === 'lg' ? 'min-h-14 px-6 text-[20px]' : 'min-h-11 px-4 text-[14px]'
      }`}
    >
      <svg
        width={size === 'lg' ? 22 : 16}
        height={size === 'lg' ? 22 : 16}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        aria-hidden="true"
      >
        <circle cx={12} cy={13} r={8} />
        <path d="M12 9 V13 L14.5 15 M10 3 H14" />
      </svg>
      <span aria-hidden="true">{text}</span>
    </button>
  )
}
