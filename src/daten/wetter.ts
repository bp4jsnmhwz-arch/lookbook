import { useSyncExternalStore } from 'react'
import { lies, schreibe } from './db'
import { heute } from './datum'
import type { Tag, Waerme, Wetterlage } from './typen'

export interface Wetter {
  temperatur: number
  wetterlage: Wetterlage
  hoch: number
  tief: number
  zeit: number
  tag: Tag
}

interface Standort {
  breite: number
  laenge: number
  zeit: number
}

export type WetterStand =
  | { art: 'laedt'; wetter?: Wetter }
  | { art: 'bereit'; wetter: Wetter }
  | { art: 'ohneStandort'; wetter?: undefined }
  | { art: 'standortVerweigert'; wetter?: undefined }
  | { art: 'offline'; wetter?: Wetter }

const STUNDE = 3_600_000

/** Eine Nachkommastelle sind rund 10 km: genau genug fürs Wetter, zu grob für eine Adresse. */
export const runde = (grad: number) => Math.round(grad * 10) / 10

/** WMO-Wettercodes, wie Open-Meteo sie liefert. */
export function wetterlageAus(code: number): Wetterlage {
  if (code >= 95) return 'gewitter'
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'schnee'
  if (code >= 51) return 'regen'
  if (code === 45 || code === 48) return 'nebel'
  return code <= 1 ? 'sonnig' : 'bewoelkt'
}

/** Nach dem Tageshoch, weil es morgens um halb sieben fast immer kühl ist. */
export function waermeAus(hoch: number): Waerme {
  if (hoch < 10) return 'kalt'
  return hoch < 20 ? 'mild' : 'warm'
}

let stand: WetterStand = { art: 'laedt' }
let laufend: Promise<Wetter | undefined> | undefined
const hoerer = new Set<() => void>()

function setze(neu: WetterStand) {
  stand = neu
  hoerer.forEach((h) => h())
}

/** Nur Werte von heute, die höchstens drei Stunden alt sind, landen an einem Eintrag. */
const istFrisch = (w?: Wetter): w is Wetter =>
  !!w && w.tag === heute() && Date.now() - w.zeit < 3 * STUNDE && w.zeit <= Date.now()

export const frischesWetter = (): Wetter | undefined => (istFrisch(stand.wetter) ? stand.wetter : undefined)

/** Für „Wetter kommt erst nach dem Speichern“. */
export const laufenderAbruf = () => laufend

function frageStandort(): Promise<Standort> {
  return new Promise((ok, fehler) => {
    if (!navigator.geolocation) return fehler(new Error('kein Standort'))
    navigator.geolocation.getCurrentPosition(
      (p) => ok({ breite: runde(p.coords.latitude), laenge: runde(p.coords.longitude), zeit: Date.now() }),
      fehler,
      { maximumAge: STUNDE, timeout: 10_000, enableHighAccuracy: false },
    )
  })
}

async function darfStandortLautlos(): Promise<boolean> {
  try {
    return (await navigator.permissions.query({ name: 'geolocation' })).state === 'granted'
  } catch {
    return false
  }
}

async function holeVonOpenMeteo(ort: Standort): Promise<Wetter> {
  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.search = new URLSearchParams({
    latitude: String(ort.breite),
    longitude: String(ort.laenge),
    current: 'temperature_2m,weather_code',
    daily: 'temperature_2m_max,temperature_2m_min',
    timezone: 'auto',
    forecast_days: '1',
  }).toString()
  const antwort = await fetch(url, { signal: AbortSignal.timeout(10_000) })
  if (!antwort.ok) throw new Error(`Wetterdienst antwortet mit ${antwort.status}`)
  const d = await antwort.json()
  const zahlen = [
    d?.current?.temperature_2m,
    d?.current?.weather_code,
    d?.daily?.temperature_2m_max?.[0],
    d?.daily?.temperature_2m_min?.[0],
  ]
  if (!zahlen.every((z) => typeof z === 'number')) throw new Error('Unerwartete Wetterdaten')
  const [temperatur, code, hoch, tief] = zahlen as [number, number, number, number]
  return {
    temperatur: Math.round(temperatur),
    wetterlage: wetterlageAus(code),
    hoch: Math.round(hoch),
    tief: Math.round(tief),
    zeit: Date.now(),
    tag: heute(),
  }
}

/**
 * fragen = true nur nach einem Antippen: Dann darf iOS nach dem Standort fragen.
 * Beim Start wird sonst der zuletzt gemerkte, gerundete Standort benutzt.
 */
export function ladeWetter(fragen = false): Promise<Wetter | undefined> {
  if (fragen && laufend) return laufend.then(() => ladeWetter(true))
  laufend ??= lade(fragen).finally(() => {
    laufend = undefined
  })
  return laufend
}

async function lade(fragen: boolean): Promise<Wetter | undefined> {
  const alt = await lies<Wetter>('wetter')
  const vonHeute = alt?.tag === heute() ? alt : undefined
  if (!fragen && vonHeute && Date.now() - vonHeute.zeit < STUNDE / 2) {
    setze({ art: 'bereit', wetter: vonHeute })
    return vonHeute
  }
  setze({ art: 'laedt', wetter: vonHeute })
  try {
    let ort = await lies<Standort>('standort')
    if (fragen || (await darfStandortLautlos())) {
      try {
        ort = await frageStandort()
        await schreibe('standort', ort)
      } catch (e) {
        const verweigert = (e as GeolocationPositionError).code === 1
        if (!ort) {
          setze({ art: verweigert ? 'standortVerweigert' : 'ohneStandort' })
          return undefined
        }
      }
    }
    if (!ort) {
      setze({ art: 'ohneStandort' })
      return undefined
    }
    const wetter = await holeVonOpenMeteo(ort)
    await schreibe('wetter', wetter)
    setze({ art: 'bereit', wetter })
    return wetter
  } catch {
    setze({ art: 'offline', wetter: vonHeute })
    return undefined
  }
}

export function useWetter(): WetterStand {
  return useSyncExternalStore(
    (h) => {
      hoerer.add(h)
      return () => hoerer.delete(h)
    },
    () => stand,
  )
}
