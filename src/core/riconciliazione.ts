// Riconciliazione delle voci di un file con il riferimento del portale. Segnala, non riscrive.
import { piega } from './segnatura';
import type { Riferimento, TipoEntita, VoceRiferimento } from './riferimento';

export type ClasseRiconciliazione = 'identico' | 'uguale-a-meno-di' | 'simile' | 'nuovo';
export type MotivoRiconciliazione = 'spazi' | 'maiuscole-accenti' | 'punteggiatura' | 'ordine-nome' | 'qualificazione' | 'distanza';
type Trovata = VoceRiferimento;
export interface Riconciliazione {
  classe: ClasseRiconciliazione;
  motivo?: MotivoRiconciliazione;
  trovate: Trovata[];
  /** Vera se tra le trovate c'è un'etichetta che nel portale ha più entità. */
  ambigua: boolean;
}

const MAX_TROVATE = 3;
const LUNGHEZZA_MIN_DISTANZA = 5;
/** Persone: sotto questa lunghezza del cognome la distanza di edit confonde cognomi diversi (Poli/Cola/Mol: precisione 15-20 % nel collaudo). */
const COGNOME_MIN_DISTANZA = 7;
const PREFISSO = 7;

const spazi = (s: string) => s.trim().replace(/\s+/g, ' ');
const solo = (s: string) => spazi(piega(s).replace(/[^\p{L}\p{N}\s]/gu, ''));
const ordinati = (s: string) => s.split(' ').sort().join(' ');
const senzaQualifica = (s: string) => s.replace(/\s*\([^()]*\)\s*$/, '');
const haQualifica = (s: string) => { const x = s.trimEnd(); return senzaQualifica(x) !== x; };

/** «Cognome, Nome» → i due pezzi in forma confrontabile; null se manca la virgola (il cognome non è riconoscibile). */
function cognomeNome(forma: string): { cognome: string; nome: string } | null {
  const i = forma.indexOf(',');
  return i < 0 ? null : { cognome: solo(forma.slice(0, i)).replace(/ /g, ''), nome: solo(forma.slice(i + 1)) };
}

/** Per le persone la distanza vale solo con lo stesso nome di battesimo e un cognome lungo; altrimenti è un'altra persona. */
function stessaPersonaPerDistanza(a: string, b: string): boolean {
  const x = cognomeNome(a);
  const y = cognomeNome(b);
  return x !== null && y !== null && x.nome === y.nome && Math.min(x.cognome.length, y.cognome.length) >= COGNOME_MIN_DISTANZA;
}

interface Livelli {
  esatte: Map<string, Trovata>;
  spazi: Map<string, Trovata[]>;
  piegate: Map<string, Trovata[]>;
  punteggiatura: Map<string, Trovata[]>;
  ordine: Map<string, Trovata[]>;
  qualifica: Map<string, Trovata[]>;
  voci: { forma: string; k: string; v: Trovata }[];
  cancellazioni?: Map<string, number[]>;
}

export interface Indice {
  riferimento: Riferimento;
  per: Partial<Record<TipoEntita, Livelli>>;
}

const aggiungi = <K, V>(m: Map<K, V[]>, k: K, v: V) => {
  const a = m.get(k);
  if (a) a.push(v);
  else m.set(k, [v]);
};

function costruisci(voci: VoceRiferimento[], persona: boolean): Livelli {
  const l: Livelli = { esatte: new Map(), spazi: new Map(), piegate: new Map(), punteggiatura: new Map(), ordine: new Map(), qualifica: new Map(), voci: [] };
  for (const v of voci) {
    l.esatte.set(v.forma, v);
    aggiungi(l.spazi, spazi(v.forma), v);
    aggiungi(l.piegate, piega(spazi(v.forma)), v);
    const k = solo(v.forma);
    aggiungi(l.punteggiatura, k, v);
    if (persona) aggiungi(l.ordine, ordinati(k), v);
    aggiungi(l.qualifica, solo(senzaQualifica(v.forma)), v);
    l.voci.push({ forma: v.forma, k, v });
  }
  return l;
}

export function creaIndice(riferimento: Riferimento): Indice {
  return { riferimento, per: {} };
}

const livelli = (i: Indice, tipo: TipoEntita): Livelli => (i.per[tipo] ??= costruisci(i.riferimento.entita[tipo], tipo === 'persona'));

const ordine = (a: Trovata, b: Trovata) => b.schede - a.schede || (a.forma < b.forma ? -1 : a.forma > b.forma ? 1 : 0);
const risposta = (classe: ClasseRiconciliazione, motivo: MotivoRiconciliazione | undefined, trovate: Trovata[]): Riconciliazione => {
  const t = [...trovate].sort(ordine).slice(0, MAX_TROVATE);
  return { classe, ...(motivo ? { motivo } : {}), trovate: t, ambigua: t.some((x) => x.entita > 1) };
};

/** Tutte le forme che si ottengono togliendo fino a `n` caratteri. */
function cancellazioni(s: string, n: number): Set<string> {
  let corrente = new Set([s]);
  const tutte = new Set([s]);
  for (let d = 0; d < n; d++) {
    const prossimo = new Set<string>();
    for (const c of corrente) for (let k = 0; k < c.length; k++) prossimo.add(c.slice(0, k) + c.slice(k + 1));
    for (const p of prossimo) tutte.add(p);
    corrente = prossimo;
  }
  return tutte;
}

/** Distanza di Damerau-Levenshtein (trasposizioni di caratteri adiacenti comprese). */
function distanza(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) => [i, ...Array<number>(n).fill(0)]);
  for (let j = 0; j <= n; j++) (d[0] as number[])[j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min((d[i - 1] as number[])[j]! + 1, (d[i] as number[])[j - 1]! + 1, (d[i - 1] as number[])[j - 1]! + costo);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, (d[i - 2] as number[])[j - 2]! + 1);
      (d[i] as number[])[j] = v;
    }
  }
  return (d[m] as number[])[n] as number;
}

const ROMANO = /^[IVXLCDM]+$/;
/** Due forme che differiscono solo per numeri (arabi o romani maiuscoli) sono persone o cose diverse, non refusi. */
function soloNumeri(a: string, b: string): boolean {
  const ta = spazi(a).split(' ');
  const tb = spazi(b).split(' ');
  if (ta.length !== tb.length) return false;
  let diversi = 0;
  for (let k = 0; k < ta.length; k++) {
    const x = ta[k] as string;
    const y = tb[k] as string;
    if (x === y) continue;
    diversi++;
    const numeri = (ROMANO.test(x) && ROMANO.test(y)) || (/\d/.test(x) && /\d/.test(y));
    if (!numeri) return false;
  }
  return diversi > 0;
}

export function riconcilia(indice: Indice, tipo: TipoEntita, voce: string): Riconciliazione {
  if (voce.trim() === '') return { classe: 'nuovo', trovate: [], ambigua: false };
  const l = livelli(indice, tipo);
  const esatta = l.esatte.get(voce);
  if (esatta) return risposta('identico', undefined, [esatta]);

  const k1 = spazi(voce);
  const perSpazi = l.spazi.get(k1);
  if (perSpazi) return risposta('uguale-a-meno-di', 'spazi', perSpazi);
  const perMaiuscole = l.piegate.get(piega(k1));
  if (perMaiuscole) return risposta('uguale-a-meno-di', 'maiuscole-accenti', perMaiuscole);
  const k3 = solo(voce);
  const perPunteggiatura = l.punteggiatura.get(k3);
  if (perPunteggiatura) return risposta('uguale-a-meno-di', 'punteggiatura', perPunteggiatura);
  if (tipo === 'persona') {
    const perOrdine = l.ordine.get(ordinati(k3));
    if (perOrdine) return risposta('uguale-a-meno-di', 'ordine-nome', perOrdine);
  }

  // «Colorno» / «Colorno (Parma)»: una forma è l'altra più una parentesi in coda. Due parentesi diverse («Silvestro (santo)» / «Silvestro (di Bastiano)») sono entità diverse.
  const qualificata = haQualifica(voce);
  const perQualifica = (l.qualifica.get(solo(senzaQualifica(voce))) ?? []).filter((v) => solo(v.forma) !== k3 && (!qualificata || !haQualifica(v.forma)));
  if (perQualifica.length) return risposta('simile', 'qualificazione', perQualifica);

  if (k3.length >= LUNGHEZZA_MIN_DISTANZA) {
    const massima = k3.length <= 8 ? 1 : 2;
    const cancellate = (l.cancellazioni ??= (() => {
      const m = new Map<string, number[]>();
      l.voci.forEach((x, idx) => {
        if (x.k.length < LUNGHEZZA_MIN_DISTANZA) return;
        for (const c of cancellazioni(x.k.slice(0, PREFISSO), 2)) aggiungi(m, c, idx);
      });
      return m;
    })());
    const candidate = new Set<number>();
    for (const c of cancellazioni(k3.slice(0, PREFISSO), massima)) for (const idx of cancellate.get(c) ?? []) candidate.add(idx);
    const vicine: Trovata[] = [];
    for (const idx of candidate) {
      const x = l.voci[idx] as { forma: string; k: string; v: Trovata };
      if (Math.abs(x.k.length - k3.length) > massima) continue;
      const d = distanza(x.k, k3);
      if (d >= 1 && d <= massima && !soloNumeri(spazi(x.forma), k1) && (tipo !== 'persona' || stessaPersonaPerDistanza(voce, x.forma))) vicine.push(x.v);
    }
    if (vicine.length) return risposta('simile', 'distanza', vicine);
  }
  return risposta('nuovo', undefined, []);
}
