import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const DAUER = 400
const TOLERANZ = 10
/** So nah am oberen oder unteren Rand scrollt die Seite beim Ziehen mit */
const RAND = 80

interface Zug {
  id: string
  el: HTMLElement
  /** Finger auf dem Schirm */
  x: number
  y: number
  /** Abstand des Fingers zur Ecke der Karte */
  gx: number
  gy: number
  bild: number
}

const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Karten gedrückt halten und an ihren Platz ziehen. Karten tragen data-id und bekommen ihren Platz
 * über die CSS-Eigenschaft order: Würde das Element unter dem Finger im DOM umziehen, verlöre iOS die Berührung.
 */
export function useAnordnen(ids: string[], speichere: (ids: string[]) => Promise<unknown>) {
  const raster = useRef<HTMLDivElement>(null)
  const [eigene, setEigene] = useState<string[]>()
  const [gezogen, setGezogen] = useState<string>()
  const folge = eigene?.length === ids.length && eigene.every((id) => ids.includes(id)) ? eigene : ids
  const schluessel = folge.join()

  const zug = useRef<Zug | null>(null)
  const stand = useRef({ folge, speichere })
  const plaetze = useRef(new Map<string, { x: number; y: number }>())

  // Gespeichert und wieder eingelesen: Ab jetzt gilt allein die Datenbank.
  const gleich = !gezogen && eigene?.join() === ids.join()
  useEffect(() => {
    if (gleich) setEigene(undefined)
  }, [gleich])

  const karte = (id: string) => raster.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`)

  function folgeDemFinger() {
    const z = zug.current
    if (!z || !raster.current) return
    const r = raster.current.getBoundingClientRect()
    z.el.style.translate = `${z.x - z.gx - r.left - z.el.offsetLeft}px ${z.y - z.gy - r.top - z.el.offsetTop}px`
  }

  useLayoutEffect(() => {
    stand.current = { folge, speichere }
  })

  // Die übrigen Karten gleiten an ihren neuen Platz.
  useLayoutEffect(() => {
    for (const id of stand.current.folge) {
      const el = karte(id)
      if (!el) continue
      const alt = plaetze.current.get(id)
      const neu = { x: el.offsetLeft, y: el.offsetTop }
      plaetze.current.set(id, neu)
      if (!zug.current || zug.current.id === id || !alt || (alt.x === neu.x && alt.y === neu.y) || ruhig()) continue
      el.animate([{ translate: `${alt.x - neu.x}px ${alt.y - neu.y}px` }, { translate: '0 0' }], {
        duration: 220,
        easing: 'ease-out',
      })
    }
    folgeDemFinger()
  }, [schluessel])

  useEffect(() => {
    const wurzel = raster.current!
    const scroller = wurzel.closest<HTMLElement>('[data-scroll]')!
    let uhr: ReturnType<typeof setTimeout> | undefined
    let start = { x: 0, y: 0 }

    function sucheplatz(z: Zug) {
      const { folge } = stand.current
      const r = wurzel.getBoundingClientRect()
      const [x, y] = [z.x - z.gx - r.left, z.y - z.gy - r.top]
      let ziel = folge.indexOf(z.id)
      let naechster = Infinity
      folge.forEach((id, i) => {
        const el = karte(id)
        if (!el) return
        const weite = Math.hypot(el.offsetLeft - x, el.offsetTop - y)
        if (weite < naechster) [naechster, ziel] = [weite, i]
      })
      if (folge[ziel] === z.id) return
      const neu = folge.filter((id) => id !== z.id)
      neu.splice(ziel, 0, z.id)
      setEigene(neu)
    }

    function takt() {
      const z = zug.current
      if (!z) return
      const r = scroller.getBoundingClientRect()
      const ueber = r.top + RAND - z.y
      const unter = z.y - (r.bottom - RAND)
      const weg = ueber > 0 ? -ueber : unter > 0 ? unter : 0
      if (weg) scroller.scrollTop += Math.sign(weg) * Math.min(12, 2 + Math.abs(weg) / 8)
      folgeDemFinger()
      sucheplatz(z)
      z.bild = requestAnimationFrame(takt)
    }

    function beginne(el: HTMLElement) {
      const r = el.getBoundingClientRect()
      zug.current = { id: el.dataset.id!, el, ...start, gx: start.x - r.left, gy: start.y - r.top, bild: 0 }
      setGezogen(el.dataset.id)
      takt()
    }

    function beende(uebernimm: boolean) {
      clearTimeout(uhr)
      const z = zug.current
      if (!z) return
      cancelAnimationFrame(z.bild)
      zug.current = null
      const weg = z.el.style.translate
      z.el.style.translate = ''
      if (!ruhig()) z.el.animate([{ translate: weg }, { translate: '0 0' }], { duration: 200, easing: 'ease-out' })
      setGezogen(undefined)
      if (!uebernimm) return setEigene(undefined)
      stand.current.speichere(stand.current.folge).catch(() => setEigene(undefined))
    }

    const beiStart = (e: TouchEvent) => {
      clearTimeout(uhr)
      if (e.touches.length > 1) return beende(false)
      const el = (e.target as Element).closest<HTMLElement>('[data-id]')
      const t = e.touches[0]
      if (!el || !t) return
      start = { x: t.clientX, y: t.clientY }
      uhr = setTimeout(() => beginne(el), DAUER)
    }
    const beiZug = (e: TouchEvent) => {
      const t = e.touches[0]!
      if (!zug.current) {
        // Erst bewegt, dann gehalten: Der Finger scrollt.
        if (Math.hypot(t.clientX - start.x, t.clientY - start.y) > TOLERANZ) clearTimeout(uhr)
        return
      }
      e.preventDefault() // sonst scrollt die Seite und iOS bricht die Berührung ab
      zug.current.x = t.clientX
      zug.current.y = t.clientY
    }
    const beiEnde = (e: TouchEvent) => {
      if (zug.current) e.preventDefault() // kein Tipp auf das Album
      beende(true)
    }
    const beiAbbruch = () => beende(false)
    const beiMenue = (e: Event) => e.preventDefault()

    wurzel.addEventListener('touchstart', beiStart, { passive: true })
    wurzel.addEventListener('touchmove', beiZug, { passive: false })
    wurzel.addEventListener('touchend', beiEnde, { passive: false })
    wurzel.addEventListener('touchcancel', beiAbbruch)
    wurzel.addEventListener('contextmenu', beiMenue)
    return () => {
      beende(false)
      wurzel.removeEventListener('touchstart', beiStart)
      wurzel.removeEventListener('touchmove', beiZug)
      wurzel.removeEventListener('touchend', beiEnde)
      wurzel.removeEventListener('touchcancel', beiAbbruch)
      wurzel.removeEventListener('contextmenu', beiMenue)
    }
  }, [])

  return { raster, folge, gezogen }
}
