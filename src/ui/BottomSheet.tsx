import { useId, type KeyboardEvent, type ReactNode } from 'react'
import { care } from '../content/copy'
import { CloseIcon } from './icons'
import { edgeClass } from './pattern'
import { IconButton } from './primitives'

/**
 * A modal sheet that rises over the app inside the phone. Escape, the close
 * button, or a tap on the scrim closes it; its title takes focus on open.
 */
export function BottomSheet({
  title,
  onClose,
  children,
  footer,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
}) {
  const titleId = useId()
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
    }
  }
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="absolute inset-0 z-30 flex flex-col justify-end"
      onKeyDown={onKeyDown}
    >
      <div aria-hidden="true" className="anim-fade absolute inset-0 bg-ink/45" onClick={onClose} />
      <div className={`anim-sheet relative flex max-h-[88%] flex-col bg-cream ${edgeClass('wave', true)}`}>
        <div className="flex justify-center pt-1" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-stone" />
        </div>
        <div className="flex items-center justify-between gap-2 pt-1 pr-2 pl-6">
          <h2 id={titleId} tabIndex={-1} data-screen-title="" className="text-h2">
            {title}
          </h2>
          <IconButton label={care.sheetClose} onClick={onClose}>
            <CloseIcon />
          </IconButton>
        </div>
        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-6 pt-2 pb-6">{children}</div>
        {footer && <div className="shrink-0 border-t border-oat px-6 pt-3 pb-4">{footer}</div>}
      </div>
    </div>
  )
}
