import { useLiveQuery } from 'dexie-react-hooks'
import { Heart } from 'lucide-react'
import type { ReactNode } from 'react'
import type { OutfitAngaben } from '../daten/aktionen'
import { db } from '../daten/db'
import { WAERMEN, type Waerme } from '../daten/typen'

export const useKategorien = () => useLiveQuery(() => db.kategorien.orderBy('reihenfolge').toArray())

export function Chip({ an, onClick, children }: { an: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="chip" aria-pressed={an} onClick={onClick}>
      {children}
    </button>
  )
}

export function KategorieWahl({ gewaehlt, setze }: { gewaehlt: string[]; setze: (ids: string[]) => void }) {
  const kategorien = useKategorien()
  return (
    <div className="chips" role="group" aria-label="Kategorien">
      {kategorien?.map((k) => {
        const an = gewaehlt.includes(k.id)
        return (
          <Chip key={k.id} an={an} onClick={() => setze(an ? gewaehlt.filter((x) => x !== k.id) : [...gewaehlt, k.id])}>
            {k.name}
          </Chip>
        )
      })}
      {kategorien?.length === 0 && <p className="leise">Kategorien legst du unter „Mehr“ an.</p>}
    </div>
  )
}

export function WaermeWahl({ wert, setze }: { wert?: Waerme; setze: (w?: Waerme) => void }) {
  return (
    <div className="segment" role="group" aria-label="Wärme">
      {WAERMEN.map((w) => (
        <button
          type="button"
          key={w.wert}
          aria-pressed={wert === w.wert}
          onClick={() => setze(wert === w.wert ? undefined : w.wert)}
        >
          {w.name}
        </button>
      ))}
    </div>
  )
}

export function Herz({ an, setze }: { an: boolean; setze: (an: boolean) => void }) {
  return (
    <button type="button" className="rund herz" aria-pressed={an} aria-label="Favorit" onClick={() => setze(!an)}>
      <Heart fill={an ? 'currentColor' : 'none'} />
    </button>
  )
}

interface Props {
  angaben: OutfitAngaben
  setze: (a: OutfitAngaben) => void
  waermeHinweis?: string
}

export function OutfitFelder({ angaben, setze, waermeHinweis }: Props) {
  return (
    <div className="felder">
      <KategorieWahl gewaehlt={angaben.kategorieIds} setze={(kategorieIds) => setze({ ...angaben, kategorieIds })} />
      <div className="zeile">
        <WaermeWahl wert={angaben.waerme} setze={(waerme) => setze({ ...angaben, waerme })} />
        <Herz an={angaben.favorit} setze={(favorit) => setze({ ...angaben, favorit })} />
      </div>
      {waermeHinweis && <p className="leise klein">{waermeHinweis}</p>}
      <input
        className="eingabe"
        type="text"
        placeholder="Notiz (optional)"
        aria-label="Notiz"
        enterKeyHint="done"
        value={angaben.notiz}
        onChange={(e) => setze({ ...angaben, notiz: e.target.value })}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
    </div>
  )
}
