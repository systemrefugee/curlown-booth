import type { Tab } from '../app/store'
import { tabs } from '../content/copy'
import { TabIcon } from './icons'
import { edgeClass } from './pattern'

const ORDER: Tab[] = ['home', 'recipes', 'reading', 'my']

/** A cream paper strip with a wave-cut top. The current tab fills its icon and takes a dot. */
export function TabBar({ active, onSelect }: { active: Tab; onSelect: (tab: Tab) => void }) {
  return (
    <nav aria-label={tabs.navLabel} className={`z-10 shrink-0 bg-cream ${edgeClass('wave', true)}`}>
      <ul className="grid h-16 grid-cols-4">
        {ORDER.map((tab) => {
          const current = tab === active
          return (
            <li key={tab} className="flex">
              <button
                type="button"
                aria-current={current ? 'page' : undefined}
                onClick={() => onSelect(tab)}
                className={`flex flex-1 flex-col items-center justify-center gap-1 text-[12.5px] leading-none whitespace-nowrap ${
                  current ? 'font-semibold text-chocolate' : 'font-normal text-cocoa'
                }`}
              >
                <TabIcon tab={tab} active={current} />
                <span>{tabs[tab]}</span>
                <span aria-hidden="true" className={`size-[5px] rounded-full ${current ? 'bg-chocolate' : 'bg-transparent'}`} />
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
