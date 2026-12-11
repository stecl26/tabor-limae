// Decisioni di un foglio: la mappa «campo → {forma originale → forma scelta}» che il motore già applica.
import { stringify } from 'yaml';
import { trovaLuogo, type Anagrafe } from './anagrafe';
import { dividiFuoriParentesi } from './controlli/testo';
import type { Campo } from './tipi';

/** Stessa forma di `Regole.decisioni` e di `regole/decisioni.yaml`. */
export type Decisioni = Record<string, Record<string, string>>;

/** Una scelta del curatore su un luogo che l'anagrafe ha sostituito con la sua forma. */
export interface Correzione {
  campo: string;
  prima: string;
  scelta: string;
  forma: string;
}

/** Una scelta valida per una sola riga (un fascicolo): vale solo se la cella contiene ancora `prima`. */
export interface SceltaFascicolo {
  /** Riga del foglio, 1-based, intestazione = riga 1. */
  riga: number;
  campo: Campo;
  prima: string;
  scelta: string;
}

/** Le scelte che valgono per un foglio: sul valore (tutte le righe) e su singoli fascicoli. */
export interface ScelteFoglio {
  valori: Decisioni;
  fascicoli: SceltaFascicolo[];
}

/** Le scelte di un file: per tutti i fogli, per foglio, per fascicolo (per foglio). Un file = un curatore. */
export interface ScelteArchivio {
  /** Righe senza foglio: valgono per tutti i fogli del file. */
  comuni: Decisioni;
  perFoglio: Record<string, Decisioni>;
  fascicoli: Record<string, SceltaFascicolo[]>;
}

/** L'ultimo fascicolo revisionato: la revisione riprende da qui alla riapertura del file. */
export interface Segnalibro {
  foglio: string;
  /** Riga del foglio dei dati originale (1-based, intestazione = riga 1). */
  riga: number;
  segnatura: string;
}

export const SCELTE_VUOTE: ScelteFoglio = { valori: {}, fascicoli: [] };
export const SCELTE_ARCHIVIO_VUOTE: ScelteArchivio = { comuni: {}, perFoglio: {}, fascicoli: {} };

/** Unisce due mappe di decisioni: `sopra` vince, per campo e per valore. Non modifica nessuna delle due. */
export function unisciDecisioni(base: Decisioni, sopra: Decisioni): Decisioni {
  const out: Decisioni = {};
  for (const [campo, voci] of Object.entries(base)) out[campo] = { ...voci };
  for (const [campo, voci] of Object.entries(sopra)) out[campo] = { ...(out[campo] ?? {}), ...voci };
  return out;
}

/** Quello che vale per un foglio: le scelte comuni, poi quelle del foglio, poi i suoi fascicoli. */
export function scelteDelFoglio(s: ScelteArchivio, foglio: string): ScelteFoglio {
  return {
    valori: unisciDecisioni(s.comuni, Object.hasOwn(s.perFoglio, foglio) ? (s.perFoglio[foglio] as Decisioni) : {}),
    fascicoli: Object.hasOwn(s.fascicoli, foglio) ? [...(s.fascicoli[foglio] as SceltaFascicolo[])] : [],
  };
}

/** Le scelte sui fascicoli di una riga, nella forma «campo → {prima → scelta}» che il motore già applica. */
export function decisioniDiFascicoli(f: SceltaFascicolo[]): Decisioni {
  const d: Decisioni = {};
  for (const x of f) (d[x.campo] ??= {})[x.prima] = x.scelta;
  return d;
}

export const CAMPI_LUOGO: readonly Campo[] = ['luogoConservazione', 'luogoProduzione', 'luoghiCitati'];

const SEPARATORE = '|';

/**
 * Nei campi luogo la forma dell'anagrafe vince sulla scelta del curatore; le sostituzioni sono elencate.
 * Una scelta che l'anagrafe non conosce resta com'è: il curatore può avere ragione.
 */
export function conAnagrafe(d: Decisioni, anagrafe: Anagrafe): { decisioni: Decisioni; corrette: Correzione[] } {
  const corrette: Correzione[] = [];
  const decisioni: Decisioni = {};
  for (const [campo, voci] of Object.entries(d)) {
    const luogo = (CAMPI_LUOGO as readonly string[]).includes(campo);
    decisioni[campo] = {};
    for (const [prima, scelta] of Object.entries(voci)) {
      let nuova = scelta;
      if (luogo) {
        nuova = dividiFuoriParentesi(scelta)
          .map((voce) => trovaLuogo(anagrafe, voce)?.forma ?? voce)
          .join(SEPARATORE);
        if (nuova !== scelta) corrette.push({ campo, prima, scelta, forma: nuova });
      }
      (decisioni[campo] as Record<string, string>)[prima] = nuova;
    }
  }
  return { decisioni, corrette };
}

/** Come `conAnagrafe`, su tutti e tre i livelli di scelte: comuni, di foglio, di fascicolo. */
export function conAnagrafeScelte(s: ScelteArchivio, anagrafe: Anagrafe): { scelte: ScelteArchivio; corrette: Correzione[] } {
  const corrette: Correzione[] = [];
  const passa = (d: Decisioni): Decisioni => {
    const r = conAnagrafe(d, anagrafe);
    corrette.push(...r.corrette);
    return r.decisioni;
  };
  const comuni = passa(s.comuni);
  const perFoglio = Object.fromEntries(Object.entries(s.perFoglio).map(([f, d]) => [f, passa(d)]));
  const fascicoli = Object.fromEntries(
    Object.entries(s.fascicoli).map(([f, lista]) => [
      f,
      lista.map((x) => ({ ...x, scelta: (passa({ [x.campo]: { [x.prima]: x.scelta } })[x.campo] as Record<string, string>)[x.prima] as string })),
    ]),
  );
  return { scelte: { comuni, perFoglio, fascicoli }, corrette };
}

/** Il testo di `decisioni.yaml` per questa mappa (con le intestazioni che spiegano il formato). */
export function decisioniInYaml(d: Decisioni): string {
  const intestazione = '# Decisioni già prese dalle persone: campo -> {valore originale: valore scelto}.\n';
  return Object.keys(d).length === 0 ? intestazione : intestazione + stringify(d);
}
