import { COMBOS } from './CircleButton.tsx'
import { Squircle } from './Squircle.tsx'

interface Choice {
  label: string
  onPress(): void
  testid: string
}

/**
 * A yes/no popup: the new label's and 처음으로's (NewLabelPrompt.tsx, HomePrompt.tsx). A lemon card over the screen, which
 * shows through a translucent burgundy like the stamp picker's (owner, 12/05 round 5), in the base colours whatever is
 * behind. [네] and [아니요] are two equal squircle buttons side by side in the first two circle combos (periwinkle,
 * lavender). The backdrop takes taps without answering, so nothing behind can be pressed. App's ghost-tap guard counts
 * each popup as a view change, so a tap already on its way can't answer it.
 */
export function Popup({ testid, children, yes, no }: { testid: string; children: React.ReactNode; yes: Choice; no: Choice }) {
  return (
    <div data-testid={testid} data-scheme="base" className="absolute inset-0 z-40 flex items-center justify-center bg-burgundy/20 px-16">
      {/* 48 px of ink gap all round (ipad.css, pad-popup): the title's line box has 9.5 px over its letters, the buttons'
          anti-aliased edge 1 px */}
      <Squircle className="pad-popup flex w-full flex-col items-center bg-cream text-burgundy [--lead-bottom:1px] [--lead-top:9.5px]">
        {children}
        <div className="mt-12 flex w-full gap-6">
          {[yes, no].map((c, i) => (
            <Squircle
              key={c.testid}
              as="button"
              className={`flex h-[104px] flex-1 items-center justify-center ${COMBOS[i]} text-title font-semibold active:opacity-80`}
              onClick={c.onPress}
              data-testid={c.testid}
            >
              {/* the optical correction (ipad.css, --spacing-optical): a 38 px label sits on the middle in Safari, so a whole
                  pixel up (half a pixel is lost to rounding here) */}
              <span className="relative -top-px">{c.label}</span>
            </Squircle>
          ))}
        </div>
      </Squircle>
    </div>
  )
}
