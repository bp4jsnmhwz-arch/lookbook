import { useEffect, useRef, useState } from 'react'
import { db } from '../daten/db'

type Rueckruf = (nah: boolean) => void
const beobachter = new WeakMap<Element, { io: IntersectionObserver; ziele: WeakMap<Element, Rueckruf> }>()

/** Ein gemeinsamer Beobachter je Scrollbereich, damit auch hunderte Bilder flüssig bleiben. */
function beobachte(el: Element, ruf: Rueckruf) {
  const wurzel = el.closest('[data-scroll]') ?? document.body
  let b = beobachter.get(wurzel)
  if (!b) {
    const ziele = new WeakMap<Element, Rueckruf>()
    const io = new IntersectionObserver((es) => es.forEach((e) => ziele.get(e.target)?.(e.isIntersecting)), {
      root: wurzel === document.body ? null : wurzel,
      rootMargin: '900px',
    })
    b = { io, ziele }
    beobachter.set(wurzel, b)
  }
  const { io, ziele } = b
  ziele.set(el, ruf)
  io.observe(el)
  return () => {
    io.unobserve(el)
    ziele.delete(el)
  }
}

interface Props {
  bildId: string
  art?: 'vorschau' | 'foto'
  alt?: string
  className?: string
}

/** Lädt das Bild erst in Sichtnähe aus der Datenbank und gibt es danach wieder frei. */
export function Bild({ bildId, art = 'vorschau', alt = '', className = '' }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [nah, setNah] = useState(false)
  const [url, setUrl] = useState<string>()

  useEffect(() => beobachte(ref.current!, setNah), [])

  useEffect(() => {
    if (!nah) return
    let weg = false
    let neu: string | undefined
    void db[art === 'foto' ? 'fotos' : 'vorschau'].get(bildId).then((b) => {
      if (weg || !b) return
      neu = URL.createObjectURL(new Blob([b.daten], { type: 'image/jpeg' }))
      setUrl(neu)
    })
    return () => {
      weg = true
      setUrl(undefined)
      if (neu) URL.revokeObjectURL(neu)
    }
  }, [nah, bildId, art])

  return (
    <div ref={ref} className={`bild ${className}`}>
      {url && <img src={url} alt={alt} decoding="async" draggable={false} />}
    </div>
  )
}
