import type { ReactNode } from 'react'

interface Props {
  className?: string
  /** Öffnet direkt die Rückkamera statt der Mediathek */
  kamera?: boolean
  mehrere?: boolean
  accept?: string
  wenn: (dateien: File[]) => void
  children: ReactNode
}

/** Das Label ist die Schaltfläche: So öffnet iOS Kamera und Auswahl zuverlässig. */
export function DateiKnopf({ className = 'knopf', kamera, mehrere, accept = 'image/*', wenn, children }: Props) {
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

export function Leer({ titel, text, children }: { titel: string; text: string; children?: ReactNode }) {
  return (
    <div className="leer">
      <h2>{titel}</h2>
      <p>{text}</p>
      {children}
    </div>
  )
}
