// Riferimento del portale in forma compatta: le etichette delle entità e le chiavi delle schede già pubblicate.
// Si costruisce da una fotografia (strumenti/portale/riferimento.ts) e si legge nel nucleo senza rete né Node.

export const TIPI_ENTITA = ['persona', 'luogo', 'organizzazione', 'soggettario', 'evento'] as const;
export type TipoEntita = (typeof TIPI_ENTITA)[number];

/** `entita` > 1: più entità distinte con la stessa etichetta nel portale. */
export interface VoceRiferimento {
  forma: string;
  schede: number;
  entita: number;
}

export interface ArchivioRiferimento {
  nome: string;
  schede: number;
  chiavi: string[];
}

export interface Riferimento {
  versione: 1;
  data: string;
  entita: Record<TipoEntita, VoceRiferimento[]>;
  archivi: ArchivioRiferimento[];
}

const oggetto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Legge il riferimento; testo vuoto → `null` (nessun riferimento disponibile); forma errata → errore in italiano. */
export function caricaRiferimento(testo: string): Riferimento | null {
  if (testo.trim() === '') return null;
  let dati: unknown;
  try {
    dati = JSON.parse(testo);
  } catch {
    throw new Error('Riferimento del portale: il file non è un JSON valido.');
  }
  if (!oggetto(dati) || dati['versione'] !== 1) throw new Error('Riferimento del portale: manca «versione» 1.');
  if (typeof dati['data'] !== 'string') throw new Error('Riferimento del portale: manca la «data».');
  const entita = dati['entita'];
  if (!oggetto(entita)) throw new Error('Riferimento del portale: manca «entita».');
  for (const t of TIPI_ENTITA) {
    const voci = entita[t];
    if (!Array.isArray(voci)) throw new Error(`Riferimento del portale: manca l'elenco «${t}» in «entita».`);
    for (const v of voci) {
      if (!oggetto(v) || typeof v['forma'] !== 'string' || typeof v['schede'] !== 'number' || typeof v['entita'] !== 'number') {
        throw new Error(`Riferimento del portale: voce non valida in «${t}».`);
      }
    }
  }
  if (!Array.isArray(dati['archivi'])) throw new Error('Riferimento del portale: manca l\'elenco «archivi».');
  for (const a of dati['archivi']) {
    if (!oggetto(a) || typeof a['nome'] !== 'string' || typeof a['schede'] !== 'number' || !Array.isArray(a['chiavi'])) {
      throw new Error('Riferimento del portale: archivio non valido.');
    }
  }
  return dati as unknown as Riferimento;
}
