// I conti della revisione: le righe dei tipi (sicure già nel file, probabili, dubbie), gli esempi e la composizione del foglio.
// Tutto è calcolato dai dati. Ciò che l'utente ha aperto (esempi, elenco delle coppie) sta in `memoria`, che è della pagina.
import type { Caso } from '../core/casi';
import type { Campo } from '../core/tipi';
import { plurale, t, unisci } from '../i18n/testo';
import { el } from './dom';
import { CAMPO_ARCHIVIO, type StatoRevisione } from './revisione-stato';
import { decisoIn, ordineTipi } from './revisione-vista';
import type { Revisione } from './tipi-ui';

/** Ciò che è aperto nella mappa, per `chiave` di tipo; posseduta da chi ricostruisce la mappa. */
export interface MemoriaMappa {
  esempi: Set<string>;
  /** Pagina delle coppie che si sta sfogliando; assente = elenco chiuso. */
  coppie: Map<string, number>;
}

/** I dati da cui si calcolano le righe dei tipi e la composizione del foglio. */
interface DatiMappa {
  revisione: Revisione;
  foglio: string;
  /** Tutti i casi, di tutti i fogli. */
  casi: Caso[];
  stato: StatoRevisione;
  verifica: boolean;
}

const ESEMPI = 3;
const PER_PAGINA = 50;
export interface RigaTipo {
  chiave: string;
  campo: Campo;
  regola: string;
  sicure: number;
  probabili: number;
  dubbie: number;
  daDecidere: number;
  coppie: Revisione['sicure'][number] | null;
}

export function righeTipo(d: Pick<DatiMappa, 'casi' | 'foglio' | 'stato' | 'revisione'>): RigaTipo[] {
  const m = new Map<string, RigaTipo>();
  const prendi = (campo: Campo, regola: string): RigaTipo => {
    const k = `${campo}|${regola}`;
    let r = m.get(k);
    if (!r) m.set(k, (r = { chiave: k, campo, regola, sicure: 0, probabili: 0, dubbie: 0, daDecidere: 0, coppie: null }));
    return r;
  };
  for (const c of d.casi) {
    if (c.foglio !== d.foglio || c.campo === CAMPO_ARCHIVIO) continue;
    const r = prendi(c.campo, c.regola);
    if (c.certezza === 'probabile') r.probabili++;
    else r.dubbie++;
    if (!decisoIn(c, d.stato, new Set())) r.daDecidere++;
  }
  for (const s of d.revisione.sicure) {
    if (s.foglio !== d.foglio) continue;
    const r = prendi(s.campo, s.regola);
    r.sicure += s.celle;
    r.coppie = s;
  }
  // lo stesso ordine dell'elenco, che non cambia decidendo: i tipi con sole sicure (voci che non si aprono) vanno in fondo
  const pos = ordineTipi(d.casi, d.foglio);
  return [...m.values()].sort((a, b) => pos(a.chiave) - pos(b.chiave));
}

function coppia(c: { prima: string; dopo: string; celle: number }): HTMLElement {
  return el('li', {}, el('span', { class: 'tolta' }, c.prima), ' → ', el('span', { class: 'aggiunta' }, c.dopo), c.celle > 1 ? el('span', { class: 'nota' }, ` ×${c.celle}`) : null);
}

/** Gli esempi di una regola sicura: tre coppie, e a richiesta tutte (a pagine, in sola lettura). */
export function esempi(s: NonNullable<RigaTipo['coppie']>, chiave: string, memoria: MemoriaMappa): HTMLElement {
  const box = el('details', { class: 'esempi' }, el('summary', {}, t('Esempi')));
  if (memoria.esempi.has(chiave)) box.setAttribute('open', '');
  box.addEventListener('toggle', () => { if (box.open) memoria.esempi.add(chiave); else memoria.esempi.delete(chiave); });
  box.append(el('ul', { class: 'coppie-brevi' }, ...s.coppie.slice(0, ESEMPI).map(coppia)));
  if (s.coppie.length > ESEMPI || s.omesse > 0) {
    const area = el('div', { class: 'coppie' });
    const pagine = Math.ceil(s.coppie.length / PER_PAGINA);
    let pagina = Math.min(memoria.coppie.get(chiave) ?? 0, Math.max(0, pagine - 1)); // mai oltre l'ultima
    const disegna = () => {
      const nav = el('div', { class: 'pagine' });
      const indietro = el('button', { type: 'button', class: 'collegamento' }, t('Indietro'));
      const avanti = el('button', { type: 'button', class: 'collegamento' }, t('Avanti'));
      indietro.disabled = pagina === 0;
      avanti.disabled = pagina >= pagine - 1;
      indietro.addEventListener('click', () => { pagina--; memoria.coppie.set(chiave, pagina); disegna(); });
      avanti.addEventListener('click', () => { pagina++; memoria.coppie.set(chiave, pagina); disegna(); });
      nav.append(indietro, el('span', { class: 'nota' }, t('{0} di {1}', pagina + 1, pagine)), avanti);
      area.replaceChildren(el('ul', {}, ...s.coppie.slice(pagina * PER_PAGINA, (pagina + 1) * PER_PAGINA).map(coppia)));
      if (pagine > 1) area.append(nav);
      if (s.omesse > 0) area.append(el('p', { class: 'nota' }, t('e altre {0} celle nel rapporto', s.omesse)));
    };
    const vedi = el('button', { type: 'button', class: 'collegamento' }, s.coppie.length === 1 ? t('Vedi la coppia') : t('Vedi le {0} coppie', s.coppie.length));
    vedi.addEventListener('click', () => {
      if (area.childElementCount === 0) { memoria.coppie.set(chiave, pagina); disegna(); vedi.setAttribute('aria-expanded', 'true'); }
      else { memoria.coppie.delete(chiave); area.replaceChildren(); vedi.setAttribute('aria-expanded', 'false'); }
    });
    vedi.setAttribute('aria-expanded', 'false');
    if (memoria.coppie.has(chiave)) { disegna(); vedi.setAttribute('aria-expanded', 'true'); }
    box.append(vedi, area);
  }
  return box;
}

export function composizione(d: Pick<DatiMappa, 'revisione' | 'foglio' | 'casi' | 'verifica'>): HTMLElement {
  const sicure = d.revisione.sicure.filter((s) => s.foglio === d.foglio).reduce((n, s) => n + s.celle, 0);
  const nelFoglio = d.casi.filter((c) => c.foglio === d.foglio && c.campo !== CAMPO_ARCHIVIO);
  const probabili = nelFoglio.filter((c) => c.certezza === 'probabile');
  const dubbie = nelFoglio.filter((c) => c.certezza !== 'probabile');
  const celle = (cc: Caso[]) => cc.reduce((n, c) => n + c.celle, 0);
  const parti = [
    { classe: 'sicure', n: sicure, peso: sicure, testo: d.verifica ? plurale(sicure, 'cella da correggere', 'celle da correggere') : plurale(sicure, 'cella corretta già nel file', 'celle corrette già nel file') },
    { classe: 'probabili', n: probabili.length, peso: celle(probabili), testo: plurale(probabili.length, 'caso probabile', 'casi probabili') },
    { classe: 'dubbie', n: dubbie.length, peso: celle(dubbie), testo: plurale(dubbie.length, 'caso dubbio', 'casi dubbi') },
  ];
  const totale = parti.reduce((n, p) => n + p.peso, 0);
  const etichetta = unisci(parti.map((p) => p.testo), ', ');
  const barra = el('div', { class: 'barra-comp', role: 'img', 'aria-label': etichetta });
  for (const p of parti) {
    if (p.peso === 0) continue;
    const seg = el('span', { class: `seg ${p.classe}` });
    seg.style.flexGrow = String(Math.max(p.peso, totale * 0.04));
    barra.append(seg);
  }
  if (totale === 0) barra.append(el('span', { class: 'seg vuoto' }));
  const legenda = el('ul', { class: 'legenda' }, ...parti.map((p) => el('li', { class: p.classe }, el('span', { class: 'chiave', 'aria-hidden': 'true' }), p.testo)));
  return el('div', { class: 'composizione' }, barra, legenda);
}
