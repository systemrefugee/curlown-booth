import { Chevron } from '../art/Art.tsx'

/**
 * A text link, as in the 오늘 file ([자세히 보기 ›]): the words and a › (or a ‹ before them, for 뒤로), underlined
 * together, in the text colour. No box. The tap area is at least 88 px tall; the line stays where the text is.
 */
export function TextLink({
  onPress,
  children,
  forward,
  back,
  className = '',
  'data-testid': testId,
}: {
  onPress(): void
  children: React.ReactNode
  forward?: boolean
  back?: boolean
  className?: string
  'data-testid'?: string
}) {
  return (
    <button type="button" onClick={onPress} data-testid={testId} className={`inline-flex min-h-[88px] items-center font-semibold active:opacity-60 ${className}`}>
      <span className="inline-flex items-baseline gap-[0.2em] border-b-[1.5px] border-current pb-[0.2em] leading-none">
        {back && <Chevron back />}
        <span>{children}</span>
        {forward && <Chevron />}
      </span>
    </button>
  )
}
