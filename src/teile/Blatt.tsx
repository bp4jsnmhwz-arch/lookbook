import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'

interface Props {
  titel: string
  schliesse: () => void
  children: ReactNode
  /** Fester Bereich am unteren Rand, in Daumenreichweite */
  fuss?: ReactNode
  voll?: boolean
  gesperrt?: boolean
  /** Titel nur für Bedienhilfen, die Ansicht bringt ihren eigenen Kopf mit */
  ohneKopf?: boolean
}

/** Blatt von unten bzw. Vollbild. <dialog> übernimmt Fokus und Bedienhilfen. */
export function Blatt({ titel, schliesse, children, fuss, voll, gesperrt, ohneKopf }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  // Öffnet sich das Blatt unter dem Finger (langes Drücken), zählt dessen Loslassen nicht als Tipp.
  const beruehrt = useRef(false)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    // Sonst springt der Fokus auf „Schließen“ und zeigt dort einen Rahmen.
    ;(d.querySelector<HTMLElement>('[data-fokus]') ?? d).focus()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      className={voll ? 'blatt voll' : 'blatt'}
      aria-labelledby={id}
      onPointerDownCapture={() => {
        beruehrt.current = true
      }}
      onClickCapture={(e) => {
        if (e.detail && !beruehrt.current) e.stopPropagation()
      }}
      onCancel={(e) => {
        if (e.target !== ref.current) return
        e.preventDefault()
        if (!gesperrt) schliesse()
      }}
      onClick={(e) => {
        if (e.target === ref.current && !voll && !gesperrt) schliesse()
      }}
    >
      <div className="blatt-rahmen">
        <header className={ohneKopf ? 'versteckt' : 'blatt-kopf'}>
          <h2 id={id}>{titel}</h2>
          {!gesperrt && !ohneKopf && (
            <button className="rund" onClick={schliesse} aria-label="Schließen">
              <X />
            </button>
          )}
        </header>
        <div className="blatt-inhalt" data-scroll>
          {children}
        </div>
        {fuss && <footer className="blatt-fuss">{fuss}</footer>}
      </div>
    </dialog>
  )
}

interface FrageProps {
  titel: string
  text: string
  ja: string
  nein?: string
  onJa: () => void
  onNein: () => void
}

export function Frage({ titel, text, ja, nein = 'Abbrechen', onJa, onNein }: FrageProps) {
  return (
    <Blatt titel={titel} schliesse={onNein}>
      <p>{text}</p>
      <div className="stapel">
        <button className="knopf gefahr" onClick={onJa}>
          {ja}
        </button>
        <button className="knopf" onClick={onNein}>
          {nein}
        </button>
      </div>
    </Blatt>
  )
}
