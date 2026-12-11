// Logica della pagina di revisione, senza DOM: scelte del curatore, conteggi, confronto prima/dopo.
import type { Caso } from '../core/casi';
import type { ScelteArchivio, SceltaFascicolo } from '../core/decisioni';
import { CAMPI, type Campo } from '../core/tipi';
import { INTESTAZIONI_UFFICIALI } from '../io/xlsx';
import { Testo, t } from '../i18n/testo';

/** Che cosa ha deciso il curatore: la proposta, il valore com'è, o una forma scritta da lui. */
export type Scelta = { tipo: 'accetta' } | { tipo: 'mantieni' } | { tipo: 'testo'; testo: string };

export interface StatoRevisione {
  /** Scelte su un caso (tutte le celle uguali del foglio), per `chiaveCaso`. */
  casi: Record<string, Scelta>;
  /** Scelte su un solo fascicolo, per `chiaveCaso` e riga. */
  fascicoli: Record<string, Record<number, Scelta>>;
}

export const STATO_VUOTO: StatoRevisione = { casi: {}, fascicoli: {} };

/** Il luogo di conservazione è una decisione sull'archivio: sta fuori dall'elenco dei casi. */
export const CAMPO_ARCHIVIO = 'luogoConservazione';

export const chiaveCaso = (c: Caso): string => JSON.stringify([c.foglio, c.campo, c.prima, c.proposta]);

/** Il nome del campo come lo legge il curatore (nel file resta l'intestazione italiana). */
export function etichettaCampo(campo: Campo): Testo {
  return t(INTESTAZIONI_UFFICIALI[CAMPI.indexOf(campo)]?.trim() ?? campo);
}

/** Nuovo stato con la scelta sul caso (`null` la toglie). Non modifica quello di partenza. */
export function decidiCaso(s: StatoRevisione, c: Caso, scelta: Scelta | null): StatoRevisione {
  const casi = { ...s.casi };
  if (scelta === null) delete casi[chiaveCaso(c)];
  else casi[chiaveCaso(c)] = scelta;
  return { ...s, casi };
}

export function decidiFascicolo(s: StatoRevisione, c: Caso, riga: number, scelta: Scelta | null): StatoRevisione {
  const k = chiaveCaso(c);
  const righe = { ...(s.fascicoli[k] ?? {}) };
  if (scelta === null) delete righe[riga];
  else righe[riga] = scelta;
  const fascicoli = { ...s.fascicoli };
  if (Object.keys(righe).length === 0) delete fascicoli[k];
  else fascicoli[k] = righe;
  return { ...s, fascicoli };
}

/** La stessa scelta su tutti i casi che passano il filtro («accetta tutte le probabili», «accetta il gruppo»). */
export function decidiTutti(s: StatoRevisione, casi: Caso[], filtro: (c: Caso) => boolean, scelta: Scelta): StatoRevisione {
  let r = s;
  for (const c of casi) if (filtro(c)) r = decidiCaso(r, c, scelta);
  return r;
}

/** Il valore da scrivere in `decisioni` per una scelta; `null` se la scelta non dice nulla (testo vuoto). */
function valoreDi(c: Caso, s: Scelta): string | null {
  if (s.tipo === 'mantieni') return c.prima;
  if (s.tipo === 'accetta') return c.proposta;
  const t = s.testo.trim();
  return t === '' ? null : t;
}

/** Le scelte da scrivere nel file: quelle già lette dal file, aggiornate con quelle di questa sessione. */
export function scelteDaRevisione(casi: Caso[], s: StatoRevisione, base: ScelteArchivio): ScelteArchivio {
  const perFoglio: ScelteArchivio['perFoglio'] = Object.fromEntries(Object.entries(base.perFoglio).map(([f, d]) => [f, Object.fromEntries(Object.entries(d).map(([k, v]) => [k, { ...v }]))]));
  const fascicoli: ScelteArchivio['fascicoli'] = Object.fromEntries(Object.entries(base.fascicoli).map(([f, l]) => [f, [...l]]));
  for (const c of casi) {
    const k = chiaveCaso(c);
    const sc = s.casi[k];
    const v = sc ? valoreDi(c, sc) : null;
    if (v !== null) ((perFoglio[c.foglio] ??= {})[c.campo] ??= {})[c.prima] = v;
    for (const [riga, scf] of Object.entries(s.fascicoli[k] ?? {})) {
      const vf = valoreDi(c, scf);
      if (vf === null) continue;
      const nuova: SceltaFascicolo = { riga: Number(riga), campo: c.campo, prima: c.prima, scelta: vf };
      const lista = (fascicoli[c.foglio] ??= []).filter((x) => !(x.riga === nuova.riga && x.campo === nuova.campo && x.prima === nuova.prima));
      lista.push(nuova);
      fascicoli[c.foglio] = lista;
    }
  }
  return { comuni: base.comuni, perFoglio, fascicoli };
}

/** Quante scelte contiene già un insieme di scelte (per contare ciò che è stato fatto prima di questa sessione). */
export function scelteGiaPrese(base: ScelteArchivio): number {
  const n = (d: Record<string, Record<string, string>>) => Object.values(d).reduce((t, v) => t + Object.keys(v).length, 0);
  return n(base.comuni) + Object.values(base.perFoglio).reduce((t, d) => t + n(d), 0) + Object.values(base.fascicoli).reduce((t, l) => t + l.length, 0);
}

interface Conteggi {
  casi: number;
  decisi: number;
  restano: number;
  /** Fascicoli toccati da almeno un caso ancora da rivedere. */
  fascicoliDaRivedere: number;
  /** Casi di questa analisi più le scelte già nel file: il «di» di «ne restano N di M». */
  totale: number;
}

/** Un caso è deciso se ha una scelta propria, o se ogni fascicolo toccato ha la sua. */
export function deciso(c: Caso, s: StatoRevisione): boolean {
  const k = chiaveCaso(c);
  if (k in s.casi) return true;
  const perRiga = s.fascicoli[k];
  return perRiga !== undefined && c.fascicoli.length > 0 && c.fascicoli.every((f) => f.riga in perRiga);
}

export function conteggi(casi: Caso[], s: StatoRevisione, giaPrese: number): Conteggi {
  const aperti = casi.filter((c) => !deciso(c, s));
  const fasc = new Set<string>();
  // il luogo di conservazione è una decisione sull'archivio, non su un fascicolo: non rende «da rivedere» tutti i fascicoli
  for (const c of aperti) if (c.campo !== 'luogoConservazione') for (const f of c.fascicoli) fasc.add(`${c.foglio}\u0000${f.riga}`);
  return {
    casi: casi.length,
    decisi: casi.length - aperti.length,
    restano: aperti.length,
    fascicoliDaRivedere: fasc.size,
    totale: casi.length + giaPrese,
  };
}

export type Confronto =
  | { tipo: 'semplice'; prima: string; dopo: string }
  | { tipo: 'senza-proposta'; prima: string }
  | { tipo: 'elenco'; tolte: string[]; aggiunte: string[]; voci: number; riordinato: boolean };

/** Come mostrare la differenza: valori semplici per intero; elenchi con «|» solo nelle voci cambiate. */
export function confronto(prima: string, dopo: string | null): Confronto {
  if (dopo === null) return { tipo: 'senza-proposta', prima };
  if (!prima.includes('|') && !dopo.includes('|')) return { tipo: 'semplice', prima, dopo };
  const a = prima.split('|');
  const b = dopo.split('|');
  const sa = new Set(a);
  const sb = new Set(b);
  const tolte = a.filter((x) => !sb.has(x));
  const aggiunte = b.filter((x) => !sa.has(x));
  return { tipo: 'elenco', tolte, aggiunte, voci: Math.max(a.length, b.length), riordinato: tolte.length === 0 && aggiunte.length === 0 };
}
