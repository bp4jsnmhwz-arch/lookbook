import { Check, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { legeOutfitsAn } from '../daten/aktionen'
import { aufnahmetag, verarbeiteFoto, type Bild } from '../daten/bild'
import { heute, istTag, tagKurz, tagZahl } from '../daten/datum'
import { WAERMEN, type Tag, type Waerme } from '../daten/typen'
import { Blatt, Frage } from '../teile/Blatt'
import { KategorieWahl, WaermeWahl, useKategorien } from '../teile/Felder'
import { aufgabe, fehlertext, melde } from '../zustand'

interface Posten {
  nr: number
  url: string
  bild: Bild
  kategorieIds: string[]
  waerme?: Waerme
  /** Vorschlag aus EXIF, gilt erst nach Zustimmung */
  aufgenommen?: Tag
  getragenAm?: Tag
}

export function Import({ dateien }: { dateien: File[] }) {
  const [posten, setPosten] = useState<Posten[]>([])
  const [gelesen, setGelesen] = useState(0)
  const [unlesbar, setUnlesbar] = useState(0)
  const [markiert, setMarkiert] = useState<Set<number>>(new Set())
  const [fragen, setFragen] = useState(false)
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState<string>()
  const gesperrt = useRef(false)
  const kategorien = useKategorien()

  // Nacheinander, damit das iPhone nie viele große Fotos zugleich im Speicher hält.
  useEffect(() => {
    let weg = false
    const urls: string[] = []
    setPosten([])
    setGelesen(0)
    setUnlesbar(0)
    void (async () => {
      for (const [nr, datei] of dateien.entries()) {
        try {
          const [bild, tag] = [await verarbeiteFoto(datei), await aufnahmetag(datei)]
          if (weg) return
          const url = URL.createObjectURL(bild.vorschau)
          urls.push(url)
          const aufgenommen = tag && tag <= heute() ? tag : undefined
          setPosten((p) => [...p, { nr, url, bild, kategorieIds: [], aufgenommen }])
        } catch {
          if (weg) return
          setUnlesbar((n) => n + 1)
        }
        setGelesen(nr + 1)
      }
    })()
    return () => {
      weg = true
      urls.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [dateien])

  const schliesse = () => aufgabe.setze(null)
  const fertigGelesen = gelesen === dateien.length
  const gemeint = markiert.size ? posten.filter((p) => markiert.has(p.nr)) : posten
  const aendere = (f: (p: Posten) => Partial<Posten>) =>
    setPosten((alle) => alle.map((p) => (!markiert.size || markiert.has(p.nr) ? { ...p, ...f(p) } : p)))

  // Was alle gemeinten Fotos teilen, erscheint als ausgewählt.
  const gemeinsame = (gemeint[0]?.kategorieIds ?? []).filter((k) => gemeint.every((p) => p.kategorieIds.includes(k)))
  const waerme = gemeint.every((p) => p.waerme === gemeint[0]?.waerme) ? gemeint[0]?.waerme : undefined
  const mitDatum = gemeint.filter((p) => p.aufgenommen)
  const datumAn = mitDatum.length > 0 && mitDatum.every((p) => p.getragenAm)
  const einzelnes = markiert.size === 1 ? gemeint[0] : undefined

  async function speichere() {
    if (gesperrt.current) return
    gesperrt.current = true
    setLaeuft(true)
    try {
      await legeOutfitsAn(
        posten.map((p) => ({
          bild: p.bild,
          angaben: { kategorieIds: p.kategorieIds, favorit: false, notiz: '', ...(p.waerme && { waerme: p.waerme }) },
          ...(p.getragenAm && { getragen: { datum: p.getragenAm } }),
        })),
      )
      schliesse()
      melde(posten.length === 1 ? 'Ein Outfit importiert.' : `${posten.length} Outfits importiert.`)
    } catch (e) {
      setFehler(fehlertext(e))
      gesperrt.current = false
      setLaeuft(false)
    }
  }

  return (
    <Blatt
      voll
      titel="Importieren"
      gesperrt={laeuft}
      schliesse={() => (posten.length ? setFragen(true) : schliesse())}
      fuss={
        <>
          {posten.length > 0 && (
            <div className="import-wahl">
              <p>
                <strong>{markiert.size ? `Für ${markiert.size} ausgewählte` : `Für alle ${posten.length} Fotos`}</strong>
                {markiert.size > 0 && (
                  <>
                    <button className="text" onClick={() => setMarkiert(new Set())}>
                      Auswahl aufheben
                    </button>
                    <button
                      className="rund"
                      aria-label="Ausgewählte nicht importieren"
                      onClick={() => {
                        setPosten((alle) => alle.filter((p) => !markiert.has(p.nr)))
                        setMarkiert(new Set())
                      }}
                    >
                      <Trash2 size={20} />
                    </button>
                  </>
                )}
              </p>
              <KategorieWahl
                gewaehlt={gemeinsame}
                setze={(neu) => {
                  const dazu = neu.filter((k) => !gemeinsame.includes(k))
                  const weg = gemeinsame.filter((k) => !neu.includes(k))
                  aendere((p) => ({
                    kategorieIds: [...new Set([...p.kategorieIds, ...dazu])].filter((k) => !weg.includes(k)),
                  }))
                }}
              />
              <WaermeWahl wert={waerme} setze={(w) => aendere(() => ({ waerme: w }))} />
              {mitDatum.length > 0 && (
                <label className="schalter">
                  <input
                    type="checkbox"
                    checked={datumAn}
                    onChange={(e) => aendere((p) => ({ getragenAm: e.target.checked ? p.aufgenommen : undefined }))}
                  />
                  {einzelnes ? `Getragen am ${tagKurz(einzelnes.aufgenommen!)}` : 'Aufnahmedatum als Tragetag übernehmen'}
                </label>
              )}
              {einzelnes && (einzelnes.getragenAm || !einzelnes.aufgenommen) && (
                <label className="datumszeile">
                  Getragen am
                  <input
                    className="eingabe"
                    type="date"
                    max={heute()}
                    value={einzelnes.getragenAm ?? ''}
                    onChange={(e) => {
                      const tag = e.target.value
                      aendere(() => ({ getragenAm: istTag(tag) && tag <= heute() ? tag : undefined }))
                    }}
                  />
                </label>
              )}
            </div>
          )}
          {fehler && (
            <p className="fehler" role="alert">
              {fehler}
            </p>
          )}
          <button className="knopf haupt breit" disabled={!fertigGelesen || laeuft || !posten.length} onClick={speichere}>
            {!fertigGelesen
              ? `Foto ${Math.min(gelesen + 1, dateien.length)} von ${dateien.length} wird gelesen …`
              : laeuft
                ? 'Speichert …'
                : posten.length === 1
                  ? 'Ein Outfit speichern'
                  : `${posten.length} Outfits speichern`}
          </button>
        </>
      }
    >
      <p className="leise">Tippe Fotos an, um sie einzeln zuzuordnen. Ohne Auswahl gelten die Angaben für alle.</p>
      {unlesbar > 0 && (
        <p className="fehler" role="alert">
          {unlesbar === 1 ? 'Ein Foto konnte' : `${unlesbar} Fotos konnten`} nicht gelesen werden.
        </p>
      )}
      <div className="raster eng">
        {posten.map((p) => {
          const an = markiert.has(p.nr)
          const text = [
            ...(kategorien ?? []).filter((k) => p.kategorieIds.includes(k.id)).map((k) => k.name),
            WAERMEN.find((w) => w.wert === p.waerme)?.name,
          ].filter(Boolean)
          return (
            <button
              key={p.nr}
              className="kachel"
              aria-pressed={an}
              aria-label={`Foto ${p.nr + 1}${text.length ? `: ${text.join(', ')}` : ''}`}
              onClick={() => {
                const neu = new Set(markiert)
                if (!neu.delete(p.nr)) neu.add(p.nr)
                setMarkiert(neu)
              }}
            >
              <div className="bild">
                <img src={p.url} alt="" />
              </div>
              {an && (
                <span className="haken">
                  <Check size={18} aria-hidden />
                </span>
              )}
              {(text.length > 0 || p.getragenAm) && (
                <span className="kacheltext">
                  {text.join(' · ')}
                  {p.getragenAm && <span>{tagZahl(p.getragenAm)}</span>}
                </span>
              )}
            </button>
          )
        })}
      </div>
      {fragen && (
        <Frage
          titel="Import abbrechen?"
          text="Es wird nichts gespeichert. Deine Fotos in der Fotos-App bleiben unverändert."
          ja="Import abbrechen"
          nein="Weiter importieren"
          onJa={schliesse}
          onNein={() => setFragen(false)}
        />
      )}
    </Blatt>
  )
}
