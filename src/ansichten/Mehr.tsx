import { useLiveQuery } from 'dexie-react-hooks'
import { Archive, Bell, ChevronRight, FolderInput, ImagePlus, MapPin, Tags, Trash2, type LucideIcon } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { benenneKategorieUm, legeKategorieAn, loescheAlles, loescheKategorie } from '../daten/aktionen'
import { alsTag, vorWieLange } from '../daten/datum'
import { db, lies } from '../daten/db'
import type { Kategorie } from '../daten/typen'
import { ladeWetter } from '../daten/wetter'
import { istInstalliert, megabyte, sichereSpeicher } from '../geraet'
import { Blatt, Frage } from '../teile/Blatt'
import { useKategorien } from '../teile/Felder'
import { DateiKnopf, ImportKnopf } from '../teile/Kleinteile'
import { aufgabe, fehlertext, melde } from '../zustand'
import { WiederherstellenBlatt } from './Backup'

const Inhalt = ({ symbol: Symbol, text, info }: { symbol: LucideIcon; text: string; info?: ReactNode }) => (
  <>
    <Symbol size={22} aria-hidden />
    <span>
      {text}
      {info && <small className="leise">{info}</small>}
    </span>
    <ChevronRight size={18} aria-hidden className="leise" />
  </>
)

function KategorieBlatt({ kategorie, schliesse }: { kategorie?: Kategorie; schliesse: () => void }) {
  const [name, setName] = useState(kategorie?.name ?? '')
  const [fehler, setFehler] = useState<string>()
  const [loeschen, setLoeschen] = useState(false)
  const anzahl = useLiveQuery(
    () => (kategorie ? db.outfits.where('kategorieIds').equals(kategorie.id).count() : 0),
    [kategorie],
  )
  return (
    <Blatt titel={kategorie ? 'Kategorie ändern' : 'Neue Kategorie'} schliesse={schliesse}>
      <form
        className="stapel"
        onSubmit={async (e) => {
          e.preventDefault()
          try {
            await (kategorie ? benenneKategorieUm(kategorie.id, name) : legeKategorieAn(name))
            schliesse()
          } catch (f) {
            setFehler(fehlertext(f))
          }
        }}
      >
        <input
          className="eingabe"
          aria-label="Name der Kategorie"
          placeholder="Name"
          maxLength={30}
          value={name}
          onChange={(e) => setName(e.target.value)}
          data-fokus={kategorie ? undefined : true}
        />
        {fehler && (
          <p className="fehler" role="alert">
            {fehler}
          </p>
        )}
        <button className="knopf haupt">Speichern</button>
        {kategorie && (
          <button type="button" className="knopf gefahrtext" onClick={() => setLoeschen(true)}>
            Kategorie löschen
          </button>
        )}
      </form>
      {loeschen && (
        <Frage
          titel={`„${kategorie!.name}“ löschen?`}
          text={anzahl ? `Deine Outfits bleiben erhalten. ${anzahl === 1 ? 'Ein Outfit verliert' : `${anzahl} Outfits verlieren`} nur diese Zuordnung.` : 'Kein Outfit nutzt diese Kategorie.'}
          ja="Kategorie löschen"
          onNein={() => setLoeschen(false)}
          onJa={async () => {
            await loescheKategorie(kategorie!.id)
            schliesse()
          }}
        />
      )}
    </Blatt>
  )
}

function KategorienBlatt({ schliesse }: { schliesse: () => void }) {
  const kategorien = useKategorien()
  const [offen, setOffen] = useState<Kategorie | 'neu'>()
  return (
    <Blatt
      titel="Kategorien"
      schliesse={schliesse}
      fuss={
        <button className="knopf haupt breit" onClick={() => setOffen('neu')}>
          Neue Kategorie
        </button>
      }
    >
      <ul className="liste">
        {kategorien?.map((k) => (
          <li key={k.id}>
            <button onClick={() => setOffen(k)}>
              <span>{k.name}</span>
              <ChevronRight size={18} aria-hidden className="leise" />
            </button>
          </li>
        ))}
      </ul>
      {offen && <KategorieBlatt kategorie={offen === 'neu' ? undefined : offen} schliesse={() => setOffen(undefined)} />}
    </Blatt>
  )
}

function ErinnerungBlatt({ schliesse }: { schliesse: () => void }) {
  return (
    <Blatt titel="Erinnerung um 6:30 Uhr" schliesse={schliesse}>
      <p>Dein iPhone erinnert dich selbst, ganz ohne Server. Einmal einrichten genügt:</p>
      <ol className="anleitung">
        <li>
          Öffne die App <b>Kurzbefehle</b> und tippe unten auf <b>Automation</b>.
        </li>
        <li>
          Tippe auf <b>+</b> und wähle <b>Tageszeit</b>.
        </li>
        <li>
          Stelle <b>6:30 Uhr</b> ein, dann <b>Wöchentlich</b> mit <b>Mo, Di, Mi und Do</b>.
        </li>
        <li>
          Wähle <b>Sofort ausführen</b> und tippe auf <b>Weiter</b>.
        </li>
        <li>
          Lege eine neue leere Automation an und füge die Aktion <b>Mitteilung anzeigen</b> hinzu.
        </li>
        <li>
          Trage diesen Text ein: <b>Foto vom heutigen Outfit machen</b>
        </li>
        <li>
          Tippe auf <b>Fertig</b>.
        </li>
      </ol>
      <p className="warnung">
        Füge keinen Link hinzu. Er würde in Safari landen, und dort sieht die App deine Outfits nicht. Öffne Lookbook
        immer über das Symbol auf dem Home-Bildschirm.
      </p>
    </Blatt>
  )
}

function Speicherinfo() {
  const [info, setInfo] = useState<{ sicher: boolean; belegt?: number }>()
  const anzahl = useLiveQuery(() => db.outfits.count())
  useEffect(() => {
    void (async () => {
      const sicher = await sichereSpeicher()
      const belegt = await navigator.storage?.estimate?.().then((e) => e.usage, () => undefined)
      setInfo({ sicher, belegt })
    })()
  }, [anzahl])
  return (
    <p className="leise klein mittig">
      {anzahl ?? 0} Outfits{info?.belegt ? `, rund ${megabyte(info.belegt)}` : ''}, nur auf diesem Gerät.
      <br />
      {info && (info.sicher ? 'Der Speicher ist vor automatischem Löschen geschützt.' : 'Der Speicher ist nicht dauerhaft zugesichert. Mach regelmäßig Backups.')}
      <br />
      Version {__APP_VERSION__}
      {istInstalliert() ? '' : ', im Browser geöffnet'}. Wetter von Open-Meteo.com
    </p>
  )
}

export function Mehr() {
  const [blatt, setBlatt] = useState<'kategorien' | 'erinnerung' | 'loeschen'>()
  const [datei, setDatei] = useState<File>()
  const letztes = useLiveQuery(async () => ({ wert: await lies<number>('letztesBackup') }))
  const zu = () => setBlatt(undefined)
  return (
    <div className="seite">
      <h1>Mehr</h1>
      <div className="menue">
        <button onClick={() => aufgabe.setze({ art: 'backup' })}>
          <Inhalt
            symbol={Archive}
            text="Backup erstellen"
            info={letztes && (letztes.wert ? `Zuletzt ${vorWieLange(alsTag(new Date(letztes.wert)))}` : 'Noch nie gesichert')}
          />
        </button>
        <DateiKnopf className="" accept=".zip,application/zip" wenn={([d]) => setDatei(d)}>
          <Inhalt symbol={FolderInput} text="Aus Backup wiederherstellen" />
        </DateiKnopf>
      </div>
      <div className="menue">
        <ImportKnopf className="">
          <Inhalt symbol={ImagePlus} text="Fotos importieren" />
        </ImportKnopf>
        <button onClick={() => setBlatt('kategorien')}>
          <Inhalt symbol={Tags} text="Kategorien" />
        </button>
        <button onClick={() => setBlatt('erinnerung')}>
          <Inhalt symbol={Bell} text="Erinnerung einrichten" info="Mo bis Do um 6:30 Uhr" />
        </button>
        <button
          onClick={async () =>
            melde((await ladeWetter(true)) ? 'Standort und Wetter sind aktuell.' : 'Kein Wetter verfügbar. Speichern klappt trotzdem.')
          }
        >
          <Inhalt symbol={MapPin} text="Standort für Wetter erneuern" info="Auf etwa 10 km gerundet" />
        </button>
      </div>
      <div className="menue">
        <button className="gefahrtext" onClick={() => setBlatt('loeschen')}>
          <Inhalt symbol={Trash2} text="Alle Daten löschen" />
        </button>
      </div>
      <Speicherinfo />

      {blatt === 'kategorien' && <KategorienBlatt schliesse={zu} />}
      {blatt === 'erinnerung' && <ErinnerungBlatt schliesse={zu} />}
      {blatt === 'loeschen' && (
        <Frage
          titel="Alle Daten löschen?"
          text="Alle Outfits, Fotos, Trage-Einträge und eigenen Kategorien verschwinden von diesem Gerät. Ohne Backup lassen sie sich nicht zurückholen."
          ja="Endgültig löschen"
          onNein={zu}
          onJa={async () => {
            try {
              await loescheAlles()
              melde('Alle Daten sind gelöscht.')
            } catch (e) {
              melde(fehlertext(e))
            }
            zu()
          }}
        />
      )}
      {datei && <WiederherstellenBlatt datei={datei} schliesse={() => setDatei(undefined)} />}
    </div>
  )
}
