import { Camera, Images, Shuffle } from 'lucide-react'
import { zeigeGemischt } from '../router'
import { fuegeHinzu } from '../zustand'
import { DateiKnopf } from './Kleinteile'

/** Immer in Daumennähe: aus Fotos wählen, fotografieren, stöbern. */
export function Leiste({ album, kategorieId, mischbar }: { album: string; kategorieId?: string; mischbar: boolean }) {
  return (
    <footer className="leiste">
      <DateiKnopf className="rund gross" mehrere wenn={(d) => fuegeHinzu(d, false, kategorieId)}>
        <Images role="img" aria-label="Aus Fotos hinzufügen" />
      </DateiKnopf>
      <DateiKnopf className="knopf haupt" kamera wenn={(d) => fuegeHinzu(d, true, kategorieId)}>
        <Camera aria-hidden /> Neues Outfit
      </DateiKnopf>
      <button
        className="rund gross"
        disabled={!mischbar}
        onClick={() => zeigeGemischt(album)}
        aria-label="Zufällig stöbern"
      >
        <Shuffle />
      </button>
    </footer>
  )
}
