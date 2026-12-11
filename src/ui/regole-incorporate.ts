// Le regole YAML entrano nel pacchetto con `?raw`: nessuna lettura di rete a runtime.
import type { SorgentiRegole } from './tipi-ui';

const grezze = import.meta.glob('../../regole/**/*.yaml', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

const REGOLE_INCORPORATE: SorgentiRegole = Object.fromEntries(
  Object.entries(grezze).map(([p, testo]) => [p.replace(/^.*\/regole\//, ''), testo]),
);

export const DECISIONI_PREDEFINITE: string = REGOLE_INCORPORATE['decisioni.yaml'] ?? '';

/** Regole con le decisioni sostituite (se date). */
export function conDecisioni(testo: string | null): SorgentiRegole {
  return testo === null ? { ...REGOLE_INCORPORATE } : { ...REGOLE_INCORPORATE, 'decisioni.yaml': testo };
}
