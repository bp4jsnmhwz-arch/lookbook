import { istTag } from './datum'
import type { Tag } from './typen'

export const MAX_FOTO = 1600
export const MAX_VORSCHAU = 640

export interface Bild {
  foto: Blob
  vorschau: Blob
}

export function zielgroesse(breite: number, hoehe: number, max: number) {
  const f = Math.min(1, max / Math.max(breite, hoehe))
  return { breite: Math.max(1, Math.round(breite * f)), hoehe: Math.max(1, Math.round(hoehe * f)) }
}

function lade(datei: Blob): Promise<HTMLImageElement> {
  return new Promise((ok, fehler) => {
    const url = URL.createObjectURL(datei)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      ok(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      fehler(new Error('Das Foto konnte nicht gelesen werden.'))
    }
    img.src = url
  })
}

/** Zeichnet verkleinert. Der Browser dreht das Bild dabei laut EXIF-Angabe richtig. */
function zeichne(quelle: HTMLImageElement | HTMLCanvasElement, b: number, h: number, max: number) {
  const ziel = zielgroesse(b, h, max)
  const canvas = document.createElement('canvas')
  canvas.width = ziel.breite
  canvas.height = ziel.hoehe
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Das Foto konnte nicht verkleinert werden.')
  ctx.imageSmoothingQuality = 'high'
  // Weißer Grund, weil JPEG keine Transparenz kennt.
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, ziel.breite, ziel.hoehe)
  ctx.drawImage(quelle, 0, 0, ziel.breite, ziel.hoehe)
  return canvas
}

function alsJpeg(canvas: HTMLCanvasElement, qualitaet: number): Promise<Blob> {
  return new Promise((ok, fehler) =>
    canvas.toBlob(
      (b) => (b ? ok(b) : fehler(new Error('Das Foto konnte nicht verkleinert werden.'))),
      'image/jpeg',
      qualitaet,
    ),
  )
}

export async function verarbeiteFoto(datei: Blob): Promise<Bild> {
  const img = await lade(datei)
  const gross = zeichne(img, img.naturalWidth, img.naturalHeight, MAX_FOTO)
  const klein = zeichne(gross, gross.width, gross.height, MAX_VORSCHAU)
  const bild = { foto: await alsJpeg(gross, 0.85), vorschau: await alsJpeg(klein, 0.8) }
  // iOS gibt Canvas-Speicher sonst erst spät frei, das zählt beim Sammelimport.
  for (const c of [gross, klein]) c.width = c.height = 0
  return bild
}

/** „2026:05:12 08:30:00“ → „2026-05-12“ */
export function exifTag(wert: unknown): Tag | undefined {
  if (typeof wert !== 'string') return undefined
  const tag = wert.slice(0, 10).replaceAll(':', '-')
  return istTag(tag) ? tag : undefined
}

/** Aufnahmetag laut EXIF, als Text gelesen: so gilt das lokale Datum am Aufnahmeort. */
export async function aufnahmetag(datei: Blob): Promise<Tag | undefined> {
  try {
    const { default: exifr } = await import('exifr/dist/lite.esm.mjs')
    const werte = await exifr.parse(datei, { reviveValues: false })
    return exifTag(werte?.DateTimeOriginal)
  } catch {
    return undefined
  }
}
