// Decompressione dei dati incorporati nel pacchetto (gzip in base64). Separato da `dati-compressi.ts` perché lì
// stanno gli import `?gz`, che esistono solo nella costruzione della pagina, non nei test.
import { ErroreUtente } from './tipi-ui';

export const MSG_NON_DECOMPRIMO =
  'Questo browser non riesce ad aprire i dati incorporati nella pagina. Usa Safari 16.4 o successivo, oppure una versione recente di Chrome o Firefox.';

/** Testo da gzip in base64 (come lo scrive il plugin `?gz` di `vite.config.ts`). */
export async function decomprimi(base64: string): Promise<string> {
  if (base64 === '') return '';
  try {
    const byte = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)) as Uint8Array<ArrayBuffer>;
    // Niente Blob né Response: da file:// WebKit non li carica. Si legge il flusso a pezzi.
    const sorgente = new ReadableStream({ start(c) { c.enqueue(byte); c.close(); } });
    const lettore = sorgente.pipeThrough(new DecompressionStream('gzip')).getReader();
    const decodifica = new TextDecoder();
    let testo = '';
    for (;;) {
      const { done, value } = await lettore.read();
      if (done) break;
      testo += decodifica.decode(value, { stream: true });
    }
    return testo + decodifica.decode();
  } catch {
    throw new ErroreUtente(MSG_NON_DECOMPRIMO);
  }
}
