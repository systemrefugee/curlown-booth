import type { ReactNode } from 'react'
import { ScreenTitle } from '../ui/primitives'

/** A tab page on oat: the H1, then content. No wordmark (only the splash and 오늘 carry it) and no description line. */
export function PlaceholderPage({
  title,
  before,
  children,
}: {
  title: string
  /** Anything above the title (a back link). */
  before?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="px-6 pt-8 pb-10">
      <header className="pb-6">
        {before && <div className="-mt-4 mb-2 -ml-2">{before}</div>}
        <ScreenTitle className="text-display">{title}</ScreenTitle>
      </header>
      <div className="space-y-4">{children}</div>
    </div>
  )
}
