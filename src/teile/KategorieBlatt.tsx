import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { benenneKategorieUm, legeKategorieAn, loescheKategorie } from '../daten/aktionen'
import { db } from '../daten/db'
import type { Kategorie } from '../daten/typen'
import { fehlertext } from '../zustand'
import { Blatt, Frage } from './Blatt'

interface Props {
  kategorie?: Kategorie
  schliesse: () => void
  /** Nach dem Anlegen, mit der neuen Id */
  angelegt?: (id: string) => void
  geloescht?: () => void
}

export function KategorieBlatt({ kategorie, schliesse, angelegt, geloescht }: Props) {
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
            if (kategorie) await benenneKategorieUm(kategorie.id, name)
            else {
              const id = await legeKategorieAn(name)
              angelegt?.(id)
            }
            schliesse()
          } catch (f) {
            setFehler(fehlertext(f))
          }
        }}
      >
        <input
          className="eingabe"
          aria-label="Name der Kategorie"
          placeholder="Name, z. B. Festlich"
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
          text={
            anzahl
              ? `Deine Outfits bleiben erhalten. ${anzahl === 1 ? 'Ein Outfit verliert' : `${anzahl} Outfits verlieren`} nur diese Zuordnung.`
              : 'Kein Outfit nutzt diese Kategorie.'
          }
          ja="Kategorie löschen"
          onNein={() => setLoeschen(false)}
          onJa={async () => {
            await loescheKategorie(kategorie!.id)
            schliesse()
            geloescht?.()
          }}
        />
      )}
    </Blatt>
  )
}
