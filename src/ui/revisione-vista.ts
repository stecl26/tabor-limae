// La vista della revisione, senza DOM: quali casi mostrare (filtro per tipo, busta e stato), in che ordine,
// dove ci si trova, qual è il prossimo da decidere e come si applica una scelta a più casi insieme.
import type { Caso } from '../core/casi';
import { Testo, t } from '../i18n/testo';
import { CAMPO_ARCHIVIO, chiaveCaso, decidiCaso, decidiFascicolo, type Scelta, type StatoRevisione } from './revisione-stato';

export type Raggruppa = 'busta' | 'tipo';

export interface Filtro {
  /** Tipi (`chiaveTipo`) da mostrare; vuoto = tutti. */
  tipi: ReadonlySet<string>;
  /** Buste da mostrare (`null`: fascicoli senza busta); vuoto = tutte. */
  buste: ReadonlySet<string | null>;
  stato: 'da-decidere' | 'tutti';
}

/** Il nome di una busta come lo legge il curatore: «null» è «senza busta», una stringa vuota è «senza nome». */
export const nomeBusta = (b: string | null): Testo | string => (b === null ? t('(senza busta)') : b === '' ? t('(busta senza nome)') : b);

export const FILTRO_INIZIALE: Filtro = { tipi: new Set(), buste: new Set(), stato: 'da-decidere' };

/** Il «tipo» di un caso: il campo e la regola che l'ha prodotto. */
export const chiaveTipo = (c: Caso): string => `${c.campo}|${c.regola}`;

/** I fascicoli del caso dentro le buste date (tutti se `buste` è vuoto). */
function inBuste(c: Caso, buste: ReadonlySet<string | null>) {
  return buste.size === 0 ? c.fascicoli : c.fascicoli.filter((x) => buste.has(x.busta));
}

/**
 * Un caso è deciso nella vista se ha una scelta propria, o se ogni suo fascicolo nelle buste date ha la sua.
 * Senza buste vale come `deciso`: tutti i fascicoli.
 */
export function decisoIn(c: Caso, s: StatoRevisione, buste: ReadonlySet<string | null>): boolean {
  const k = chiaveCaso(c);
  if (k in s.casi) return true;
  const perRiga = s.fascicoli[k];
  const dentro = inBuste(c, buste);
  return perRiga !== undefined && dentro.length > 0 && dentro.every((x) => x.riga in perRiga);
}

function passa(c: Caso, foglio: string, filtro: Filtro, s: StatoRevisione): boolean {
  if (c.foglio !== foglio || c.campo === CAMPO_ARCHIVIO) return false;
  if (filtro.tipi.size > 0 && !filtro.tipi.has(chiaveTipo(c))) return false;
  if (filtro.buste.size > 0 && !c.fascicoli.some((x) => filtro.buste.has(x.busta))) return false;
  return filtro.stato === 'tutti' || !decisoIn(c, s, filtro.buste);
}

/**
 * L'ordine dei tipi del foglio, uno solo per l'elenco e per le voci della mappa: la prima apparizione nei casi del foglio
 * (il luogo di conservazione sta a parte). Non dipende dalle decisioni né dai filtri, così una voce aperta non cambia posto
 * mentre ci si lavora. Un tipo senza casi nel foglio (per esempio con sole correzioni sicure) va dopo tutti gli altri.
 */
export function ordineTipi(casi: Caso[], foglio: string): (chiave: string) => number {
  const ordine = new Map<string, number>();
  for (const c of casi) if (c.foglio === foglio && c.campo !== CAMPO_ARCHIVIO && !ordine.has(chiaveTipo(c))) ordine.set(chiaveTipo(c), ordine.size);
  return (chiave) => ordine.get(chiave) ?? ordine.size;
}

/** I casi da mostrare, nell'ordine scelto. Per busta: l'ordine delle buste nel foglio, poi la riga; per tipo: i tipi in `ordineTipi`, e in ogni tipo i non decisi prima (i `recenti`, decisi da poco, restano dove sono). */
export function elenco(casi: Caso[], foglio: string, filtro: Filtro, s: StatoRevisione, ordineBuste: (string | null)[], raggruppa: Raggruppa, recenti: ReadonlySet<string> = new Set()): Caso[] {
  const scelti = casi.filter((c) => passa(c, foglio, filtro, s));
  const primaRiga = (c: Caso) => Math.min(...inBuste(c, filtro.buste).map((x) => x.riga), Infinity);
  if (raggruppa === 'busta') {
    const indice = new Map(ordineBuste.map((b, i) => [b, i]));
    const primaBusta = (c: Caso) => Math.min(...inBuste(c, filtro.buste).map((x) => indice.get(x.busta) ?? Infinity), Infinity);
    return scelti.map((c) => ({ c, b: primaBusta(c), r: primaRiga(c) })).sort((x, y) => x.b - y.b || x.r - y.r).map((x) => x.c);
  }
  const posTipo = ordineTipi(casi, foglio);
  return scelti
    .map((c) => ({ c, t: posTipo(chiaveTipo(c)), d: !recenti.has(chiaveCaso(c)) && decisoIn(c, s, filtro.buste) ? 1 : 0, r: primaRiga(c) }))
    .sort((x, y) => x.t - y.t || x.d - y.d || x.r - y.r)
    .map((x) => x.c);
}

/** Il primo caso non deciso dopo `corrente`; in fondo riparte una volta dall'inizio (`riparte`). Nulla se tutto è deciso. */
export function prossimoDaDecidere(lista: Caso[], corrente: string | null, s: StatoRevisione, buste: ReadonlySet<string | null>): { chiave: string | null; riparte: boolean } {
  const i = corrente === null ? -1 : lista.findIndex((c) => chiaveCaso(c) === corrente);
  for (let j = i + 1; j < lista.length; j++) if (!decisoIn(lista[j]!, s, buste)) return { chiave: chiaveCaso(lista[j]!), riparte: false };
  for (let j = 0; j <= Math.min(i, lista.length - 1); j++) if (!decisoIn(lista[j]!, s, buste)) return { chiave: chiaveCaso(lista[j]!), riparte: i >= 0 && j !== i }; // se è il corrente stesso, non c'è nessun «riparto»
  return { chiave: null, riparte: false };
}

/** «Caso n di m»: `n` è null se il corrente non è nell'elenco; `m` conta tutti i casi dell'elenco, decisi o no. */
export function posizione(lista: Caso[], corrente: string | null): { n: number | null; m: number } {
  const i = corrente === null ? -1 : lista.findIndex((c) => chiaveCaso(c) === corrente);
  return { n: i >= 0 ? i + 1 : null, m: lista.length };
}

/**
 * La stessa scelta sui casi selezionati. Senza buste vale per caso; con buste, solo per i fascicoli di quelle buste.
 * «Accetta» salta i casi senza proposta (`saltati`); con buste, i casi senza fascicoli in quelle buste restano fuori (`fuori`).
 * `cambiati` conta i casi la cui scelta è davvero cambiata. `null` toglie le scelte: senza buste anche quelle per fascicolo;
 * con buste, una scelta data al caso intero viene spezzata, e gli altri fascicoli la conservano.
 */
export function decidiSelezione(s: StatoRevisione, casi: Caso[], scelta: Scelta | null, buste: ReadonlySet<string | null>): { stato: StatoRevisione; saltati: number; fuori: number; cambiati: number } {
  let stato = s;
  let saltati = 0;
  let fuori = 0;
  let cambiati = 0;
  const firma = (st: StatoRevisione, k: string) => JSON.stringify([st.casi[k], st.fascicoli[k]]);
  for (const c of casi) {
    if (scelta?.tipo === 'accetta' && c.proposta === null) {
      saltati++;
      continue;
    }
    const dentro = inBuste(c, buste);
    if (buste.size > 0 && dentro.length === 0) {
      fuori++;
      continue;
    }
    const k = chiaveCaso(c);
    const prima = firma(stato, k);
    if (buste.size === 0) {
      stato = decidiCaso(stato, c, scelta);
      if (scelta === null) for (const x of c.fascicoli) stato = decidiFascicolo(stato, c, x.riga, null);
    } else {
      const delCaso = stato.casi[k];
      if (scelta === null && delCaso) {
        // la scelta del caso intero vale ancora per i fascicoli fuori dalle buste (salvo quelli che ne hanno una propria)
        stato = decidiCaso(stato, c, null);
        const fuoriBuste = c.fascicoli.filter((x) => !dentro.includes(x) && !(x.riga in (stato.fascicoli[k] ?? {})));
        for (const x of fuoriBuste) stato = decidiFascicolo(stato, c, x.riga, delCaso);
      }
      for (const x of dentro) stato = decidiFascicolo(stato, c, x.riga, scelta);
    }
    if (firma(stato, k) !== prima) cambiati++;
  }
  return { stato, saltati, fuori, cambiati };
}
