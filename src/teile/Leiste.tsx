import { Camera, Images } from 'lucide-react'
import { fuegeHinzu } from '../zustand'
import { DateiKnopf } from './Kleinteile'

/** Immer in Daumennähe: aus Fotos wählen oder fotografieren. */
export function Leiste({ kategorieId }: { kategorieId?: string }) {
  return (
    <footer className="leiste">
      <DateiKnopf className="rund gross" mehrere wenn={(d) => fuegeHinzu(d, false, kategorieId)}>
        <Images role="img" aria-label="Aus Fotos hinzufügen" />
      </DateiKnopf>
      <DateiKnopf className="knopf haupt" kamera wenn={(d) => fuegeHinzu(d, true, kategorieId)}>
        <Camera aria-hidden /> Neues Outfit
      </DateiKnopf>
    </footer>
  )
}
