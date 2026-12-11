// Le pagine della revisione. Ogni pagina è una lista di nodi che il guscio mette nel suo posto; i pezzi che dipendono
// dallo stato (riepilogo, luogo di conservazione, pulsanti di scarico…) li costruisce `revisione.ts` e arrivano nel contesto.
import { Testo, plurale, t, unisci } from '../i18n/testo';
import { el } from './dom';
import { nomeRegola } from './nomi-regole';
import { etichettaCampo } from './revisione-stato';
import type { RigaTipo } from './revisione-mappa';
import type { contaPassi } from './revisione-navigazione';

export interface Contesto {
  verifica: boolean;
  /** Nessun caso da rivedere e nessuna scelta ripresa: restano Panoramica, Previsione e Scarico. */
  nessunCaso: boolean;
  /** Scelte lette dalla bozza: non sono casi. */
  scelteRiprese: number;
  conta: ReturnType<typeof contaPassi>;
  tipiNelFoglio: number;
  busteConCasi: number;
  /** Il modo usato per ultimo, ricordato tra una sessione e l'altra; serve solo a evidenziarlo. */
  ultimoModo: 'tipi' | 'buste' | null;
  apriModo(m: 'tipi' | 'buste'): void;
  /** Le righe della pagina Per tipo, nell'ordine dell'elenco; `esempi` è già costruito per le regole sicure. */
  tipi(): (RigaTipo & { esempi: HTMLElement | null })[];
  apriTipo(chiave: string): void;
  /** Le buste del foglio, nell'ordine del file; quelle senza casi non hanno una pagina. */
  buste(): { chiave: string; nome: Testo | string; casi: number; daDecidere: number; sicure: number; qui: boolean; segnata: boolean }[];
  apriBusta(chiave: string): void;
  /** La previsione d'impatto già costruita (con il suo messaggio se non è disponibile), o `null` nei test. */
  previsione: HTMLElement | null;
  blocchi: {
    selettoreFoglio(): HTMLElement | null;
    riepilogo(): HTMLElement;
    composizione(): HTMLElement;
    livelli(): HTMLElement;
    ultimoFascicolo(): HTMLElement;
    luogo(): HTMLElement | null;
    resta(): HTMLElement;
    scarico(): HTMLElement;
    accettaProbabili(): HTMLElement | null;
    casiDelTipo(chiave: string): HTMLElement;
    casiDellaBusta(chiave: string): HTMLElement;
    messaggio(): HTMLElement;
  };
}

type Pagina_ = (cx: Contesto) => (Node | null)[];

const scheda = (cx: Contesto, modo: 'tipi' | 'buste', titolo: Testo, descrizione: Testo, apri: Testo): HTMLElement => {
  const b = el('button', { type: 'button', class: 'rev-apri', 'data-fuoco': `modo|${modo}` }, apri);
  b.addEventListener('click', () => cx.apriModo(modo));
  return el('div', { class: `rev-scheda${cx.ultimoModo === modo ? ' ultima' : ''}`, 'data-modo': modo },
    el('h4', {}, titolo), el('p', {}, descrizione),
    cx.ultimoModo === modo ? el('p', { class: 'nota' }, t('Usato l’ultima volta')) : null, b);
};

export const panoramica: Pagina_ = (cx) => {
  if (cx.nessunCaso) return [cx.blocchi.selettoreFoglio(), el('p', { class: 'ok' }, t('Non ci sono casi da decidere: le correzioni sicure sono già nel file.'))];
  return [
    cx.blocchi.selettoreFoglio(),
    cx.blocchi.riepilogo(),
    cx.blocchi.composizione(),
    el('section', { class: 'rev-modi', 'aria-label': t('Scegli come lavorare') },
      el('h4', {}, t('Scegli come lavorare')),
      el('div', { class: 'rev-schede' },
        scheda(cx, 'tipi', t('Per tipo di errore'), plurale(cx.tipiNelFoglio, 'tipo di errore con casi da rivedere', 'tipi di errore con casi da rivedere'), t('Apri Per tipo')),
        scheda(cx, 'buste', t('Per busta e fascicolo'), plurale(cx.busteConCasi, 'busta ha almeno un caso', 'buste hanno almeno un caso'), t('Apri Per busta')))),
    el('div', { class: 'ultimo' }, cx.blocchi.ultimoFascicolo()),
    cx.blocchi.livelli(),
  ];
};

export const paginaLuogo: Pagina_ = (cx) => [cx.blocchi.luogo()];

export const paginaPrevisione: Pagina_ = (cx) => [cx.previsione ?? el('p', { class: 'nota' }, t('La previsione non è disponibile.'))];

export const paginaScarico: Pagina_ = (cx) => [
  cx.blocchi.resta(),
  ...(cx.scelteRiprese > 0 ? [el('p', { class: 'nota' }, t('Più {0} scelte riprese dalla bozza, già nel file.', cx.scelteRiprese))] : []),
  cx.blocchi.scarico(),
];

/** Una riga per tipo: nome, campo, quanti casi e quanti ancora da decidere. Si apre solo se ha casi; le sole sicure hanno «Esempi». */
export const paginaTipi: Pagina_ = (cx) => {
  const righe = cx.tipi().map((r) => {
    const conCasi = r.probabili + r.dubbie > 0;
    const nome = el('span', { class: 'nome-tipo' }, el('strong', {}, etichettaCampo(r.campo)), ...(etichettaCampo(r.campo).rendi('it') === nomeRegola(r.regola).rendi('it') ? [] : [' ', el('span', { class: 'nota', title: r.regola }, nomeRegola(r.regola))]));
    const numeri = el('span', { class: 'numeri' },
      r.sicure > 0 ? el('span', { class: 'sicure' }, plurale(r.sicure, 'sicura', 'sicure')) : null,
      r.probabili > 0 ? el('span', { class: 'probabili' }, plurale(r.probabili, 'probabile', 'probabili')) : null,
      r.dubbie > 0 ? el('span', { class: 'dubbie' }, plurale(r.dubbie, 'dubbia', 'dubbie')) : null,
      conCasi ? el('span', { class: `aperti${r.daDecidere === 0 ? ' finiti' : ''}` }, ...(r.daDecidere === 0 ? [el('span', { 'aria-hidden': 'true' }, '✓ '), t('tutti decisi')] : [t('{0} da decidere', r.daDecidere)])) : null);
    const li = el('li', { class: `rev-tipo${conCasi ? '' : ' fisso'}${conCasi && r.daDecidere === 0 ? ' finito' : ''}`, 'data-tipo': r.chiave }, el('div', { class: 'rev-tipo-testa' }, nome, numeri));
    if (conCasi) {
      const b = el('button', { type: 'button', class: 'rev-apri-tipo', 'data-fuoco': `tipo|${r.chiave}`, 'aria-label': t('Apri {0}', t('{0} {1}', etichettaCampo(r.campo), nomeRegola(r.regola))) }, t('Apri'));
      b.addEventListener('click', () => cx.apriTipo(r.chiave));
      li.firstElementChild!.append(b);
    }
    if (r.esempi) li.append(r.esempi);
    return li;
  });
  const senzaCasi = cx.tipi().every((r) => r.probabili + r.dubbie === 0);
  return [senzaCasi ? el('p', { class: 'ok' }, t('Nessun caso da rivedere in questo foglio.')) : cx.blocchi.accettaProbabili(), el('ul', { class: 'rev-tipi' }, ...righe), cx.blocchi.messaggio()];
};

export const paginaCasiDelTipo = (cx: Contesto, chiave: string): (Node | null)[] => [cx.blocchi.casiDelTipo(chiave)];

/** La griglia delle buste con casi; le altre, solo come nomi, dietro un interruttore chiuso. */
export const paginaBuste: Pagina_ = (cx) => {
  const tutte = cx.buste();
  const conCasi = tutte.filter((b) => b.casi > 0);
  const senza = tutte.filter((b) => b.casi === 0);
  const griglia = el('div', { class: 'rev-buste' }, ...conCasi.map((b) => {
    const parti: (Testo | string)[] = [b.daDecidere === 0 ? t('tutti decisi') : plurale(b.daDecidere, 'caso da decidere', 'casi da decidere')];
    if (b.sicure > 0) parti.push(plurale(b.sicure, 'correzione sicura', 'correzioni sicure'));
    if (b.qui) parti.push(t('sei qui'));
    if (b.segnata) parti.push(t('segnalibro'));
    const x = el('button', { type: 'button', class: `rev-busta ${b.daDecidere === 0 ? 'decisa' : 'aperta'}`, 'data-busta': b.chiave, 'data-fuoco': `busta|${b.chiave}`, 'aria-label': t('{0}: {1}', b.nome, unisci(parti, ', ')) },
      el('span', { class: 'nome-busta' }, b.nome),
      el('span', { class: 'segno' }, ...(b.daDecidere === 0 ? [el('span', { 'aria-hidden': 'true' }, '✓ '), t('tutti decisi')] : [b.daDecidere === b.casi ? t('{0} da decidere', b.daDecidere) : t('{0} da decidere su {1}', b.daDecidere, b.casi)])),
      b.qui ? el('span', { class: 'marca qui' }, t('sei qui')) : null,
      b.segnata ? el('span', { class: 'marca segnalibro' }, t('segnalibro')) : null);
    x.addEventListener('click', () => cx.apriBusta(b.chiave));
    return x;
  }));
  const vuote = senza.length === 0 ? null : el('details', { class: 'rev-buste-vuote' },
    el('summary', {}, senza.length === 1 ? t('Mostra la busta senza casi') : t('Mostra le {0} buste senza casi', senza.length)),
    el('ul', {}, ...senza.map((b) => el('li', {}, b.nome, b.sicure > 0 ? el('span', { class: 'nota' }, ' · ', plurale(b.sicure, 'correzione sicura', 'correzioni sicure')) : null))));
  return [conCasi.length === 0 ? el('p', { class: 'ok' }, t('Nessun caso da rivedere in questo foglio.')) : griglia, vuote];
};

export const paginaCasiDellaBusta = (cx: Contesto, chiave: string): (Node | null)[] => [cx.blocchi.casiDellaBusta(chiave)];
