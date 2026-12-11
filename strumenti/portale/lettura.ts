// Lettura in sola lettura del portale Arianna (GraphQL). Solo query, mai mutation.
import type { EntitaCollegata, NodoAlbero, NodoPortale } from './tipi';

const URL_PORTALE = 'https://inquisition.arianna4.cloud/apollo/';
export const MAX_NODI_PER_RICHIESTA = 20;

export interface OpzioniLettura {
  fetch?: typeof fetch;
  pausaMs?: number;
  tentativi?: number;
}

const CAMPI_GRAPHQL = `fields { ... on KeyValueField { key value } ... on KeyValueFieldGroup { label fields { ... on KeyValueField { key value } ... on KeyValueFieldGroup { label fields { ... on KeyValueField { key value } } } } } }`;
const FRAMMENTO = `id label document_classification ${CAMPI_GRAPHQL} relatedEntities { count entity { id label typeOfEntity relation qualification } } breadcrumbs { label link }`;

export function queryNodi(ids: string[]): string {
  const voci = ids.map((id, i) => `n${i}: getNode(id: ${JSON.stringify(id)}) { ... on Item { ${FRAMMENTO} } ... on Node { ${FRAMMENTO} } }`);
  return `{ ${voci.join(' ')} }`;
}

type Json = Record<string, unknown>;
const èOggetto = (x: unknown): x is Json => typeof x === 'object' && x !== null && !Array.isArray(x);
const testo = (x: unknown): string => (typeof x === 'string' ? x : '');

function appiattisci(campi: unknown): { campi: Record<string, string>; gruppi: Record<string, Record<string, string>[]> } {
  const semplici: Record<string, string> = {};
  const gruppi: Record<string, Record<string, string>[]> = {};
  const raccogli = (voci: unknown, dest: Record<string, string>) => {
    for (const v of Array.isArray(voci) ? voci : []) if (èOggetto(v) && typeof v.key === 'string' && typeof v.value === 'string') dest[v.key] = v.value;
  };
  for (const c of Array.isArray(campi) ? campi : []) {
    if (!èOggetto(c)) continue;
    if (typeof c.key === 'string') {
      if (typeof c.value === 'string') semplici[c.key] = c.value;
    } else if (typeof c.label === 'string') {
      const istanze: Record<string, string>[] = [];
      const figli = Array.isArray(c.fields) ? c.fields : [];
      const diretti: Record<string, string> = {};
      raccogli(figli, diretti);
      if (Object.keys(diretti).length > 0) istanze.push(diretti);
      for (const f of figli) {
        if (èOggetto(f) && Array.isArray(f.fields)) {
          const r: Record<string, string> = {};
          raccogli(f.fields, r);
          if (Object.keys(r).length > 0) istanze.push(r);
        }
      }
      if (istanze.length > 0) gruppi[c.label] = [...(gruppi[c.label] ?? []), ...istanze];
    }
  }
  return { campi: semplici, gruppi };
}

/** Risposta `getNode` → nodo; `null` se il portale non ha il nodo. */
export function normalizzaNodo(grezzo: unknown): NodoPortale | null {
  if (!èOggetto(grezzo) || typeof grezzo.id !== 'string') return null;
  const { campi, gruppi } = appiattisci(grezzo.fields);
  const entita: EntitaCollegata[] = [];
  for (const r of Array.isArray(grezzo.relatedEntities) ? grezzo.relatedEntities : []) {
    const e = èOggetto(r) ? r.entity : null;
    if (!èOggetto(e) || typeof e.id !== 'string') continue;
    entita.push({
      id: e.id,
      label: testo(e.label),
      tipo: testo(e.typeOfEntity),
      relazione: testo(e.relation),
      qualificazione: typeof e.qualification === 'string' ? e.qualification : null,
    });
  }
  const percorso = (Array.isArray(grezzo.breadcrumbs) ? grezzo.breadcrumbs : []).map((b) => (èOggetto(b) ? testo(b.label) : ''));
  return { id: grezzo.id, label: testo(grezzo.label), classificazione: testo(grezzo.document_classification), percorso, campi, gruppi, entita };
}

const dormi = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function richiedi(query: string, opz: OpzioniLettura): Promise<Json> {
  const f = opz.fetch ?? fetch;
  const tentativi = opz.tentativi ?? 4;
  const pausa = opz.pausaMs ?? 1500;
  let ultimo = 'errore sconosciuto';
  for (let t = 1; t <= tentativi; t++) {
    try {
      const r = await f(URL_PORTALE, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'user-agent': 'lettura-accademica' },
        body: JSON.stringify({ query }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = (await r.json()) as Json;
      if (Array.isArray(j.errors) && j.errors.length > 0) throw new Error(`GraphQL: ${testo((j.errors[0] as Json).message)}`);
      if (!èOggetto(j.data)) throw new Error('risposta senza dati');
      await dormi(pausa);
      return j.data;
    } catch (e) {
      ultimo = e instanceof Error ? e.message : String(e);
      if (t < tentativi) await dormi(pausa * t);
    }
  }
  throw new Error(`Portale non raggiungibile dopo ${tentativi} tentativi: ${ultimo}`);
}

export async function chiediNodi(ids: string[], opz: OpzioniLettura = {}): Promise<(NodoPortale | null)[]> {
  if (ids.length > MAX_NODI_PER_RICHIESTA) throw new Error(`Al massimo ${MAX_NODI_PER_RICHIESTA} nodi per richiesta.`);
  if (ids.length === 0) return [];
  const dati = await richiedi(queryNodi(ids), opz);
  return ids.map((_, i) => normalizzaNodo(dati[`n${i}`]));
}

const LIVELLI_ALBERO = 14;
function ramo(profondita: number): string {
  const base = 'label id document_classification';
  return profondita === 0 ? base : `${base} branches { ${ramo(profondita - 1)} }`;
}

function daRamo(r: unknown): NodoAlbero | null {
  if (!èOggetto(r) || typeof r.id !== 'string') return null;
  const figli = (Array.isArray(r.branches) ? r.branches : []).map(daRamo).filter((x): x is NodoAlbero => x !== null);
  return { id: r.id, label: testo(r.label), classificazione: testo(r.document_classification), figli };
}

export async function chiediAlbero(opz: OpzioniLettura = {}): Promise<NodoAlbero> {
  const dati = await richiedi(`{ getTreeOfItems(onlyAl: true) { ${ramo(LIVELLI_ALBERO)} } }`, opz);
  const t = dati.getTreeOfItems;
  const radici = (Array.isArray(t) ? t : [t]).map(daRamo).filter((x): x is NodoAlbero => x !== null);
  return { id: 'radice', label: 'Archivio digitale', classificazione: '', figli: radici };
}

export interface Figlio {
  id: string;
  label: string;
  classificazione: string;
}

export async function chiediFigli(id: string, opz: OpzioniLettura = {}): Promise<Figlio[]> {
  const out: Figlio[] = [];
  for (let offset = 0; ; offset += 100) {
    const dati = await richiedi(
      `{ getNodeChildren(id: ${JSON.stringify(id)} limit: 100 query: null offset: ${offset}) { items { id label document_classification } totalCount } }`,
      opz,
    );
    const r = dati.getNodeChildren;
    if (!èOggetto(r) || typeof r.totalCount !== 'number') throw new Error(`risposta senza figli utilizzabile per ${id} (offset ${offset})`);
    for (const it of Array.isArray(r.items) ? r.items : []) {
      if (èOggetto(it) && typeof it.id === 'string') out.push({ id: it.id, label: testo(it.label), classificazione: testo(it.document_classification) });
    }
    if (offset + 100 >= r.totalCount) break;
  }
  return out;
}
