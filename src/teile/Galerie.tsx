import { useLiveQuery } from 'dexie-react-hooks'
import { Heart } from 'lucide-react'
import { memo } from 'react'
import { db } from '../daten/db'
import { WAERMEN, type Outfit } from '../daten/typen'
import { OHNE_KATEGORIE, type Filter } from '../zustand'
import { Bild } from './Bild'
import { Chip, useKategorien } from './Felder'

export const useOutfits = () => useLiveQuery(() => db.outfits.orderBy('erstelltAm').reverse().toArray())

const passt = (o: Outfit, f: Filter) =>
  (!f.favorit || o.favorit) &&
  (!f.waerme || o.waerme === f.waerme) &&
  (!f.kategorie ||
    (f.kategorie === OHNE_KATEGORIE ? o.kategorieIds.length === 0 : o.kategorieIds.includes(f.kategorie)))

export const filtere = (outfits: Outfit[], f: Filter) => outfits.filter((o) => passt(o, f))
export const istGefiltert = (f: Filter) => f.favorit || !!f.waerme || !!f.kategorie

export function FilterLeiste({ filter, setze, outfits }: { filter: Filter; setze: (f: Filter) => void; outfits: Outfit[] }) {
  const kategorien = useKategorien() ?? []
  const schalte = (kategorie: string) =>
    setze({ ...filter, kategorie: filter.kategorie === kategorie ? undefined : kategorie })
  const ohne = filter.kategorie === OHNE_KATEGORIE || outfits.some((o) => o.kategorieIds.length === 0)
  return (
    <div className="filter">
      <div className="schiene" role="group" aria-label="Nach Kategorie filtern">
        {kategorien.map((k) => (
          <Chip key={k.id} an={filter.kategorie === k.id} onClick={() => schalte(k.id)}>
            {k.name}
          </Chip>
        ))}
        {ohne && (
          <Chip an={filter.kategorie === OHNE_KATEGORIE} onClick={() => schalte(OHNE_KATEGORIE)}>
            Ohne Kategorie
          </Chip>
        )}
      </div>
      <div className="schiene" role="group" aria-label="Nach Favoriten und Wärme filtern">
        <Chip an={filter.favorit} onClick={() => setze({ ...filter, favorit: !filter.favorit })}>
          <Heart aria-hidden size={16} /> Favoriten
        </Chip>
        {WAERMEN.map((w) => (
          <Chip
            key={w.wert}
            an={filter.waerme === w.wert}
            onClick={() => setze({ ...filter, waerme: filter.waerme === w.wert ? undefined : w.wert })}
          >
            {w.name}
          </Chip>
        ))}
      </div>
    </div>
  )
}

const Kachel = memo(function Kachel({ outfit, name, tippe }: { outfit: Outfit; name: string; tippe: (id: string) => void }) {
  return (
    <button className="kachel" onClick={() => tippe(outfit.id)} aria-label={name}>
      <Bild bildId={outfit.bildId} />
      {outfit.favorit && <Heart className="marke" fill="currentColor" size={18} aria-hidden />}
    </button>
  )
})

/** tippe muss stabil sein (useCallback oder Modulfunktion), sonst wirkt memo nicht. */
export function Raster({ outfits, tippe }: { outfits: Outfit[]; tippe: (id: string) => void }) {
  const kategorien = useKategorien()
  const namen = new Map(kategorien?.map((k) => [k.id, k.name]))
  return (
    <div className="raster">
      {outfits.map((o) => (
        <Kachel
          key={o.id}
          outfit={o}
          name={['Outfit', ...o.kategorieIds.map((k) => namen.get(k) ?? ''), o.notiz].filter(Boolean).join(', ')}
          tippe={tippe}
        />
      ))}
    </div>
  )
}
