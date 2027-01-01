declare const __APP_VERSION__: string
declare module '*.css'
declare module 'exifr/dist/lite.esm.mjs' {
  const exifr: {
    parse(datei: Blob, optionen: object): Promise<Record<string, unknown> | undefined>
  }
  export default exifr
}
