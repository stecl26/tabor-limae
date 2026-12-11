// Quali proposte «probabili» il motore applica da sé in modalità «correggi».
import type { Esito } from './tipi';

/**
 * Proposte che non si applicano da sole: riscriverebbero un solo estremo e perderebbero l'altro
 * (vanno distribuite tra «estremoRemoto» e «estremoRecente»).
 * Il luogo di conservazione non è qui: è sempre il nome della città, quindi «Archivio di X» diventa «X».
 */
const REGOLE_NON_APPLICABILI: ReadonlySet<string> = new Set([
  'data.intervallo',
  'data.doppia',
]);

export function applicabile(e: Pick<Esito, 'certezza' | 'dopo' | 'regola'>): boolean {
  return e.certezza === 'probabile' && e.dopo !== null && !REGOLE_NON_APPLICABILI.has(e.regola);
}
