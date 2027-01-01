import { useLiveQuery } from 'dexie-react-hooks'
import { Camera, MapPin, RotateCcw, Sparkles } from 'lucide-react'
import { backupFaellig } from '../daten/backup'
import { tagLang } from '../daten/datum'
import { db, lies } from '../daten/db'
import { WETTERLAGEN, type Outfit } from '../daten/typen'
import { ladeWetter, useWetter } from '../daten/wetter'
import { istInstalliert, istIos } from '../geraet'
import { oeffne } from '../router'
import { Bild } from '../teile/Bild'
import { DateiKnopf, ImportKnopf, WetterSymbol } from '../teile/Kleinteile'
import { aufgabe, starteSpeichern, useHeute } from '../zustand'

function Wetterzeile() {
  const { art, wetter } = useWetter()
  if (wetter) {
    return (
      <button className="wetter" onClick={() => void ladeWetter(true)} aria-label="Wetter aktualisieren">
        <WetterSymbol lage={wetter.wetterlage} />
        <strong>{wetter.temperatur} °C</strong>
        <span>{WETTERLAGEN[wetter.wetterlage]}</span>
        <span className="leise">
          {wetter.tief}° bis {wetter.hoch}°
          {art === 'offline' &&
            `, Stand ${new Date(wetter.zeit).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`}
        </span>
      </button>
    )
  }
  const text = {
    laedt: 'Wetter lädt …',
    bereit: '',
    offline: 'Kein Wetter, erneut versuchen',
    ohneStandort: 'Standort für das Wetter erlauben',
    standortVerweigert: 'Standort gesperrt. Wärme kannst du selbst wählen.',
  }[art]
  return (
    <button className="wetter leise" onClick={() => void ladeWetter(true)}>
      <MapPin size={20} aria-hidden /> {text}
    </button>
  )
}

function Hinweise({ outfits }: { outfits: { anzahl: number; aeltestes?: number } }) {
  const letztes = useLiveQuery(async () => ({ wert: await lies<number>('letztesBackup') }))
  if (istIos() && !istInstalliert()) {
    return (
      <p className="hinweis">
        Du bist in Safari. Installiere Lookbook zuerst: Teilen, dann „Zum Home-Bildschirm“. Was du hier speicherst,
        erscheint nicht in der installierten App.
      </p>
    )
  }
  if (!letztes || !backupFaellig(letztes.wert, outfits.anzahl, outfits.aeltestes)) return null
  return (
    <button className="hinweis" onClick={() => aufgabe.setze({ art: 'backup' })}>
      {letztes.wert === undefined ? 'Noch kein Backup.' : 'Letztes Backup älter als 30 Tage.'} <u>Jetzt sichern</u>
    </button>
  )
}

export function Heute() {
  const heute = useHeute()
  const stand = useLiveQuery(async () => {
    const eintraege = await db.tragen.where('datum').equals(heute).toArray()
    const outfits = await db.outfits.bulkGet(eintraege.map((e) => e.outfitId))
    return {
      getragen: outfits.filter((o): o is Outfit => !!o),
      anzahl: await db.outfits.count(),
      aeltestes: (await db.outfits.orderBy('erstelltAm').first())?.erstelltAm,
    }
  }, [heute])

  const leer = stand?.anzahl === 0
  const erfasst = !!stand?.getragen.length
  const nimmAuf = ([datei]: File[]) => datei && starteSpeichern(datei, heute)

  return (
    <div className="seite heute">
      <header>
        <h1>{tagLang(heute)}</h1>
        <Wetterzeile />
      </header>
      {stand && <Hinweise outfits={stand} />}

      {erfasst ? (
        <>
          <section className="heute-fotos" aria-label="Heute getragen" data-anzahl={Math.min(2, stand.getragen.length)}>
            {stand.getragen.map((o) => (
              <button key={o.id} onClick={() => oeffne({ art: 'outfit', id: o.id, tag: heute })} aria-label="Outfit öffnen">
                <Bild bildId={o.bildId} art="foto" />
              </button>
            ))}
          </section>
          <p className="status" role="status">
            {stand.getragen.length === 1 ? 'Heute erfasst' : `Heute ${stand.getragen.length} Outfits erfasst`}
          </p>
        </>
      ) : (
        <DateiKnopf className="sucher" kamera wenn={nimmAuf}>
          <span className="ausloeser">
            <Camera size={34} aria-hidden />
          </span>
          <strong>Foto von heute</strong>
          {stand && <span className="leise">{leer ? 'Dein erstes Outfit' : 'Heute noch kein Outfit erfasst'}</span>}
        </DateiKnopf>
      )}

      <div className="heute-aktionen">
        {erfasst && (
          <DateiKnopf className="knopf haupt breit" kamera wenn={nimmAuf}>
            <Camera aria-hidden /> Foto von heute
          </DateiKnopf>
        )}
        {leer ? (
          <ImportKnopf className="knopf breit">Importiere 15 bis 20 Lieblingsoutfits</ImportKnopf>
        ) : (
          <>
            <button className="knopf" onClick={() => aufgabe.setze({ art: 'auswahl', datum: heute })}>
              <RotateCcw aria-hidden /> Wieder getragen
            </button>
            <button className="knopf" onClick={() => oeffne({ art: 'inspirieren' })}>
              <Sparkles aria-hidden /> Inspirier mich
            </button>
          </>
        )}
      </div>
    </div>
  )
}
