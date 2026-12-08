import { art, type ArtId } from '../content/art'

/**
 * Renders a supplied illustration unchanged, trimmed to its artboard's clip
 * rect. Give a width or a height; the other follows the trimmed ratio.
 */
export function Art({
  id,
  width,
  height,
  decorative = false,
  className,
}: {
  id: ArtId
  width?: number
  height?: number
  decorative?: boolean
  className?: string
}) {
  const a = art[id]
  const [x, y, w, h] = a.trim
  const ratio = w / h
  const outW = width ?? (height ?? h) * ratio
  const outH = height ?? outW / ratio
  const label = decorative ? null : a.alt
  return (
    <svg
      viewBox={`${x} ${y} ${w} ${h}`}
      width={outW}
      height={outH}
      className={className}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true, focusable: false })}
    >
      <image href={a.url} width={a.width} height={a.height} />
    </svg>
  )
}

/** A visibly temporary frame where new character art will go. */
export function IllustrationSlot({ label, className }: { label: string; className?: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      className={`flex items-center justify-center border border-dashed border-sand bg-cream px-4 text-center text-caption text-cocoa ${className ?? ''}`}
    >
      <span aria-hidden="true">{label}</span>
    </div>
  )
}
