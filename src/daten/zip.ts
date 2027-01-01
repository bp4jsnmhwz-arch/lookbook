import { inflateSync } from 'fflate'

/**
 * Kleines ZIP-Format ohne Kompression (JPEGs sind schon komprimiert).
 * Größe und Prüfsumme stehen vorne im Eintrag, damit „Dateien“ unter iOS und der
 * Finder das Archiv öffnen können. Gelesen wird stückweise, nie alles auf einmal.
 */

const tabelle = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n >>> 0
})

export function crc32(b: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < b.length; i++) c = tabelle[(c ^ b[i]!) & 0xff]! ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

const MAX = 0xffffffff
const UTF8 = 0x0800

export class ZipSchreiber {
  private teile: BlobPart[] = []
  private verzeichnis: Uint8Array<ArrayBuffer>[] = []
  private position = 0
  private zeit: number
  private datum: number

  constructor(d = new Date()) {
    this.zeit = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)
    this.datum = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()
  }

  fuegeHinzu(name: string, daten: Uint8Array<ArrayBuffer>) {
    const n = new TextEncoder().encode(name)
    const crc = crc32(daten)
    const kopf = new Uint8Array(30 + n.length)
    const v = new DataView(kopf.buffer)
    v.setUint32(0, 0x04034b50, true)
    this.gemeinsam(v, 4, crc, daten.length, n.length)
    kopf.set(n, 30)

    const eintrag = new Uint8Array(46 + n.length)
    const e = new DataView(eintrag.buffer)
    e.setUint32(0, 0x02014b50, true)
    e.setUint16(4, 20, true)
    this.gemeinsam(e, 6, crc, daten.length, n.length)
    e.setUint32(42, this.position, true)
    eintrag.set(n, 46)
    this.verzeichnis.push(eintrag)

    // Als Blob kann der Browser die Bilddaten aus dem Arbeitsspeicher auslagern.
    this.teile.push(kopf, new Blob([daten]))
    this.position += kopf.length + daten.length
    if (this.position > MAX || this.verzeichnis.length > 65_000) {
      throw new Error('Das Backup ist zu groß für eine ZIP-Datei.')
    }
  }

  private gemeinsam(v: DataView, ab: number, crc: number, groesse: number, nameLaenge: number) {
    v.setUint16(ab, 20, true)
    v.setUint16(ab + 2, UTF8, true)
    v.setUint16(ab + 4, 0, true)
    v.setUint16(ab + 6, this.zeit, true)
    v.setUint16(ab + 8, this.datum, true)
    v.setUint32(ab + 10, crc, true)
    v.setUint32(ab + 14, groesse, true)
    v.setUint32(ab + 18, groesse, true)
    v.setUint16(ab + 22, nameLaenge, true)
  }

  fertig(): BlobPart[] {
    const groesse = this.verzeichnis.reduce((s, e) => s + e.length, 0)
    const ende = new Uint8Array(22)
    const v = new DataView(ende.buffer)
    v.setUint32(0, 0x06054b50, true)
    v.setUint16(8, this.verzeichnis.length, true)
    v.setUint16(10, this.verzeichnis.length, true)
    v.setUint32(12, groesse, true)
    v.setUint32(16, this.position, true)
    return [...this.teile, ...this.verzeichnis, ende]
  }
}

interface ZipEintrag {
  methode: number
  crc: number
  gepackt: number
  groesse: number
  position: number
}

const KAPUTT = 'Die Datei ist kein lesbares ZIP-Archiv oder unvollständig.'

const ausschnitt = async (datei: Blob, von: number, bis: number) =>
  new Uint8Array(await datei.slice(von, bis).arrayBuffer())

export class ZipLeser {
  private constructor(
    private datei: Blob,
    private eintraege: Map<string, ZipEintrag>,
  ) {}

  static async oeffne(datei: Blob): Promise<ZipLeser> {
    const start = Math.max(0, datei.size - 65_557)
    const schluss = await ausschnitt(datei, start, datei.size)
    const s = new DataView(schluss.buffer)
    let p = schluss.length - 22
    while (p >= 0 && s.getUint32(p, true) !== 0x06054b50) p--
    if (p < 0) throw new Error(KAPUTT)
    const anzahl = s.getUint16(p + 10, true)
    const groesse = s.getUint32(p + 12, true)
    const ab = s.getUint32(p + 16, true)
    if (ab + groesse > datei.size) throw new Error(KAPUTT)

    const verzeichnis = await ausschnitt(datei, ab, ab + groesse)
    const v = new DataView(verzeichnis.buffer)
    const eintraege = new Map<string, ZipEintrag>()
    try {
      for (let i = 0, q = 0; i < anzahl; i++) {
        if (v.getUint32(q, true) !== 0x02014b50) throw new Error(KAPUTT)
        const nameLaenge = v.getUint16(q + 28, true)
        const name = new TextDecoder().decode(verzeichnis.subarray(q + 46, q + 46 + nameLaenge))
        eintraege.set(name, {
          methode: v.getUint16(q + 10, true),
          crc: v.getUint32(q + 16, true),
          gepackt: v.getUint32(q + 20, true),
          groesse: v.getUint32(q + 24, true),
          position: v.getUint32(q + 42, true),
        })
        q += 46 + nameLaenge + v.getUint16(q + 30, true) + v.getUint16(q + 32, true)
      }
    } catch {
      throw new Error(KAPUTT)
    }
    return new ZipLeser(datei, eintraege)
  }

  namen = () => [...this.eintraege.keys()]

  async lies(name: string): Promise<Uint8Array<ArrayBuffer>> {
    const e = this.eintraege.get(name)
    if (!e) throw new Error(`Im Backup fehlt die Datei „${name}“.`)
    const beschaedigt = new Error(`Im Backup ist die Datei „${name}“ beschädigt.`)
    const kopf = await ausschnitt(this.datei, e.position, e.position + 30)
    if (kopf.length < 30) throw beschaedigt
    const v = new DataView(kopf.buffer)
    if (v.getUint32(0, true) !== 0x04034b50) throw beschaedigt
    const ab = e.position + 30 + v.getUint16(26, true) + v.getUint16(28, true)
    let daten = await ausschnitt(this.datei, ab, ab + e.gepackt)
    if (e.methode === 8) {
      // Kommt vor, wenn das Archiv zwischendurch entpackt und neu gepackt wurde.
      try {
        daten = new Uint8Array(inflateSync(daten))
      } catch {
        throw beschaedigt
      }
    } else if (e.methode !== 0) throw beschaedigt
    if (daten.length !== e.groesse || crc32(daten) !== e.crc) throw beschaedigt
    return daten
  }
}
