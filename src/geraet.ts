export const istIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent)

export const istInstalliert = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

/** Bittet den Browser, die Daten nicht bei Speicherdruck zu löschen. */
export async function sichereSpeicher(): Promise<boolean> {
  try {
    return (await navigator.storage.persisted()) || (await navigator.storage.persist())
  } catch {
    return false
  }
}

export const megabyte = (bytes: number) =>
  `${(bytes / 1_000_000).toLocaleString('de-DE', { maximumFractionDigits: bytes < 10_000_000 ? 1 : 0 })} MB`
