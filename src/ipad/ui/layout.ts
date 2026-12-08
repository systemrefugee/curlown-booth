// The bottom bar: the nav (오늘, 레시피, 읽을거리, 내 컬, 처음으로) on the tabs, its 처음으로 alone on the label and the
// recipe (owner, 12/05 evening), the pager's buttons on the steps. Screens end their content, scroll areas and sheets
// above it.
export const BOTTOM_BAR = 176

/**
 * The camera's video after idle. No visitor sees it there (owner, 12/05 evening), but the decoder needs it rendering: a
 * hidden, 0-size, off-screen or (on the real iPad, 12/06) covered video stopped giving the decoder anything. So it
 * keeps a real size inside the viewport, at the bottom left, ON TOP of every visitor screen at CAMERA_HIDDEN_OPACITY
 * (CameraLayer.tsx). Idle and the staff panel show it at full opacity. scripts/ipad/check.ts asserts it on every
 * screenshot.
 */
export const CORNER = { w: 160, h: 90, left: 32, bottom: 24 } as const

/** 1 %: painted and composited like a visible video, but at most 3 of 255 levels over the screen under it. */
export const CAMERA_HIDDEN_OPACITY = 0.01

/**
 * Idle's live camera preview (owner, 12/06: with no laser to aim with, visitors see where to hold the label): small, at
 * the bottom centre, right above the camera (the iPad stands upside down, its camera below the screen), shown as a
 * mirror. Its height and its gap to the screen's bottom edge; its width follows the video (9:16 on the iPad, 720x1280).
 * Idle's buttons and guidance line sit above it.
 */
export const IDLE_PREVIEW = { h: 256, bottom: 28 } as const
