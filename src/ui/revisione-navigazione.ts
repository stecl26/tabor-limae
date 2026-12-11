// La navigazione della revisione a pagine, senza DOM: i passi, la pagina in cui si è, i numeri del menu,
// lo stato «in parte» di un caso e i tipi in cui decidere per più fascicoli insieme chiede conferma.
import type { Caso } from '../core/casi';
import type { Testo } from '../i18n/testo';
import { CAMPO_ARCHIVIO, chiaveCaso, deciso, type StatoRevisione } from './revisione-stato';

export type Passo = 'panoramica' | 'luogo' | 'tipi' | 'buste' | 'previsione' | 'scarico';

/** Dove si è: un passo e, nelle sotto-pagine, la chiave del tipo (`chiaveTipo`) o della busta (`chiaveBusta`); `null` = l'elenco. */
export interface Pagina {
  passo: Passo;
  sotto: string | null;
}

/** La chiave di una busta nella cronologia: `null` («senza busta») e `''` («senza nome») restano distinte. */
export const chiaveBusta = (b: string | null): string => JSON.stringify(b);
export const bustaDaChiave = (k: string): string | null => JSON.parse(k) as string | null;

/** Senza casi da rivedere (`conCasi: false`) restano Panoramica, Previsione e Scarico: le pagine vuote non si mostrano. */
export function passiDisponibili(o: { conLuogo: boolean; conCasi?: boolean }): Passo[] {
  return [
    'panoramica',
    ...(o.conLuogo ? (['luogo'] as const) : []),
    ...(o.conCasi === false ? [] : (['tipi', 'buste'] as const)),
    'previsione', 'scarico',
  ];
}

export function passoSeguente(passi: Passo[], p: Passo): Passo | null {
  const i = passi.indexOf(p);
  return i >= 0 && i + 1 < passi.length ? passi[i + 1]! : null;
}

type StatoCaso = { tipo: 'deciso' } | { tipo: 'aperto' } | { tipo: 'in-parte'; fatti: number; di: number };

/** Un caso è deciso se lo sono tutti i suoi fascicoli; «in parte» se solo alcuni hanno la loro scelta. */
export function statoCaso(c: Caso, s: StatoRevisione): StatoCaso {
  if (deciso(c, s)) return { tipo: 'deciso' };
  const perRiga = s.fascicoli[chiaveCaso(c)] ?? {};
  const fatti = c.fascicoli.filter((f) => f.riga in perRiga).length;
  return fatti > 0 ? { tipo: 'in-parte', fatti, di: c.fascicoli.length } : { tipo: 'aperto' };
}

/**
 * I numeri del menu per un foglio. «Per tipo» e «Per busta» contano gli stessi casi distinti ancora da decidere
 * (esclusi i luoghi di conservazione, che hanno il loro passo); `fatti` e `totale` comprendono anche quelli.
 */
export function contaPassi(casi: Caso[], foglio: string, s: StatoRevisione): { tipi: number; buste: number; luogo: number; fatti: number; totale: number } {
  const delFoglio = casi.filter((c) => c.foglio === foglio);
  const aperti = (cc: Caso[]) => cc.filter((c) => !deciso(c, s)).length;
  const normali = delFoglio.filter((c) => c.campo !== CAMPO_ARCHIVIO);
  const luoghi = delFoglio.filter((c) => c.campo === CAMPO_ARCHIVIO);
  const n = aperti(normali);
  return { tipi: n, buste: n, luogo: aperti(luoghi), fatti: delFoglio.length - aperti(delFoglio), totale: delFoglio.length };
}

/** Le regole in cui decidere significa dire che due occorrenze sono la stessa persona o lo stesso luogo: due omonimi lontani nel tempo possono non esserlo. */
export const TIPI_IDENTITA: ReadonlySet<string> = new Set(['persona.varianti', 'vocabolario.produttore-multiplo', 'luogo.estero', 'luogo.estero-ambiguo']);

export const serveConferma = (c: Caso): boolean => TIPI_IDENTITA.has(c.regola);

/** Fascicoli e buste distinti toccati da un'azione sui casi dati; con `buste` vuoto, tutti. */
export function effettoDelGruppo(casi: Caso[], buste: ReadonlySet<string | null>): { fascicoli: number; buste: (string | null)[] } {
  const righe = new Set<string>();
  const elenco: (string | null)[] = [];
  for (const c of casi) {
    for (const f of c.fascicoli) {
      if (buste.size > 0 && !buste.has(f.busta)) continue;
      righe.add(`${c.foglio}\u0000${f.riga}`);
      if (!elenco.includes(f.busta)) elenco.push(f.busta);
    }
  }
  return { fascicoli: righe.size, buste: elenco };
}

/** Un tipo o una busta, come voce di lavoro: quanti casi ha e quanti restano da decidere. */
export interface UnitaLavoro {
  chiave: string;
  nome: Testo | string;
  casi: number;
  daDecidere: number;
}

/**
 * La prossima unità con casi ancora da decidere dopo `corrente` (si riparte dall'inizio in fondo all'elenco);
 * `corrente` stessa non conta. Con `corrente` nulla, la prima con lavoro da fare.
 */
export function prossimaUnita(unita: UnitaLavoro[], corrente: string | null): UnitaLavoro | null {
  const i = corrente === null ? -1 : unita.findIndex((u) => u.chiave === corrente);
  const n = unita.length;
  for (let k = 1; k <= n; k++) {
    const u = unita[(i + k + n) % n]!;
    if (u.chiave !== corrente && u.daDecidere > 0) return u;
  }
  return null;
}

/** Il passo dopo, per chi sta lavorando: «Per tipo» e «Per busta» mostrano gli stessi casi, quindi dopo l'uno non si propone l'altro. */
export function passoDopoIlLavoro(passi: Passo[], p: Passo): Passo | null {
  if (p === 'tipi' || p === 'buste') return passi.includes('previsione') ? 'previsione' : passoSeguente(passi, p);
  return passoSeguente(passi, p);
}
