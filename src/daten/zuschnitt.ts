/** Rechteck in beliebiger Einheit: Bildpunkte auf dem Schirm oder Anteile von 0 bis 1 */
export interface Rahmen {
  x: number
  y: number
  b: number
  h: number
}

/** Welche Kanten der Finger hält. Keine Kante: der ganze Rahmen wird verschoben. */
export interface Griff {
  links?: boolean
  rechts?: boolean
  oben?: boolean
  unten?: boolean
}

/** Breite zu Höhe der Kacheln im Album. Was so zugeschnitten ist, erscheint dort vollständig. */
export const KACHELFORMAT = 3 / 4

const grenze = (wert: number, von: number, bis: number) => Math.min(Math.max(wert, von), bis)

/** Größter Rahmen im gewünschten Format, mittig im gegebenen */
export function eingepasst(r: Rahmen, format: number): Rahmen {
  const b = Math.min(r.b, r.h * format)
  const h = b / format
  return { x: r.x + (r.b - b) / 2, y: r.y + (r.h - h) / 2, b, h }
}

/** Nimmt die Kanten in Reichweite des Fingers. Neben dem Rahmen: null */
export function greife(r: Rahmen, x: number, y: number, reichweite: number): Griff | null {
  if (x < r.x - reichweite || x > r.x + r.b + reichweite || y < r.y - reichweite || y > r.y + r.h + reichweite)
    return null
  return {
    links: Math.abs(x - r.x) <= reichweite,
    rechts: Math.abs(x - r.x - r.b) <= reichweite,
    oben: Math.abs(y - r.y) <= reichweite,
    unten: Math.abs(y - r.y - r.h) <= reichweite,
  }
}

/** Rahmen nach einer Fingerbewegung um dx, dy. Bleibt immer im Foto und nie kleiner als min. */
export function ziehe(
  r: Rahmen,
  griff: Griff,
  dx: number,
  dy: number,
  flaeche: { b: number; h: number },
  min: number,
  format?: number,
): Rahmen {
  const { links, rechts, oben, unten } = griff
  if (!links && !rechts && !oben && !unten) {
    return { ...r, x: grenze(r.x + dx, 0, flaeche.b - r.b), y: grenze(r.y + dy, 0, flaeche.h - r.h) }
  }
  if (!format) {
    const x1 = links ? grenze(r.x + dx, 0, r.x + r.b - min) : r.x
    const y1 = oben ? grenze(r.y + dy, 0, r.y + r.h - min) : r.y
    const x2 = rechts ? grenze(r.x + r.b + dx, r.x + min, flaeche.b) : r.x + r.b
    const y2 = unten ? grenze(r.y + r.h + dy, r.y + min, flaeche.h) : r.y + r.h
    return { x: x1, y: y1, b: x2 - x1, h: y2 - y1 }
  }
  // Festes Format: Die gegenüberliegende Kante (sonst die Mitte) bleibt stehen.
  const ax = links ? r.x + r.b : rechts ? r.x : r.x + r.b / 2
  const ay = oben ? r.y + r.h : unten ? r.y : r.y + r.h / 2
  const platzB = links ? ax : rechts ? flaeche.b - ax : 2 * Math.min(ax, flaeche.b - ax)
  const platzH = oben ? ay : unten ? flaeche.h - ay : 2 * Math.min(ay, flaeche.h - ay)
  const ausBreite = r.b + (links ? -dx : rechts ? dx : 0)
  const ausHoehe = (r.h + (oben ? -dy : unten ? dy : 0)) * format
  const wunsch = Math.abs(ausBreite - r.b) > Math.abs(ausHoehe - r.b) ? ausBreite : ausHoehe
  const b = Math.min(Math.max(wunsch, min, min * format), platzB, platzH * format)
  const h = b / format
  return {
    x: links ? ax - b : rechts ? ax : ax - b / 2,
    y: oben ? ay - h : unten ? ay : ay - h / 2,
    b,
    h,
  }
}
