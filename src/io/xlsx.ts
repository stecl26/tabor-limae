// Lettura e scrittura xlsx. Gira sia in Node sia nel browser: niente fs/path.
import ExcelJS from 'exceljs';
import { adattaTabella, haColonnaSegnatura } from '../core/schema';
import type { Modalita, RisultatoElaborazione } from '../core/motore';
import { CAMPI, type EsitoRiga, type Tabella } from '../core/tipi';
import { MAX_NOTA, scriviTesto, stileIntestazione, tronca } from './celle';
import { applicabile } from '../core/applicabili';
import { righeCopertura } from '../core/copertura';
import { raggruppaCasi } from '../core/casi';
import type { Anagrafe } from '../core/anagrafe';
import type { Previsione } from '../core/previsione';
import { SCELTE_ARCHIVIO_VUOTE, type Correzione, type Decisioni, type ScelteArchivio, type Segnalibro } from '../core/decisioni';
import { costruisciLocalita, type LuogoDecisoManuale } from '../core/localita';
import {
  FOGLIO_REVISIONE, FOGLIO_DA_SEGNALARE, FOGLIO_DECISIONI, FOGLIO_ISTRUZIONI, FOGLIO_LOCALITA, FOGLIO_RIEPILOGO, FOGLIO_COPERTURA, FOGLIO_PREVISIONE,
  chiaveApplicazione, scriviDaSegnalare, scriviRevisione, scriviDecisioni, scriviIstruzioni, scriviLocalita, scriviRiepilogo, scriviCopertura, scriviPrevisione,
} from './fogli-output';

type Dati = ArrayBuffer | Uint8Array;

/** Le 28 intestazioni del modello nuovo, nell'ordine di CAMPI (identiche a quelle dei file ufficiali). */
export const INTESTAZIONI_UFFICIALI: string[] = [
  'Segnatura', 'Altra segnatura', 'Titolo', 'Estremo remoto', 'Estremo recente',
  'definizione.tipologia', 'Supporto (materiale)', 'dimensioni/altezza', 'dimensioni/larghezza',
  'tipo di numerazione', 'Numerazione', 'epoca numerazione', 'consistenza.quantità',
  'consistenza.unitàMisura', 'Tipologia documentaria', 'Regesto o descrizione sintetica ',
  'Persone citate o indicizzate', 'Luogo di conservazione', 'Luogo di produzione (data topica)',
  'Luoghi citati o indicizzati', 'Soggetto produttore', 'Soggetti citati o indicizzati',
  'Soggettario', 'Eventi', 'Note libere', 'Lingua', 'Manifest IIIF',
  'Identificativo immagine o cartella',
];

const RISERVATI = ['Report', FOGLIO_REVISIONE, FOGLIO_DA_SEGNALARE, FOGLIO_DECISIONI, FOGLIO_LOCALITA, FOGLIO_RIEPILOGO, FOGLIO_COPERTURA, FOGLIO_PREVISIONE, FOGLIO_ISTRUZIONI, 'Colonne non mappate'];
const GIALLO = 'FFFFF2CC';
/** Il verde dell'intestazione dei Tab (Modena), la fascia chiara delle righe alternate, i limiti di larghezza delle colonne. */
const VERDE_TAB = 'FF00FF00';
const FASCIA_CHIARA = 'FFF2F2F2';
const LARGHEZZA_MIN = 12;
const LARGHEZZA_MAX = 60;

export async function apri(dati: Dati): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  // ExcelJS accetta ArrayBuffer e Uint8Array (Buffer compreso); i tipi dichiarati sono più stretti.
  await wb.xlsx.load(dati as unknown as ArrayBuffer);
  return wb;
}

/** Valore di cella ridotto a qualcosa di scrivibile così com'è (formule: risultato in cache). */
export function semplice(v: ExcelJS.CellValue): string | number | boolean | Date | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' || v instanceof Date) return v;
  const o = v as unknown as Record<string, unknown>;
  if ('result' in o) return semplice(o.result as ExcelJS.CellValue);
  if (Array.isArray(o.richText)) return o.richText.map((p) => String((p as { text?: unknown }).text ?? '')).join('');
  if ('error' in o) return String(o.error);
  if ('text' in o) return semplice(o.text as ExcelJS.CellValue);
  return null;
}

const vuoto = (v: unknown) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '');

/** Righe con almeno una cella piena: [numero riga, celle per colonna (indice 0-based)]. Mai righe vuote. */
function righePiene(ws: ExcelJS.Worksheet): [number, unknown[]][] {
  const out: [number, unknown[]][] = [];
  ws.eachRow({ includeEmpty: false }, (row, n) => {
    const celle: unknown[] = [];
    let pieno = false;
    row.eachCell({ includeEmpty: false }, (c, col) => {
      const v = c.type === ExcelJS.ValueType.Formula ? c.result : c.value;
      if (!vuoto(semplice(v as ExcelJS.CellValue))) pieno = true;
      celle[col - 1] = v;
    });
    if (pieno) out.push([n, celle]);
  });
  return out;
}

export async function leggiTabella(dati: Dati, nomeFile: string): Promise<Tabella[]> {
  const wb = await apri(dati);
  const tabelle: Tabella[] = [];
  for (const ws of wb.worksheets) {
    const righe = righePiene(ws);
    const prima = righe[0];
    if (!prima || prima[0] !== 1) continue;
    const intestazioni = Array.from(prima[1], (v) => {
      const s = semplice(v as ExcelJS.CellValue);
      return s === null ? null : String(s);
    });
    if (!haColonnaSegnatura(intestazioni)) continue;
    const dopo = righe.slice(1);
    if (dopo.length === 0) continue;
    // adattaTabella numera le righe come indice + 2: le righe vuote in mezzo restano vuote.
    const celle: unknown[][] = [];
    const ultima = dopo[dopo.length - 1]![0];
    for (let n = 2; n <= ultima; n++) celle.push([]);
    for (const [n, r] of dopo) celle[n - 2] = r;
    tabelle.push(adattaTabella(nomeFile, intestazioni, celle, ws.name));
  }
  return tabelle;
}

/* ---------- scrittura ---------- */

function nomeFoglioValido(base: string): string {
  const n = base.replace(/[[\]:*?/\\]/g, '_').trim().replace(/^'+|'+$/g, '');
  return (n || 'Foglio').slice(0, 31);
}

/** Nome unico (senza badare alle maiuscole), deterministico; i riservati prendono « (dati)». */
function nomeUnico(base: string, usati: Set<string>): string {
  let n = nomeFoglioValido(base);
  const libero = (x: string) => !usati.has(x.toLowerCase());
  const conSuffisso = (b: string, suf: string) => b.slice(0, 31 - suf.length) + suf;
  if (RISERVATI.some((r) => r.toLowerCase() === n.toLowerCase())) n = conSuffisso(n, ' (dati)');
  for (let i = 2; !libero(n); i++) n = conSuffisso(nomeFoglioValido(base), ` (${i})`);
  usati.add(n.toLowerCase());
  return n;
}

const testoNota = (e: EsitoRiga) => `prima: ${e.prima.length > 1000 ? `${e.prima.slice(0, 1000)}…` : e.prima}; regola: ${e.regola}`;

function scriviDati(wb: ExcelJS.Workbook, nome: string, r: RisultatoElaborazione, modalita: Modalita): void {
  const ws = wb.addWorksheet(nome);
  ws.addRow(INTESTAZIONI_UFFICIALI);
  const rigaDi = new Map<number, number>();
  r.tabella.righe.forEach((riga, i) => {
    const excelRow = ws.getRow(i + 2);
    rigaDi.set(r.tabella.numeriRiga[i] ?? i + 2, i + 2);
    CAMPI.forEach((campo, c) => {
      const v = riga[campo];
      if (v === '' || v === undefined) return;
      const cella = excelRow.getCell(c + 1);
      scriviTesto(cella, String(v)); // sempre testo: mai numeri o date
    });
  });
  if (modalita === 'correggi') {
    const note = new Map<string, string[]>();
    // le sicure e le probabili applicate: stessa evidenziazione, la nota riporta il valore di prima
    for (const e of [...r.applicati, ...r.daDecidere.filter(applicabile)]) {
      const rr = rigaDi.get(e.riga);
      const c = CAMPI.indexOf(e.campo);
      if (rr === undefined || c < 0 || e.dopo === null) continue;
      const k = `${rr}:${c + 1}`;
      note.set(k, [...(note.get(k) ?? []), testoNota(e)]);
    }
    for (const [k, righe] of note) {
      const [rr, c] = k.split(':').map(Number) as [number, number];
      const cella = ws.getCell(rr, c);
      cella.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GIALLO } };
      cella.note = tronca(righe.join('\n'), MAX_NOTA);
    }
  }
  stileIntestazione(ws, CAMPI.length);
}

/** Controlli tra campi e simili: dubbi, senza proposta e senza valore di partenza (cella vuota), quindi mai un caso della pagina. */
const segnalazioneDiRiga = (e: EsitoRiga) => e.prima === '' && e.dopo === null;

function scriviEsiti(
  wb: ExcelJS.Workbook,
  nome: string,
  voci: { foglio: string; e: EsitoRiga }[],
  multi: boolean,
  conDecisione: boolean,
  verifica: boolean,
): void {
  const ws = wb.addWorksheet(nome);
  const colonne = [
    ...(multi ? ['foglio'] : []),
    'riga', 'segnatura', 'busta', 'fascicolo', 'campo', 'prima', verifica ? 'dopo (proposto)' : 'dopo', 'regola', 'certezza', 'messaggio',
    ...(conDecisione ? ['decisione'] : []),
  ];
  ws.addRow(colonne);
  for (const { foglio, e } of voci) {
    const r = ws.addRow(multi ? [foglio] : []);
    const valori: (string | number)[] = [e.riga, e.segnatura, e.busta ?? '', e.fascicolo ?? '', e.campo, e.prima, e.dopo ?? '', e.regola, e.certezza, e.messaggio];
    valori.forEach((v, i) => {
      const cella = r.getCell(i + 1 + (multi ? 1 : 0));
      if (typeof v === 'string') scriviTesto(cella, v);
      else cella.value = v;
    });
    if (multi) scriviTesto(r.getCell(1), foglio);
  }
  const note = new Map<number, string[]>();
  const aggiungi = (col: number, t: string) => note.set(col, [...(note.get(col) ?? []), t]);
  aggiungi((multi ? 2 : 1) + 2, 'Busta: il contenitore indicato nella segnatura (vuota se la segnatura non ne indica uno). Fascicolo: il resto della segnatura, cioè la riga stessa del foglio. Lo strumento non modifica mai la segnatura.');
  aggiungi(multi ? 2 : 1, 'La riga è quella del foglio ORIGINALE; il foglio dei dati elaborati è compattato (senza righe vuote), quindi i numeri possono non coincidere.');
  if (verifica) {
    aggiungi(1, 'Modalità verifica: questi esiti NON sono stati applicati; sono quelli che verrebbero applicati in modalità correggi.');
    ws.properties.tabColor = { argb: 'FFF4B183' };
    ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8CBAD' } };
  }
  for (const [col, t] of note) ws.getCell(1, col).note = t.join('\n');
  stileIntestazione(ws, colonne.length);
}

function scriviNonMappate(wb: ExcelJS.Workbook, nome: string, risultati: RisultatoElaborazione[], multi: boolean): void {
  const voci: unknown[][] = [];
  for (const r of risultati) {
    const t = r.tabella;
    const f = multi ? [t.nomeFoglio] : [];
    for (const x of t.extra) {
      x.valori.forEach((v, i) => { if (v !== '') voci.push([...f, t.numeriRiga[i] ?? i + 2, x.intestazione, v]); });
    }
    for (const a of t.avvisi) voci.push([...f, '', 'avviso', a]);
  }
  if (voci.length === 0) return;
  const ws = wb.addWorksheet(nome);
  const colonne = [...(multi ? ['foglio'] : []), 'riga', 'colonna', 'valore'];
  ws.addRow(colonne);
  for (const v of voci) {
    const r = ws.addRow([]);
    v.forEach((x, i) => {
      if (typeof x === 'string') scriviTesto(r.getCell(i + 1), x);
      else if (x !== '') r.getCell(i + 1).value = x as number;
    });
  }
  stileIntestazione(ws, colonne.length);
}

/** Copia valore per valore (la formattazione non si conserva); vero se ha copiato qualcosa. */
function copiaFoglio(da: ExcelJS.Worksheet, wb: ExcelJS.Workbook, nome: string): boolean {
  const righe = righePiene(da);
  if (righe.length === 0) return false;
  const ws = wb.addWorksheet(nome);
  for (const [n, celle] of righe) {
    celle.forEach((v, c) => {
      const s = semplice(v as ExcelJS.CellValue);
      if (s === null) return;
      const cella = ws.getCell(n, c + 1);
      if (typeof s === 'string') scriviTesto(cella, s);
      else cella.value = s;
    });
  }
  return true;
}

/** Quel che il file di output sa oltre ai risultati: anagrafe, scelte dei curatori, decisioni in uso. */
interface OpzioniOutput {
  anagrafe?: Anagrafe;
  manuali?: Record<string, LuogoDecisoManuale>;
  /** Le decisioni in uso: restano nel foglio «Decisioni», così il file porta con sé la memoria. */
  decisioni?: Decisioni;
  /** Le scelte in uso del file: per tutti i fogli, per foglio, per fascicolo. */
  scelte?: ScelteArchivio;
  /** Scelte dei curatori sui luoghi che l'anagrafe ha sostituito con la sua forma. */
  corrette?: Correzione[];
  /** L'ultimo fascicolo revisionato, se il curatore ne ha segnato uno. */
  segnalibro?: Segnalibro | null;
  /** La previsione d'impatto di ogni foglio, se c'è il riferimento del portale. */
  previsioni?: { nomeFoglio: string; previsione: Previsione }[];
}

/**
 * Il file pronto per Arianna: i soli fogli Tab corretti, senza fogli di servizio, senza note né evidenziazioni di cella.
 * Formato leggibile anche in Excel, OpenOffice e Numbers: intestazione verde come nei Tab, righe a colori alternati,
 * colonne larghe quanto il contenuto (mai meno del titolo, così le colonne vuote restano leggibili). Solo riempimenti fissi:
 * niente formattazione condizionale, che Numbers e OpenOffice non rendono allo stesso modo.
 */
export async function scriviPulito(r: RisultatoElaborazione[], evidenzia = false): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  const usati = new Set<string>(RISERVATI.map((n) => n.toLowerCase()));
  r.forEach((x) => {
    const ws = wb.addWorksheet(nomeUnico(x.tabella.nomeFoglio || 'Dati', usati));
    const intestazione = ws.addRow(INTESTAZIONI_UFFICIALI);
    x.tabella.righe.forEach((riga, i) => {
      const excelRow = ws.getRow(i + 2);
      CAMPI.forEach((campo, c) => {
        const v = riga[campo];
        if (v !== '' && v !== undefined) scriviTesto(excelRow.getCell(c + 1), String(v));
      });
    });
    const piena = (argb: string): ExcelJS.Fill => ({ type: 'pattern', pattern: 'solid', fgColor: { argb }, bgColor: { argb } });
    for (let c = 1; c <= CAMPI.length; c++) {
      const cella = intestazione.getCell(c);
      cella.fill = piena(VERDE_TAB);
      cella.font = { bold: true, size: 12 };
      cella.alignment = { vertical: 'middle' };
    }
    for (let n = 2; n <= x.tabella.righe.length + 1; n += 2) {
      // righe pari a colori alternati: anche le celle vuote, perché la fascia sia continua
      for (let c = 1; c <= CAMPI.length; c++) ws.getRow(n).getCell(c).fill = piena(FASCIA_CHIARA);
    }
    if (evidenzia) {
      // a richiesta: le celle cambiate in giallo, con la nota del valore di prima (sopra la fascia alternata)
      const rigaDi = new Map<number, number>();
      x.tabella.numeriRiga.forEach((n, i) => rigaDi.set(n, i + 2));
      const note = new Map<string, string[]>();
      for (const e of [...x.applicati, ...x.daDecidere.filter(applicabile)]) {
        const rr = rigaDi.get(e.riga);
        const c = CAMPI.indexOf(e.campo);
        if (rr === undefined || c < 0 || e.dopo === null) continue;
        const k = `${rr}:${c + 1}`;
        note.set(k, [...(note.get(k) ?? []), testoNota(e)]);
      }
      for (const [k, righe] of note) {
        const [rr, c] = k.split(':').map(Number) as [number, number];
        const cella = ws.getCell(rr, c);
        cella.fill = piena(GIALLO);
        cella.note = tronca(righe.join('\n'), MAX_NOTA);
      }
    }
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    for (let c = 1; c <= CAMPI.length; c++) {
      let max = String(INTESTAZIONI_UFFICIALI[c - 1] ?? '').length + 3; // + spazio per la freccia del filtro
      for (const riga of x.tabella.righe) {
        const v = riga[CAMPI[c - 1] as keyof typeof riga];
        if (typeof v === 'string' || typeof v === 'number') for (const l of String(v).split('\n')) max = Math.max(max, l.length + 2);
      }
      ws.getColumn(c).width = Math.min(LARGHEZZA_MAX, Math.max(LARGHEZZA_MIN, max));
    }
  });
  if (wb.worksheets.length === 0) {
    const ws = wb.addWorksheet('Dati');
    ws.addRow(INTESTAZIONI_UFFICIALI);
    stileIntestazione(ws, INTESTAZIONI_UFFICIALI.length);
  }
  const b = await wb.xlsx.writeBuffer();
  return new Uint8Array(b as ArrayBuffer).buffer;
}

export async function scriviRisultato(
  r: RisultatoElaborazione[],
  modalita: Modalita,
  originale: Dati,
  opzioni: OpzioniOutput = {},
): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  const usati = new Set<string>(RISERVATI.map((n) => n.toLowerCase()));
  const multi = r.length > 1;

  const nomi = r.map((x) => nomeUnico(x.tabella.nomeFoglio || 'Dati', usati));
  r.forEach((x, i) => scriviDati(wb, nomi[i] as string, x, modalita));

  if (r.length > 0) {
    const casi = raggruppaCasi(r, modalita);
    const decisioni = opzioni.decisioni ?? {};
    const scelte = opzioni.scelte ?? SCELTE_ARCHIVIO_VUOTE;
    const applicate = new Map<string, number>();
    const piu = (k: string) => applicate.set(k, (applicate.get(k) ?? 0) + 1);
    for (const x of r) {
      for (const e of x.applicati) {
        if (e.regola !== 'decisione') continue;
        const foglio = x.tabella.nomeFoglio;
        piu(chiaveApplicazione(foglio, null, e.campo, e.prima));
        piu(chiaveApplicazione(foglio, e.riga, e.campo, e.prima));
        piu(chiaveApplicazione('', null, e.campo, e.prima));
      }
    }
    // le decisioni in uso sono già nel foglio come «decisa»: un caso identico non si ripete
    const giaDecisi = (c: { foglio: string; campo: string; prima: string }) =>
      [decisioni, scelte.comuni, scelte.perFoglio[c.foglio] ?? {}].some((d) => Object.hasOwn(d, c.campo) && Object.hasOwn(d[c.campo] as object, c.prima));
    const daMostrare = casi.casi.filter((c) => !giaDecisi(c));
    const segnaturaDi = (foglio: string, riga: number) => {
      const x = r.find((y) => y.tabella.nomeFoglio === foglio);
      const i = x ? x.tabella.numeriRiga.indexOf(riga) : -1;
      return x && i >= 0 ? (x.tabella.righe[i] as { segnatura: string }).segnatura : '';
    };
    const localita = costruisciLocalita(r, opzioni.anagrafe ?? { luoghi: [] }, opzioni.manuali ?? {});
    // «Report» è il registro di tutto ciò che il tool ha cambiato (o cambierebbe, in «verifica»)
    const voci = (scelta: (x: RisultatoElaborazione) => EsitoRiga[]) =>
      r.flatMap((x, i) => scelta(x).map((e) => ({ foglio: nomi[i] as string, e })));
    scriviEsiti(wb, 'Report', voci((x) => [...x.applicati, ...x.daDecidere.filter((e) => applicabile(e) || segnalazioneDiRiga(e))]), multi, false, modalita === 'verifica');
    const ripetute = r.flatMap((x) => x.duplicate.map((gruppo) => ({ foglio: x.tabella.nomeFoglio, gruppo })));
    if (ripetute.length > 0) scriviDaSegnalare(wb, ripetute);
    scriviDecisioni(wb, daMostrare, decisioni, scelte, applicate, segnaturaDi);
    scriviLocalita(wb, localita.righe);
    scriviRiepilogo(wb, casi, localita, opzioni.corrette ?? [], modalita, ripetute.length);
    if (opzioni.segnalibro) scriviRevisione(wb, opzioni.segnalibro);
    scriviCopertura(wb, righeCopertura(r));
    if (opzioni.previsioni && opzioni.previsioni.length > 0) scriviPrevisione(wb, opzioni.previsioni);
    scriviIstruzioni(wb);
    scriviNonMappate(wb, 'Colonne non mappate', r, multi);
  }

  // fogli dell'originale che non sono fogli Tab elaborati: copiati se hanno dati
  const elaborati = new Set(r.map((x) => x.tabella.nomeFoglio));
  const orig = await apri(originale);
  for (const ws of orig.worksheets) {
    if (elaborati.has(ws.name)) continue;
    // i fogli di un file già elaborato (Report, Decisioni, Copertura…) si riscrivono da capo: copiarli li moltiplicherebbe in «Copertura (dati)»
    if (RISERVATI.some((r) => r.toLowerCase() === ws.name.toLowerCase())) continue;
    const nome = nomeUnico(ws.name, usati);
    if (!copiaFoglio(ws, wb, nome)) usati.delete(nome.toLowerCase());
  }

  if (wb.worksheets.length === 0) {
    const ws = wb.addWorksheet('Dati');
    ws.addRow(INTESTAZIONI_UFFICIALI);
    stileIntestazione(ws, INTESTAZIONI_UFFICIALI.length);
  }

  const b = await wb.xlsx.writeBuffer();
  return new Uint8Array(b as ArrayBuffer).buffer;
}
