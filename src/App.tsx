import { useEffect, useRef } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Album } from './ansichten/Album'
import { BackupBlatt } from './ansichten/Backup'
import { Bearbeiten } from './ansichten/Bearbeiten'
import { Import } from './ansichten/Import'
import { Mehr } from './ansichten/Mehr'
import { Speichern } from './ansichten/Speichern'
import { Start } from './ansichten/Start'
import { Zuordnen } from './ansichten/Zuordnen'
import { useOrt } from './router'
import { aufgabe, meldung } from './zustand'

function Aufgaben() {
  const a = aufgabe.nutze()
  switch (a?.art) {
    case 'speichern':
      return <Speichern key={a.url} {...a} />
    case 'import':
      return <Import dateien={a.dateien} vorschlag={a.vorschlag} />
    case 'bearbeiten':
      return <Bearbeiten key={a.outfitId} outfitId={a.outfitId} />
    case 'zuordnen':
      return <Zuordnen key={a.outfitIds.join()} outfitIds={a.outfitIds} fertig={a.fertig} />
    case 'backup':
      return <BackupBlatt />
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
  async function aktualisiere() {
    // Läuft die App seit der Installation ohne Neustart, ist die neue Version schon
    // aktiv statt wartend. Dann lädt niemand von selbst neu, also hier ausdrücklich.
    const registrierung = await navigator.serviceWorker.getRegistration()
    if (!registrierung?.waiting) return location.reload()
    await updateServiceWorker()
  }
  if (!bereit) return null
  return (
    <div className="aktualisierung">
      <span>Neue Version bereit. Deine Daten bleiben erhalten.</span>
      <button className="knopf haupt schmal" onClick={() => void aktualisiere()}>
        Aktualisieren
      </button>
    </div>
  )
}

export function App() {
  const { album, mehr } = useOrt()
  return (
    <>
      <div className="app" inert={!!album || !!mehr}>
        <Aktualisierung />
        <Start />
      </div>
      {album && <Album key={album} id={album} />}
      {mehr && <Mehr />}
      <Aufgaben />
      <Meldungen />
    </>
  )
}
