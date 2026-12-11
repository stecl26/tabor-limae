// L'anagrafe dei luoghi entra nel pacchetto con `?raw`, come le regole: nessuna lettura di rete a runtime.
// Se `anagrafe/luoghi.json` non c'è (si genera con `npm run anagrafe`) l'anagrafe è vuota e ogni luogo risulta «da aggiungere».
import { caricaAnagrafe, type Anagrafe } from '../core/anagrafe';

const grezze = import.meta.glob('../../anagrafe/luoghi.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export const ANAGRAFE_INCORPORATA: Anagrafe = caricaAnagrafe(Object.values(grezze)[0] ?? '');
