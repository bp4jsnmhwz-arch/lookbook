import { useEffect, useState } from 'react'
import { erstelleBackup, oeffneBackup, stelleWiederHer, type GeoeffnetesBackup } from '../daten/backup'
import { alsTag, tagKurz } from '../daten/datum'
import { db, schreibe } from '../daten/db'
import { megabyte } from '../geraet'
import { Blatt } from '../teile/Blatt'
import { aufgabe, fehlertext, melde } from '../zustand'

const Balken = ({ wert, von }: { wert: number; von: number }) => (
  <progress value={wert} max={von || 1} aria-label="Fortschritt" />
)

/**
 * Zwei Schritte mit Absicht: iOS öffnet das Teilen-Menü nur direkt nach einem
 * Tipp. Das Packen dauert dafür zu lange, also erst packen, dann teilen.
 */
export function BackupBlatt() {
  const schliesse = () => aufgabe.setze(null)
  const [stand, setStand] = useState<[number, number]>([0, 0])
  const [datei, setDatei] = useState<File>()
  const [fehler, setFehler] = useState<string>()

  useEffect(() => {
    let weg = false
    erstelleBackup((a, b) => !weg && setStand([a, b])).then(
      (d) => !weg && setDatei(d),
      (e) => !weg && setFehler(fehlertext(e)),
    )
    return () => {
      weg = true
    }
  }, [])

  const teilbar = datei && navigator.canShare?.({ files: [datei] })

  async function gesichert() {
    await schreibe('letztesBackup', Date.now())
    schliesse()
  }

  async function teile() {
    try {
      await navigator.share({ files: [datei!] })
      await gesichert()
      melde('Backup gesichert.')
    } catch (e) {
      // Abbruch im Teilen-Menü ist kein Fehler, zählt aber nicht als Backup.
      if ((e as Error).name !== 'AbortError') {
        setFehler('Das Teilen-Menü ließ sich nicht öffnen. Nutze stattdessen „Herunterladen“.')
      }
    }
  }

  async function ladeHerunter() {
    const url = URL.createObjectURL(datei!)
    const a = document.createElement('a')
    a.href = url
    a.download = datei!.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
    await gesichert()
    melde('Backup heruntergeladen. Prüfe, ob die Datei angekommen ist.')
  }

  return (
    <Blatt titel="Backup" schliesse={schliesse}>
      {fehler && (
        <p className="fehler" role="alert">
          {fehler}
        </p>
      )}
      {!datei && !fehler && (
        <>
          <p>
            Outfit {stand[0]} von {stand[1]} wird gepackt …
          </p>
          <Balken wert={stand[0]} von={stand[1]} />
        </>
      )}
      {datei && (
        <>
          <p>
            Das Backup ist fertig ({megabyte(datei.size)}).{' '}
            {teilbar && 'Wähle im Teilen-Menü „In Dateien sichern“ und dann iCloud Drive.'}
          </p>
          <div className="stapel">
            {teilbar && (
              <button className="knopf haupt" onClick={teile}>
                In Dateien sichern
              </button>
            )}
            <button className={teilbar ? 'knopf' : 'knopf haupt'} onClick={ladeHerunter}>
              Herunterladen
            </button>
          </div>
        </>
      )}
    </Blatt>
  )
}

export function WiederherstellenBlatt({ datei, schliesse }: { datei: File; schliesse: () => void }) {
  const [backup, setBackup] = useState<GeoeffnetesBackup>()
  const [vorhanden, setVorhanden] = useState(0)
  const [stand, setStand] = useState<[number, number]>()
  const [fehler, setFehler] = useState<string>()

  useEffect(() => {
    let weg = false
    Promise.all([oeffneBackup(datei), db.outfits.count()]).then(
      ([b, n]) => {
        if (weg) return
        setBackup(b)
        setVorhanden(n)
      },
      (e) => !weg && setFehler(fehlertext(e)),
    )
    return () => {
      weg = true
    }
  }, [datei])

  async function starte() {
    setStand([0, backup!.inhalt.outfits.length])
    try {
      await stelleWiederHer(backup!, (a, b) => setStand([a, b]))
      schliesse()
      melde(`${backup!.inhalt.outfits.length} Outfits wiederhergestellt.`)
    } catch (e) {
      setStand(undefined)
      setBackup(undefined)
      setFehler(`${fehlertext(e)} Deine bisherigen Daten sind unverändert.`)
    }
  }

  const zahl = (n: number, eins: string, viele: string) => (n === 1 ? `1 ${eins}` : `${n} ${viele}`)

  return (
    <Blatt titel="Wiederherstellen" schliesse={schliesse} gesperrt={!!stand}>
      {fehler && (
        <p className="fehler" role="alert">
          {fehler}
        </p>
      )}
      {!fehler && !backup && <p>Backup wird geprüft …</p>}
      {stand ? (
        <>
          <p>
            Outfit {stand[0]} von {stand[1]} wird zurückgeholt. Lass die App so lange offen.
          </p>
          <Balken wert={stand[0]} von={stand[1]} />
        </>
      ) : (
        backup && (
          <>
            <p>
              Backup vom {tagKurz(alsTag(new Date(backup.inhalt.erstelltAm)))} mit{' '}
              {zahl(backup.inhalt.outfits.length, 'Outfit', 'Outfits')} und{' '}
              {zahl(backup.inhalt.tragen.length, 'Trage-Eintrag', 'Trage-Einträgen')}.
            </p>
            {vorhanden > 0 && (
              <p className="warnung">
                Achtung: {zahl(vorhanden, 'Outfit', 'Outfits')} auf diesem Gerät {vorhanden === 1 ? 'wird' : 'werden'}{' '}
                überschrieben. Was nicht im Backup steckt, ist danach weg.
              </p>
            )}
            <div className="stapel">
              <button className={vorhanden ? 'knopf gefahr' : 'knopf haupt'} onClick={starte}>
                {vorhanden ? 'Überschreiben und wiederherstellen' : 'Wiederherstellen'}
              </button>
              <button className="knopf" onClick={schliesse}>
                Abbrechen
              </button>
            </div>
          </>
        )
      )}
    </Blatt>
  )
}
