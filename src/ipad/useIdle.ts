import { useEffect, useRef } from 'react'

/**
 * Calls onTimeout after `seconds` without a pointerdown anywhere. Does nothing while `active` is false.
 * Changing `resetKey` (e.g. the visit key and screen) re-arms the timer, so a scan starts a full period.
 */
export function useIdle(seconds: number, active: boolean, onTimeout: () => void, resetKey?: unknown): void {
  const cb = useRef(onTimeout)
  cb.current = onTimeout
  useEffect(() => {
    if (!active) return
    let timer: ReturnType<typeof setTimeout>
    const arm = () => {
      clearTimeout(timer)
      timer = setTimeout(() => cb.current(), seconds * 1000)
    }
    arm()
    window.addEventListener('pointerdown', arm, true)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pointerdown', arm, true)
    }
  }, [seconds, active, resetKey])
}
