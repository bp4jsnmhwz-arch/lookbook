import { useSyncExternalStore } from 'react'
import type { Tag } from './daten/typen'

export const TABS = ['heute', 'outfits', 'kalender', 'mehr'] as const
export type Tab = (typeof TABS)[number]

export interface Ort {
  tab: Tab
  ueber?: { art: 'outfit'; id: string; tag?: Tag } | { art: 'inspirieren' }
}

/** Hash-Adressen funktionieren auf GitHub Pages ohne Serverregeln, auch offline. */
function lese(hash: string): Ort {
  const [pfad = '', suche = ''] = hash.replace(/^#\/?/, '').split('?')
  const [tab, art, id] = pfad.split('/')
  const ort: Ort = { tab: TABS.find((t) => t === tab) ?? 'heute' }
  if (art === 'outfit' && id) ort.ueber = { art, id, tag: new URLSearchParams(suche).get('tag') ?? undefined }
  if (art === 'inspirieren') ort.ueber = { art }
  return ort
}

let hash = location.hash
let ort = lese(hash)
let tiefe = 0

function aktuell(): Ort {
  if (location.hash !== hash) {
    hash = location.hash
    ort = lese(hash)
    // Auch nach der Zurück-Geste von iOS stimmt der Zähler wieder.
    if (!ort.ueber) tiefe = 0
  }
  return ort
}

const abonniere = (h: () => void) => {
  addEventListener('hashchange', h)
  return () => removeEventListener('hashchange', h)
}

export const useOrt = () => useSyncExternalStore(abonniere, aktuell)

/** Tabs ersetzen den Verlauf, damit die Zurück-Geste nicht durch alte Tabs blättert. */
export function zuTab(tab: Tab) {
  tiefe = 0
  location.replace(`#/${tab}`)
}

export function oeffne(ueber: NonNullable<Ort['ueber']>) {
  tiefe++
  const ziel = ueber.art === 'outfit' ? `outfit/${ueber.id}${ueber.tag ? `?tag=${ueber.tag}` : ''}` : ueber.art
  location.hash = `#/${aktuell().tab}/${ziel}`
}

export function zurueck() {
  if (tiefe > 0) {
    tiefe--
    history.back()
  } else zuTab(aktuell().tab)
}
