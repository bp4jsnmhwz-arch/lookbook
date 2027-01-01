import { useSyncExternalStore } from 'react'

export interface Ort {
  /** Kategorie-Id oder „alle“, „favoriten“, „ohne“ */
  album?: string
  outfit?: string
  mischen?: boolean
  mehr?: boolean
}

/** Hash-Adressen funktionieren auf GitHub Pages ohne Serverregeln, auch offline. */
function lese(hash: string): Ort {
  const [a, b, c, d] = hash.replace(/^#\/?/, '').split('/')
  if (a === 'mehr') return { mehr: true }
  if (a !== 'album' || !b) return {}
  if (c === 'mischen') return { album: b, mischen: true }
  return c === 'outfit' && d ? { album: b, outfit: d } : { album: b }
}

let hash = location.hash
let ort = lese(hash)
let tiefe = 0

function aktuell(): Ort {
  if (location.hash !== hash) {
    hash = location.hash
    ort = lese(hash)
    // Auch nach der Zurück-Geste von iOS stimmt der Zähler wieder.
    if (!ort.album && !ort.mehr) tiefe = 0
  }
  return ort
}

const abonniere = (h: () => void) => {
  addEventListener('hashchange', h)
  return () => removeEventListener('hashchange', h)
}

export const useOrt = () => useSyncExternalStore(abonniere, aktuell)

function gehe(pfad: string) {
  tiefe++
  location.hash = `#/${pfad}`
}

export const zeigeAlbum = (album: string) => gehe(`album/${album}`)
export const zeigeOutfit = (album: string, outfit: string) => gehe(`album/${album}/outfit/${outfit}`)
export const zeigeGemischt = (album: string) => gehe(`album/${album}/mischen`)
export const zeigeMehr = () => gehe('mehr')

export function zurueck() {
  if (tiefe > 0) {
    tiefe--
    history.back()
    return
  }
  const { album, outfit, mischen } = aktuell()
  location.replace(album && (outfit || mischen) ? `#/album/${album}` : '#/')
}
