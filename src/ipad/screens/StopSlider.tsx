import { useContext, useRef, useState } from 'react'
import { AppContext } from '../context.ts'
import { Squircle } from '../ui/Squircle.tsx'
import { KNOB, knobX, nearestStop, TRACK } from './keypad.ts'
import { DRAG_START } from './swipe.ts'

/** A stop's words: its label and, if it has one, its meaning (1 가는; S 짧은 머리). */
const words = (s: { label: string; meaning: string }) => [s.label, s.meaning].filter(Boolean).join(' ')

/** A stop's centre as CSS, across the slider's width (keypad.ts, stopX). */
const at = (i: number, n: number) => (n > 1 ? `calc(${KNOB / 2}px + ${i / (n - 1)} * (100% - ${KNOB}px))` : `${KNOB / 2}px`)

/**
 * A keypad row as a slider (owner, 12/05 round 8): a pill track in the row's colour across the row and, once a stop is
 * picked, a burgundy knob on it (it scales in the first time). A tap anywhere on the track picks the nearest stop; the
 * knob can be dragged and lands on the nearest stop when let go. The stops' words sit under the track, the picked one
 * bold. The whole row is 88 px tall to touch. With the flipped display (settings.flip) the visitor's left is the
 * screen's right. Each stop is also a button of its own (`${testid}-${value}`, the keys' old names). Reduced motion: the
 * knob jumps.
 */
export function StopSlider<T extends string | number>({
  label,
  stops,
  value,
  onChange,
  colour,
  testid,
}: {
  label: string
  stops: { value: T; label: string; meaning: string }[]
  value: T | undefined
  onChange(v: T): void
  colour: string
  testid: string
}) {
  const { settings } = useContext(AppContext)
  const area = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; x: number; on: boolean } | null>(null)
  const dragged = useRef(false)
  const [dragX, setDragX] = useState<number | null>(null)
  const n = stops.length
  const index = stops.findIndex((s) => s.value === value)
  const picked = index >= 0

  // px from the slider's left as the visitor sees it
  const localX = (e: React.PointerEvent) => {
    const r = area.current!.getBoundingClientRect()
    return settings.flip ? r.right - e.clientX : e.clientX - r.left
  }
  const width = () => area.current?.offsetWidth ?? 1
  const pick = (i: number) => onChange(stops[Math.min(n - 1, Math.max(0, i))].value)

  const handlers = {
    onPointerDown(e: React.PointerEvent) {
      // a second finger mid-drag is ignored; a press whose release went elsewhere (a mouse let go outside) is not
      if (drag.current?.on) return
      drag.current = { id: e.pointerId, x: localX(e), on: false }
      dragged.current = false
    },
    onPointerMove(e: React.PointerEvent) {
      const d = drag.current
      if (!d || d.id !== e.pointerId) return
      const x = localX(e)
      if (!d.on) {
        if (Math.abs(x - d.x) < DRAG_START) return
        d.on = true
        dragged.current = true
        area.current?.setPointerCapture?.(e.pointerId)
      }
      setDragX(knobX(x, width()))
    },
    onPointerUp(e: React.PointerEvent) {
      const d = drag.current
      if (!d || d.id !== e.pointerId) return
      drag.current = null
      if (!d.on) return
      setDragX(null)
      if (e.type === 'pointerup') pick(nearestStop(localX(e), n, width()))
    },
    onClickCapture(e: React.MouseEvent) {
      // a drag is not also a tap on the stop it ended over
      if (!dragged.current) return
      dragged.current = false
      e.stopPropagation()
      e.preventDefault()
    },
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]
    if (step) pick((picked ? index : step > 0 ? -1 : n) + step)
    else if (e.key === 'Home') pick(0)
    else if (e.key === 'End') pick(n - 1)
    else return
    e.preventDefault()
  }
  const knobLeft = dragX !== null ? `${dragX}px` : picked ? at(index, n) : null
  return (
    <div className="flex flex-col">
      <div
        ref={area}
        className="relative h-[88px] outline-none"
        style={{ touchAction: 'none' }}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={1}
        aria-valuemax={n}
        aria-valuenow={picked ? index + 1 : undefined}
        aria-valuetext={picked ? words(stops[index]) : '아직 고르지 않았어요'}
        onKeyDown={onKeyDown}
        onPointerCancel={handlers.onPointerUp}
        data-testid={`${testid}-slider`}
        data-value={picked ? String(value) : ''}
        {...handlers}
      >
        <Squircle
          className={`absolute ${colour}`}
          style={{ left: (KNOB - TRACK) / 2, right: (KNOB - TRACK) / 2, top: (88 - TRACK) / 2, height: TRACK }}
          data-testid={`${testid}-track`}
        />
        {/* the stops as buttons, each over its share of the track (to the halfway points), the row's full height */}
        {stops.map((s, i) => (
          <button
            key={String(s.value)}
            type="button"
            tabIndex={-1}
            aria-label={`${label} ${words(s)}`}
            className="absolute inset-y-0"
            style={{ left: i === 0 ? 0 : at(i - 0.5, n), right: i === n - 1 ? 0 : `calc(100% - ${at(i + 0.5, n)})` }}
            onClick={() => pick(i)}
            data-testid={`${testid}-${s.value}`}
            data-selected={index === i || undefined}
          />
        ))}
        {knobLeft !== null && (
          <span
            className={`pointer-events-none absolute top-1/2 block animate-knob-in rounded-full bg-burgundy motion-reduce:animate-none ${
              dragX === null ? 'transition-[left] duration-150 ease-out motion-reduce:transition-none' : ''
            }`}
            style={{ left: knobLeft, width: KNOB, height: KNOB, transform: 'translate(-50%, -50%)' }}
            data-testid={`${testid}-knob`}
          />
        )}
      </div>
      {/* the stops' words, under their stops (the end ones kept inside the row) */}
      <div className="relative -mt-[6px] h-[30px] text-caption leading-[30px]" aria-hidden="true">
        {stops.map((s, i) => (
          <span
            key={String(s.value)}
            className={`absolute top-0 whitespace-nowrap text-center ${index === i ? 'font-semibold' : 'font-normal'}`}
            style={
              i === 0
                ? { left: 0, minWidth: KNOB }
                : i === n - 1
                  ? { right: 0, minWidth: KNOB }
                  : { left: at(i, n), transform: 'translateX(-50%)' }
            }
            data-testid={`${testid}-${s.value}-label`}
          >
            {s.label}
          </span>
        ))}
      </div>
    </div>
  )
}
