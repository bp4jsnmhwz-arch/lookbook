import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react'

const DAUER = 450
const TOLERANZ = 10

/** Langes Drücken per Finger (iOS kennt dafür kein eigenes Ereignis) oder Rechtsklick. */
export function useLangDruck(tue: () => void) {
  const uhr = useRef<ReturnType<typeof setTimeout>>(undefined)
  const start = useRef({ x: 0, y: 0 })
  const ausgeloest = useRef(false)
  const halt = () => clearTimeout(uhr.current)
  useEffect(() => halt, [])

  const loeseAus = () => {
    halt()
    if (ausgeloest.current) return
    ausgeloest.current = true
    tue()
  }
  return {
    onPointerDown: (e: PointerEvent) => {
      halt()
      ausgeloest.current = false
      if (!e.isPrimary || e.pointerType === 'mouse') return
      start.current = { x: e.clientX, y: e.clientY }
      uhr.current = setTimeout(loeseAus, DAUER)
    },
    onPointerMove: (e: PointerEvent) => {
      if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > TOLERANZ) halt()
    },
    onPointerUp: halt,
    // Kommt auch, sobald die Liste zu scrollen beginnt
    onPointerCancel: halt,
    onContextMenu: (e: MouseEvent) => {
      e.preventDefault()
      loeseAus()
    },
    // Der Tipp beim Loslassen soll das Outfit nicht zusätzlich öffnen.
    onClickCapture: (e: MouseEvent) => {
      if (!ausgeloest.current || !e.detail) return
      ausgeloest.current = false
      e.stopPropagation()
    },
  }
}
