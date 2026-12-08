// 24-grid icons: 2px strokes with round ends, drawn in currentColor so they
// follow the surface (chocolate on light, cream on dark).
import type { ReactNode } from 'react'
import type { Tab } from '../app/store'

function Svg({ size = 24, children }: { size?: number; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

/** Active tabs fill the body in currentColor and draw inner details in cream. */
export function TabIcon({ tab, active }: { tab: Tab; active: boolean }) {
  const body = active ? 'currentColor' : 'none'
  const detail = active ? 'var(--color-cream)' : 'currentColor'
  switch (tab) {
    case 'home':
      return (
        <Svg>
          <path d="M16 7.4 V4.6 C16 2.9 18.6 2.9 18.6 4.6 C18.6 5.8 17.1 5.9 17.1 4.9" />
          <path d="M4 11 L12 4 L20 11 V20 H4 Z" fill={body} />
          <path d="M10 20 V15.5 H14 V20" stroke={detail} />
        </Svg>
      )
    case 'recipes':
      return (
        <Svg>
          <path d="M7 3.5 H18.5 V20.5 H7 Z" fill={body} />
          <path d="M10.5 8 H15.5 M10.5 11.5 H15.5" stroke={detail} />
          {[7, 12, 17].map((y) => (
            <circle key={y} cx={6.5} cy={y} r={1.7} fill="var(--color-cream)" />
          ))}
        </Svg>
      )
    case 'reading':
      return (
        <Svg>
          <path
            d="M3 6 C6 4.8 9 4.8 12 6.8 C15 4.8 18 4.8 21 6 V19 C18 17.8 15 17.8 12 19.8 C9 17.8 6 17.8 3 19 Z"
            fill={body}
          />
          <path d="M12 7 V19.5" stroke={detail} />
        </Svg>
      )
    case 'my':
      return (
        <Svg>
          <circle cx={12} cy={12} r={9} fill={body} />
          <path
            d="M12 12.2 C12.9 12.2 13.3 11.2 12.7 10.6 C11.9 9.8 10.4 10.3 10.1 11.5 C9.7 13.1 11.1 14.5 12.7 14.3 C14.6 14 15.7 12 15.1 10.2"
            stroke={detail}
          />
        </Svg>
      )
  }
}

export function BackIcon() {
  return (
    <Svg>
      <path d="M15 5 L8 12 L15 19" />
    </Svg>
  )
}

export function CloseIcon() {
  return (
    <Svg>
      <path d="M6 6 L18 18 M18 6 L6 18" />
    </Svg>
  )
}

export function BookmarkIcon({ filled }: { filled: boolean }) {
  return (
    <Svg>
      <path d="M7 4 H17 V20 L12 16.2 L7 20 Z" fill={filled ? 'currentColor' : 'none'} />
    </Svg>
  )
}

export function CheckIcon() {
  return (
    <Svg size={16}>
      <path d="M6 12.5 L10 16.5 L18 8" strokeWidth={3} />
    </Svg>
  )
}
