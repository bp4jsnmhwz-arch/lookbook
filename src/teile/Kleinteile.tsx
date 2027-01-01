import type { LucideIcon } from 'lucide-react'
import { Cloud, CloudFog, CloudLightning, CloudRain, CloudSnow, Sun } from 'lucide-react'
import type { ReactNode } from 'react'
import { WETTERLAGEN, type Tragen, type Wetterlage } from '../daten/typen'
import { aufgabe } from '../zustand'

const SYMBOLE: Record<Wetterlage, LucideIcon> = {
  sonnig: Sun,
  bewoelkt: Cloud,
  nebel: CloudFog,
  regen: CloudRain,
  schnee: CloudSnow,
  gewitter: CloudLightning,
}

export function WetterSymbol({ lage, size = 20 }: { lage: Wetterlage; size?: number }) {
  const Symbol = SYMBOLE[lage]
  return <Symbol size={size} aria-hidden />
}

export const wetterText = (e: Pick<Tragen, 'temperatur' | 'wetterlage'>) =>
  [e.temperatur !== undefined && `${e.temperatur} °C`, e.wetterlage && WETTERLAGEN[e.wetterlage]]
    .filter(Boolean)
    .join(', ')

interface FotoProps {
  className?: string
  /** Öffnet direkt die Rückkamera statt der Mediathek */
  kamera?: boolean
  mehrere?: boolean
  accept?: string
  wenn: (dateien: File[]) => void
  children: ReactNode
}

/** Das Label ist die Schaltfläche: So öffnet iOS Kamera und Auswahl zuverlässig. */
export function DateiKnopf({ className = 'knopf', kamera, mehrere, accept = 'image/*', wenn, children }: FotoProps) {
  return (
    <label className={className}>
      <input
        type="file"
        className="versteckt"
        accept={accept}
        multiple={mehrere}
        {...(kamera && { capture: 'environment' as const })}
        onChange={(e) => {
          const dateien = [...(e.target.files ?? [])]
          e.target.value = '' // gleiche Datei erneut wählbar
          if (dateien.length) wenn(dateien)
        }}
      />
      {children}
    </label>
  )
}

export const ImportKnopf = ({ className, children }: { className?: string; children: ReactNode }) => (
  <DateiKnopf className={className} mehrere wenn={(dateien) => aufgabe.setze({ art: 'import', dateien })}>
    {children}
  </DateiKnopf>
)

export function Leer({ titel, text, children }: { titel: string; text: string; children?: ReactNode }) {
  return (
    <div className="leer">
      <h2>{titel}</h2>
      <p>{text}</p>
      {children}
    </div>
  )
}
