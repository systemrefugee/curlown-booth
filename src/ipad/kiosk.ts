// Kiosk guards that CSS alone cannot give on iPadOS Safari, which ignores user-scalable=no.

/**
 * Cancels pinch zoom: Safari's gesture events (gesturestart / gesturechange). ipad.css adds touch-action: pan-x pan-y,
 * so double-tap zoom is off too. No touchmove listener on purpose: a non-passive one on the whole document sends every
 * touch through the main thread, where the QR decoder runs, so scrolling could stutter.
 */
export function blockZoom(target: Pick<Document, 'addEventListener'>): void {
  const cancel = (e: Event) => e.preventDefault()
  target.addEventListener('gesturestart', cancel, { passive: false })
  target.addEventListener('gesturechange', cancel, { passive: false })
}
