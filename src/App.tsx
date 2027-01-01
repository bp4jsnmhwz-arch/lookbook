import { CalendarDays, Ellipsis, LayoutGrid, Sun, type LucideIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Auswahl } from './ansichten/Auswahl'
import { BackupBlatt } from './ansichten/Backup'
import { TagBlatt } from './ansichten/Eintraege'
import { Heute } from './ansichten/Heute'
import { Import } from './ansichten/Import'
import { Inspirieren } from './ansichten/Inspirieren'
import { Kalender } from './ansichten/Kalender'
import { Mehr } from './ansichten/Mehr'
import { OutfitDetail } from './ansichten/OutfitDetail'
import { Outfits } from './ansichten/Outfits'
import { Speichern } from './ansichten/Speichern'
import { ladeWetter } from './daten/wetter'
import { useOrt, zuTab, type Tab } from './router'
import { aufgabe, meldung, pruefeTag, ziehAn } from './zustand'

const NAVIGATION: { tab: Tab; name: string; Symbol: LucideIcon; Ansicht: () => React.ReactNode }[] = [
  { tab: 'heute', name: 'Heute', Symbol: Sun, Ansicht: Heute },
  { tab: 'outfits', name: 'Outfits', Symbol: LayoutGrid, Ansicht: Outfits },
  { tab: 'kalender', name: 'Kalender', Symbol: CalendarDays, Ansicht: Kalender },
  { tab: 'mehr', name: 'Mehr', Symbol: Ellipsis, Ansicht: Mehr },
]

function Aufgaben() {
  const a = aufgabe.nutze()
  const schliesse = () => aufgabe.setze(null)
  switch (a?.art) {
    case 'speichern':
      return <Speichern key={a.url} {...a} />
    case 'import':
      return <Import dateien={a.dateien} />
    case 'tag':
      return <TagBlatt datum={a.datum} />
    case 'backup':
      return <BackupBlatt />
    case 'auswahl':
      return (
        <Auswahl
          titel="Wieder getragen"
          schliesse={schliesse}
          waehle={async (id) => {
            if (await ziehAn(id, a.datum)) schliesse()
          }}
        />
      )
    default:
      return null
  }
}

function Meldungen() {
  const m = meldung.nutze()
  const ref = useRef<HTMLDivElement>(null)
  // Als Popover liegt die Meldung auch über offenen Blättern.
  useEffect(() => {
    if (!m) return
    ref.current?.showPopover?.()
    return () => ref.current?.hidePopover?.()
  }, [m])
  return (
    <div ref={ref} className="meldungen" role="status" popover="manual">
      {m && (
        <div className="meldung">
          <span>{m.text}</span>
          {m.aktion && (
            <button
              onClick={() => {
                m.aktion!.tue()
                meldung.setze(null)
              }}
            >
              {m.aktion.name}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function Aktualisierung() {
  const {
    needRefresh: [bereit],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registrierung) {
      // Die installierte App wird unter iOS oft nur fortgesetzt statt neu gestartet.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') registrierung?.update().catch(() => {})
      })
    },
  })
  if (!bereit) return null
  return (
    <div className="aktualisierung">
      <span>Neue Version bereit. Deine Daten bleiben erhalten.</span>
      <button className="knopf schmal" onClick={() => void updateServiceWorker()}>
        Aktualisieren
      </button>
    </div>
  )
}

export function App() {
  const { tab, ueber } = useOrt()

  useEffect(() => {
    const aufwachen = () => {
      if (document.visibilityState !== 'visible') return
      pruefeTag()
      void ladeWetter()
    }
    aufwachen()
    document.addEventListener('visibilitychange', aufwachen)
    addEventListener('online', aufwachen)
    const uhr = setInterval(pruefeTag, 60_000)
    return () => {
      document.removeEventListener('visibilitychange', aufwachen)
      removeEventListener('online', aufwachen)
      clearInterval(uhr)
    }
  }, [])

  const { Ansicht } = NAVIGATION.find((n) => n.tab === tab)!
  return (
    <>
      <div className="app" inert={!!ueber}>
        <Aktualisierung />
        <main key={tab} data-scroll>
          <Ansicht />
        </main>
        <nav aria-label="Hauptnavigation">
          {NAVIGATION.map(({ tab: t, name, Symbol }) => (
            <button key={t} aria-current={t === tab ? 'page' : undefined} onClick={() => zuTab(t)}>
              <Symbol size={24} aria-hidden />
              {name}
            </button>
          ))}
        </nav>
      </div>
      {ueber?.art === 'outfit' && <OutfitDetail key={ueber.id} id={ueber.id} tag={ueber.tag} />}
      {ueber?.art === 'inspirieren' && <Inspirieren />}
      <Aufgaben />
      <Meldungen />
    </>
  )
}
