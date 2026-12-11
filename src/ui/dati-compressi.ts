// Anagrafe dei luoghi e riferimento del portale per il Web Worker: nel pacchetto stanno compressi (gzip + base64),
// il worker li decomprime la prima volta che servono. Si costruisce con `vite.config.ts` (suffisso `?gz`).
import { caricaAnagrafe, type Anagrafe } from '../core/anagrafe';
import { caricaRiferimento } from '../core/riferimento';
import type { RiferimentoDisponibile } from './riferimento-incorporato';
import { decomprimi } from './gzip';

const anagrafeGz = import.meta.glob('../../anagrafe/luoghi.json', { query: '?gz', import: 'default', eager: true }) as Record<string, string>;
const portaleGz = import.meta.glob('../../anagrafe/portale.json', { query: '?gz', import: 'default', eager: true }) as Record<string, string>;

let anagrafe: Promise<Anagrafe> | null = null;
/** Come `ANAGRAFE_INCORPORATA`, ma decompressa al primo uso. Senza `anagrafe/luoghi.json` è vuota. */
export function anagrafeIncorporata(): Promise<Anagrafe> {
  return (anagrafe ??= decomprimi(Object.values(anagrafeGz)[0] ?? '').then(caricaAnagrafe));
}

let riferimento: Promise<RiferimentoDisponibile> | null = null;
/** Come `RIFERIMENTO_INCORPORATO`, ma decompresso al primo uso. */
export function riferimentoIncorporato(): Promise<RiferimentoDisponibile> {
  return (riferimento ??= decomprimi(Object.values(portaleGz)[0] ?? '')
    .then((testo) => ({ riferimento: caricaRiferimento(testo), errore: null }))
    .catch((e: unknown) => ({ riferimento: null, errore: e instanceof Error ? e.message : String(e) })));
}
