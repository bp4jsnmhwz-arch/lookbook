import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { eingepasst, greife, KACHELFORMAT, ziehe, type Griff, type Rahmen } from '../daten/zuschnitt'
import { Blatt } from '../teile/Blatt'

const GANZ: Rahmen = { x: 0, y: 0, b: 1, h: 1 }
const REICHWEITE = 28
const MINDESTENS = 90

interface Props {
  quelle: Blob
  start?: Rahmen
  schliesse: () => void
  uebernimm: (rahmen: Rahmen) => void
}

/** Rahmen an Ecken und Kanten ziehen oder als Ganzes verschieben. Speichert selbst nichts. */
export function Zuschneiden({ quelle, start, schliesse, uebernimm }: Props) {
  const [url, setUrl] = useState<string>()
  const [mass, setMass] = useState<{ b: number; h: number }>()
  const [frei, setFrei] = useState(false)
  // Anteile am Foto, damit der Rahmen auch nach dem Drehen des Geräts stimmt
  const [rahmen, setRahmen] = useState<Rahmen>(start ?? GANZ)
  const foto = useRef<HTMLDivElement>(null)
  const zug = useRef<{ finger: number; x: number; y: number; griff: Griff; rahmen: Rahmen } | null>(null)

  useEffect(() => {
    const neu = URL.createObjectURL(quelle)
    setUrl(neu)
    return () => URL.revokeObjectURL(neu)
  }, [quelle])

  /** Kachelformat, umgerechnet in Anteile dieses Fotos */
  const format = mass && (KACHELFORMAT * mass.h) / mass.b

  const inPunkten = (r: Rahmen, f: DOMRect) => ({
    x: r.x * f.width,
    y: r.y * f.height,
    b: r.b * f.width,
    h: r.h * f.height,
  })

  function beginne(e: PointerEvent) {
    if (zug.current || !foto.current) return
    const f = foto.current.getBoundingClientRect()
    const r = inPunkten(rahmen, f)
    const griff = greife(r, e.clientX - f.left, e.clientY - f.top, REICHWEITE)
    if (!griff) return
    e.currentTarget.setPointerCapture(e.pointerId)
    zug.current = { finger: e.pointerId, x: e.clientX, y: e.clientY, griff, rahmen: r }
  }
  function bewege(e: PointerEvent) {
    const z = zug.current
    if (!z || z.finger !== e.pointerId || !foto.current) return
    const f = foto.current.getBoundingClientRect()
    const min = Math.min(MINDESTENS, f.width, f.height)
    const r = ziehe(
      z.rahmen,
      z.griff,
      e.clientX - z.x,
      e.clientY - z.y,
      { b: f.width, h: f.height },
      min,
      frei ? undefined : KACHELFORMAT,
    )
    setRahmen({ x: r.x / f.width, y: r.y / f.height, b: r.b / f.width, h: r.h / f.height })
  }
  const ende = (e: PointerEvent) => {
    if (zug.current?.finger === e.pointerId) zug.current = null
  }
  const prozent = (n: number) => `${n * 100}%`

  return (
    <Blatt
      voll
      titel="Zuschneiden"
      schliesse={schliesse}
      fuss={
        <>
          <div className="segment zwei" role="group" aria-label="Format">
            <button
              aria-pressed={!frei}
              onClick={() => {
                setFrei(false)
                if (format) setRahmen(eingepasst(rahmen, format))
              }}
            >
              Albumformat
            </button>
            <button aria-pressed={frei} onClick={() => setFrei(true)}>
              Frei
            </button>
          </div>
          <button className="knopf haupt breit" disabled={!mass} onClick={() => uebernimm(rahmen)}>
            Übernehmen
          </button>
        </>
      }
    >
      <div className="buehne" onPointerDown={beginne} onPointerMove={bewege} onPointerUp={ende} onPointerCancel={ende}>
        <div className="buehne-mitte">
          <div
            ref={foto}
            className="schnittfoto"
            style={
              mass && { aspectRatio: `${mass.b} / ${mass.h}`, width: `min(100cqw, ${(100 * mass.b) / mass.h}cqh)` }
            }
          >
            {url && (
              <img
                src={url}
                alt="Foto zum Zuschneiden"
                draggable={false}
                onLoad={(e) => {
                  const { naturalWidth: b, naturalHeight: h } = e.currentTarget
                  setMass({ b, h })
                  if (!start) setRahmen(eingepasst(GANZ, (KACHELFORMAT * h) / b))
                  else setFrei(Math.abs((start.b * b) / (start.h * h) - KACHELFORMAT) > 0.01)
                }}
              />
            )}
            {mass && (
              <div
                className="schnittrahmen"
                style={{
                  left: prozent(rahmen.x),
                  top: prozent(rahmen.y),
                  width: prozent(rahmen.b),
                  height: prozent(rahmen.h),
                }}
              >
                <i />
                <i />
                <i />
                <i />
              </div>
            )}
          </div>
        </div>
      </div>
    </Blatt>
  )
}
