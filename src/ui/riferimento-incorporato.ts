// Il riferimento del portale entra nel pacchetto con `?raw`, come l'anagrafe dei luoghi: nessuna lettura di rete a runtime.
// Se `anagrafe/portale.json` non c'è (si genera con `npm run riferimento`) la previsione non parte, ma il resto funziona.
import { caricaRiferimento, type Riferimento } from '../core/riferimento';

export interface RiferimentoDisponibile {
  riferimento: Riferimento | null;
  /** Il motivo se il file c'è ma non si legge (messaggio in italiano). */
  errore: string | null;
}

const grezze = import.meta.glob('../../anagrafe/portale.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

function carica(): RiferimentoDisponibile {
  try {
    return { riferimento: caricaRiferimento(Object.values(grezze)[0] ?? ''), errore: null };
  } catch (e) {
    return { riferimento: null, errore: e instanceof Error ? e.message : String(e) };
  }
}

export const RIFERIMENTO_INCORPORATO: RiferimentoDisponibile = carica();
