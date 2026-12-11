import { beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import ExcelJS from 'exceljs';
import { caricaRegoleDaCartella } from '../src/core/regole-node';
import type { Regole } from '../src/core/regole';
import { elabora, type RisultatoElaborazione } from '../src/core/motore';
import type { Tabella } from '../src/core/tipi';
import { applicabile } from '../src/core/applicabili';
import { INTESTAZIONI_UFFICIALI, leggiTabella, scriviRisultato } from '../src/io/xlsx';
import { INTESTAZIONI_NUOVO, INTESTAZIONI_VECCHIO_MODENA } from './fixtures/intestazioni';
import { riga, tabella } from './fixtures/tabelle';

let regole: Regole;
beforeAll(async () => {
  regole = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
});

type Cella = string | number | null;
interface FoglioProva { nome: string; righe: Cella[][] }

async function costruisci(fogli: FoglioProva[]): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  for (const f of fogli) {
    const ws = wb.addWorksheet(f.nome);
    f.righe.forEach((r, i) => r.forEach((v, c) => { if (v !== null) ws.getCell(i + 1, c + 1).value = v; }));
  }
  const b = await wb.xlsx.writeBuffer();
  return new Uint8Array(b as ArrayBuffer).buffer;
}

async function rileggi(dati: ArrayBuffer): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(dati);
  return wb;
}

const intestazioniModena = (): Cella[] => [...INTESTAZIONI_VECCHIO_MODENA.slice(0, 36)];
const colonna = (nome: string) => INTESTAZIONI_VECCHIO_MODENA.indexOf(nome);

function foglioModena(extra: { nome: string; valori: string[] } | null = null): FoglioProva {
  const h = intestazioniModena();
  const righe: Cella[][] = [h];
  const nuova = (seg: string, lingua: string, titolo = ''): Cella[] => {
    const r: Cella[] = h.map(() => null);
    r[colonna('Segnatura')] = seg;
    r[colonna('Lingua')] = lingua;
    r[colonna('Titolo')] = titolo;
    return r;
  };
  righe.push(nuova('b. 1', 'Italiano|Latino', 'Processo'), nuova('b. 2', 'italiano'), nuova('b. 3', 'latino'));
  if (extra) {
    righe[0]?.push(extra.nome);
    extra.valori.forEach((v, i) => righe[i + 1]?.push(v));
  }
  return { nome: 'Processi', righe };
}

async function pipeline(fogli: FoglioProva[], modalita: 'correggi' | 'verifica') {
  const originale = await costruisci(fogli);
  const tabelle = await leggiTabella(originale, 'ASMo_Tab.xlsx');
  const risultati = tabelle.map((t) => elabora(t, regole, modalita));
  const out = await scriviRisultato(risultati, modalita, originale);
  return { tabelle, risultati, wb: await rileggi(out), out };
}

const intestazioniDi = (ws: ExcelJS.Worksheet) => (ws.getRow(1).values as unknown[]).slice(1);

/** Controlli tra campi: dubbi, senza proposta e con cella vuota; il Report li elenca. */
const segnalazione = (e: { prima: string; dopo: string | null }) => e.prima === '' && e.dopo === null;

describe('leggiTabella', () => {
  it('una tabella per foglio Tab, con nome foglio e numeri di riga reali', async () => {
    const d = await costruisci([foglioModena(), { nome: 'Vuoto', righe: [] }]);
    const t = await leggiTabella(d, 'f.xlsx');
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ nomeFile: 'f.xlsx', nomeFoglio: 'Processi', generazione: 'vecchio-modena', numeriRiga: [2, 3, 4] });
    expect(t[0]?.righe[0]).toMatchObject({ segnatura: 'b. 1', lingua: 'Italiano|Latino' });
  });

  it('accetta anche un Buffer di Node', async () => {
    const d = Buffer.from(await costruisci([foglioModena()]));
    expect(await leggiTabella(d, 'f.xlsx')).toHaveLength(1);
  });

  it('senza colonna Segnatura, o senza righe di dati, il foglio non è un foglio Tab', async () => {
    const d = await costruisci([
      { nome: 'Soggettario', righe: [['Voce', 'Note'], ['a', 'b']] },
      { nome: 'Solo intestazioni', righe: [['Segnatura', 'Titolo']] },
    ]);
    expect(await leggiTabella(d, 'f.xlsx')).toEqual([]);
  });

  it('righe vuote in coda ignorate; righe con buchi mantengono il numero reale', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Dati');
    ws.getRow(1).values = ['Segnatura', 'Titolo'];
    ws.getRow(2).values = ['b. 1', 'uno'];
    ws.getRow(5).values = ['b. 2', 'due'];
    ws.getRow(1000).height = 20; // riga dichiarata ma vuota
    ws.getRow(1000000).height = 20;
    const d = new Uint8Array((await wb.xlsx.writeBuffer()) as ArrayBuffer).buffer;
    const t0 = Date.now();
    const t = await leggiTabella(d, 'f.xlsx');
    expect(Date.now() - t0).toBeLessThan(5000);
    expect(t[0]?.numeriRiga).toEqual([2, 5]);
  });

  it('le date arrivano come testo ISO e le formule come risultato', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Dati');
    ws.getRow(1).values = ['Segnatura', 'Estremo remoto', 'Titolo'];
    ws.getCell('A2').value = 'b. 1';
    ws.getCell('B2').value = new Date(Date.UTC(1625, 0, 9));
    ws.getCell('C2').value = { formula: '1+1', result: 2 };
    const d = new Uint8Array((await wb.xlsx.writeBuffer()) as ArrayBuffer).buffer;
    const t = await leggiTabella(d, 'f.xlsx');
    expect(t[0]?.righe[0]).toMatchObject({ estremoRemoto: '1625-01-09', titolo: '2' });
  });
});

describe('scriviRisultato: correggi', () => {
  it('Dati con le 28 intestazioni ufficiali, Report presente, commento e sfondo sulla cella modificata', async () => {
    expect(INTESTAZIONI_UFFICIALI).toEqual(INTESTAZIONI_NUOVO);
    const { wb } = await pipeline([foglioModena()], 'correggi');
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Processi', 'Report', 'Decisioni', 'Località', 'Riepilogo', 'Copertura', 'Istruzioni']);
    const dati = wb.getWorksheet('Processi') as ExcelJS.Worksheet;
    expect(intestazioniDi(dati)).toEqual(INTESTAZIONI_NUOVO);
    expect(intestazioniDi(dati)).toHaveLength(28);
    const lingua = dati.getCell(2, INTESTAZIONI_NUOVO.indexOf('Lingua') + 1);
    expect(lingua.value).toBe('italiano; latino');
    expect(lingua.fill).toMatchObject({ type: 'pattern', pattern: 'solid' });
    const nota = typeof lingua.note === 'string' ? lingua.note : (lingua.note?.texts ?? []).map((p) => p.text).join('');
    expect(nota).toMatch(/prima: Italiano\|Latino; regola: /);
    const intatta = dati.getCell(3, INTESTAZIONI_NUOVO.indexOf('Lingua') + 1);
    expect(intatta.note).toBeUndefined();
    expect(intatta.fill ?? { pattern: 'none' }).toMatchObject({ pattern: 'none' });
  });

  it('Report: colonne e numeri di riga reali', async () => {
    const { wb, risultati } = await pipeline([foglioModena()], 'correggi');
    const rep = wb.getWorksheet('Report') as ExcelJS.Worksheet;
    expect(intestazioniDi(rep)).toEqual(['riga', 'segnatura', 'busta', 'fascicolo', 'campo', 'prima', 'dopo', 'regola', 'certezza', 'messaggio']);
    expect(rep.rowCount - 1).toBe((risultati[0]?.applicati.length ?? 0) + (risultati[0]?.daDecidere.filter(segnalazione).length ?? 0));
    expect(rep.getCell('A2').value).toBe(risultati[0]?.applicati[0]?.riga);
    expect(rep.getCell('B2').value).toBe(risultati[0]?.applicati[0]?.segnatura);
  });

  it('Decisioni ha una riga per il caso del soggettario, con la scelta vuota', async () => {
    const f = foglioModena();
    f.righe[3]![colonna('Soggettario')] = 'Amminisrazione';
    const { wb } = await pipeline([f], 'correggi');
    const dd = wb.getWorksheet('Decisioni') as ExcelJS.Worksheet;
    expect(intestazioniDi(dd)).toEqual(['foglio', 'riga', 'segnatura', 'campo', 'forma originale', 'proposta', 'predefinito', 'scelta', 'celle', 'regola', 'perché']);
    expect(dd.rowCount).toBeGreaterThan(1);
    expect(dd.getCell(2, 1).value).toBe(f.nome);
    expect(dd.getCell(2, 2).value).toBeNull();
    expect(dd.getCell(2, 8).value).toBeNull();
  });

  it('più esiti sulla stessa cella: commenti concatenati, uno per esito, in ordine', async () => {
    const t = tabella([riga({ segnatura: 'b. 1', titolo: 'xx' })]);
    const e = (regola: string, prima: string, dopo: string) =>
      ({ campo: 'titolo' as const, prima, dopo, regola, certezza: 'sicura' as const, messaggio: '', riga: 2, segnatura: 'b. 1', busta: 'b. 1', fascicolo: null });
    const r: RisultatoElaborazione = {
      tabella: { ...t, righe: [riga({ segnatura: 'b. 1', titolo: 'zz' })] },
      applicati: [e('r.uno', 'xx', 'yy'), e('r.due', 'yy', 'zz')],
      daDecidere: [],
      riepilogo: {},
      duplicate: [],
    };
    const out = await scriviRisultato([r], 'correggi', await costruisci([]));
    const c = (await rileggi(out)).getWorksheet('Tab')!.getCell(2, 3);
    const nota = typeof c.note === 'string' ? c.note : (c.note?.texts ?? []).map((p) => p.text).join('');
    expect(nota).toBe('prima: xx; regola: r.uno\nprima: yy; regola: r.due');
  });

  it('intestazione in grassetto, riga bloccata, wrapText sui testi con a capo', async () => {
    const f = foglioModena();
    f.righe[1]![colonna('Titolo')] = 'riga uno\nriga due';
    const { wb } = await pipeline([f], 'correggi');
    const dati = wb.getWorksheet('Processi') as ExcelJS.Worksheet;
    expect(dati.getCell('A1').font?.bold).toBe(true);
    expect(dati.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 });
    expect(dati.getCell(2, 3).alignment?.wrapText).toBe(true);
    expect(dati.getCell(3, 3).alignment?.wrapText).toBeFalsy();
    expect(dati.getColumn(3).width).toBeGreaterThan(8);
  });
});

describe('scriviRisultato: verifica', () => {
  it('nessuna cella evidenziata né modificata, Report con gli esiti che verrebbero applicati', async () => {
    const { wb, risultati } = await pipeline([foglioModena()], 'verifica');
    const dati = wb.getWorksheet('Processi') as ExcelJS.Worksheet;
    expect(dati.getCell(2, INTESTAZIONI_NUOVO.indexOf('Lingua') + 1).value).toBe('Italiano|Latino');
    dati.eachRow((row) => row.eachCell((c) => {
      expect(c.fill ?? { pattern: 'none' }).toMatchObject({ pattern: 'none' });
      expect(c.note).toBeUndefined();
    }));
    const rep = wb.getWorksheet('Report') as ExcelJS.Worksheet;
    expect(rep.rowCount - 1).toBe((risultati[0]?.applicati.length ?? 0) + (risultati[0]?.daDecidere.filter(segnalazione).length ?? 0));
    expect(risultati[0]!.applicati.length).toBeGreaterThan(0);
    const n = rep.getCell('A1').note;
    expect(typeof n === 'string' ? n : (n?.texts ?? []).map((p) => p.text).join('')).toMatch(/verifica/i);
  });
});

describe('testo resta testo', () => {
  it('zeri iniziali, anni, date, decimali e formule apparenti restano stringhe', async () => {
    const valori = ['0123', '1668', '1625-01-09', '3.0', '=1+1', '+5', '-3', '@x'];
    const t = tabella(valori.map((v, i) => riga({ segnatura: `b. ${i}`, titolo: v })));
    const r = elabora(t, regole, 'verifica');
    const out = await scriviRisultato([r], 'verifica', await costruisci([]));
    const ws = (await rileggi(out)).getWorksheet('Tab') as ExcelJS.Worksheet;
    valori.forEach((v, i) => {
      const c = ws.getCell(i + 2, 3);
      expect(c.value).toBe(v);
      expect(c.type).toBe(ExcelJS.ValueType.String);
    });
  });
});

describe('colonne non mappate', () => {
  it('colonne extra e avvisi finiscono in «Colonne non mappate»', async () => {
    const { wb } = await pipeline([foglioModena({ nome: 'Colonna in più', valori: ['x', '', 'z'] })], 'correggi');
    const ws = wb.getWorksheet('Colonne non mappate') as ExcelJS.Worksheet;
    expect(ws).toBeDefined();
    expect(intestazioniDi(ws)).toEqual(['riga', 'colonna', 'valore']);
    const celle = (ws.getSheetValues() as unknown[][]).flat().filter((v) => typeof v === 'string');
    expect(celle).toContain('Colonna in più');
    expect(celle).toContain('x');
    expect(celle.some((v) => /Colonne fuori modello/.test(String(v)))).toBe(true);
  });

  it('assente quando non c\'è nulla da dire', async () => {
    const t = tabella([riga({ segnatura: 'b. 1' })]);
    const out = await scriviRisultato([elabora(t, regole, 'correggi')], 'correggi', await costruisci([]));
    expect((await rileggi(out)).getWorksheet('Colonne non mappate')).toBeUndefined();
  });
});

describe('file vuoti', () => {
  it('foglio con sole intestazioni nel file reale: non è un Tab, viene conservato tale e quale', async () => {
    const d = await costruisci([{ nome: 'Solo testata', righe: [['Segnatura', 'Titolo']] }]);
    expect(await leggiTabella(d, 'f.xlsx')).toEqual([]);
    const wb = await rileggi(await scriviRisultato([], 'correggi', d));
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Solo testata']);
    expect(intestazioniDi(wb.getWorksheet('Solo testata') as ExcelJS.Worksheet)).toEqual(['Segnatura', 'Titolo']);
  });

  it('cartella con soli fogli vuoti: il risultato ha comunque «Dati» con le 28 intestazioni', async () => {
    const d = await costruisci([{ nome: 'Foglio1', righe: [] }, { nome: 'Foglio2', righe: [] }]);
    expect(await leggiTabella(d, 'f.xlsx')).toEqual([]);
    const wb = await rileggi(await scriviRisultato([], 'correggi', d));
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Dati']);
    const ws = wb.getWorksheet('Dati') as ExcelJS.Worksheet;
    expect(intestazioniDi(ws)).toEqual(INTESTAZIONI_NUOVO);
    expect(ws.getCell('A1').font?.bold).toBe(true);
    expect(ws.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 });
  });

  it('foglio con sole intestazioni: nessuna eccezione, «Dati» con le intestazioni', async () => {
    const t: Tabella = { ...tabella([]), numeriRiga: [] };
    const out = await scriviRisultato([elabora(t, regole, 'correggi')], 'correggi', await costruisci([]));
    const wb = await rileggi(out);
    const ws = wb.getWorksheet('Tab') as ExcelJS.Worksheet;
    expect(intestazioniDi(ws)).toEqual(INTESTAZIONI_NUOVO);
    expect(ws.rowCount).toBe(1);
  });

  it('workbook senza foglio Tab: leggiTabella [] e scriviRisultato copia i fogli con dati', async () => {
    const d = await costruisci([
      { nome: 'Soggettario', righe: [['Voce', 'N'], ['arte', 3], ['=x', null]] },
      { nome: 'Foglio2', righe: [] },
    ]);
    expect(await leggiTabella(d, 'f.xlsx')).toEqual([]);
    const wb = await rileggi(await scriviRisultato([], 'correggi', d));
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Soggettario']);
    const s = wb.getWorksheet('Soggettario') as ExcelJS.Worksheet;
    expect(s.getCell('A2').value).toBe('arte');
    expect(s.getCell('B2').value).toBe(3);
    expect(s.getCell('A3').value).toBe('=x');
    expect(s.getCell('A3').type).toBe(ExcelJS.ValueType.String);
  });
});

describe('più fogli', () => {
  it('Report unico con colonna foglio, fogli Tab con il proprio nome, altri fogli copiati', async () => {
    const a = foglioModena();
    const b = { ...foglioModena(), nome: 'Seconda' };
    const { wb, risultati } = await pipeline([a, b, { nome: 'Soggettario', righe: [['Voce'], ['arte']] }], 'correggi');
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Processi', 'Seconda', 'Report', 'Decisioni', 'Località', 'Riepilogo', 'Copertura', 'Istruzioni', 'Soggettario']);
    const rep = wb.getWorksheet('Report') as ExcelJS.Worksheet;
    expect(intestazioniDi(rep)).toEqual(['foglio', 'riga', 'segnatura', 'busta', 'fascicolo', 'campo', 'prima', 'dopo', 'regola', 'certezza', 'messaggio']);
    expect(rep.rowCount - 1).toBe(risultati.reduce((n, r) => n + r.applicati.length + r.daDecidere.filter((e) => applicabile(e) || segnalazione(e)).length, 0));
    const fogli = new Set<unknown>();
    rep.eachRow((row, n) => { if (n > 1) fogli.add(row.getCell(1).value); });
    expect([...fogli].sort()).toEqual(['Processi', 'Seconda']);
  });

  it('rielaborare un file già elaborato non moltiplica Copertura, Istruzioni e gli altri fogli riservati', async () => {
    const vecchi = ['Report', 'Decisioni', 'Località', 'Riepilogo', 'Copertura', 'Istruzioni'].map((nome) => ({ nome, righe: [['x'], ['y']] }));
    const { wb } = await pipeline([foglioModena(), ...vecchi, { nome: 'Soggettario', righe: [['Voce'], ['arte']] }], 'correggi');
    const nomi = wb.worksheets.map((w) => w.name);
    expect(nomi.filter((n) => n.includes('(dati)'))).toEqual([]);
    expect(nomi.filter((n) => n === 'Copertura')).toHaveLength(1);
    expect(nomi).toContain('Soggettario');
  });

  it('un foglio Tab che si chiama come un foglio riservato viene rinominato in modo deterministico', async () => {
    const a = { ...foglioModena(), nome: 'Report' };
    const b = { ...foglioModena(), nome: 'Decisioni' };
    const c = { ...foglioModena(), nome: 'Report (dati)' };
    const { wb } = await pipeline([a, b, c], 'correggi');
    const nomi = wb.worksheets.map((w) => w.name);
    expect(nomi.slice(0, 3)).toEqual(['Report (dati)', 'Decisioni (dati)', 'Report (dati) (2)']);
    expect(new Set(nomi.map((n) => n.toLowerCase())).size).toBe(nomi.length);
    expect(nomi).toContain('Report');
    expect(nomi.every((n) => n.length <= 31)).toBe(true);
    expect((wb.getWorksheet('Report') as ExcelJS.Worksheet).getCell('A1').value).toBe('foglio');
  });
});

describe('fogli di esiti', () => {
  const esito = (campo: 'titolo', prima: string, dopo: string | null, certezza: 'sicura' | 'probabile') =>
    ({ campo, prima, dopo, regola: 'r.x', certezza, messaggio: 'm\nm2', riga: 2, segnatura: 'b. 1', busta: 'b. 1', fascicolo: null });
  const mano = (): RisultatoElaborazione => ({
    tabella: tabella([riga({ segnatura: 'b. 1', titolo: 'x' })]),
    applicati: [esito('titolo', '=1+1', '=2+2', 'sicura')],
    daDecidere: [esito('titolo', '@a', '+b', 'probabile')],
    riepilogo: {},
      duplicate: [],
  });

  it('valori che sembrano formule restano testo in Report e Decisioni; a capo con wrapText', async () => {
    const wb = await rileggi(await scriviRisultato([mano()], 'correggi', await costruisci([])));
    const rep = wb.getWorksheet('Report') as ExcelJS.Worksheet;
    expect(rep.getCell('F2').value).toBe('=1+1');
    expect(rep.getCell('F2').type).toBe(ExcelJS.ValueType.String);
    expect(rep.getCell('G2').value).toBe('=2+2');
    expect(rep.getCell('G2').type).toBe(ExcelJS.ValueType.String);
    expect(rep.getCell('J2').alignment?.wrapText).toBe(true);
    const dd = wb.getWorksheet('Decisioni') as ExcelJS.Worksheet;
    expect(dd.getCell('E2').value).toBe('@a');
    expect(dd.getCell('F2').value).toBe('+b');
    expect(dd.getCell('F2').type).toBe(ExcelJS.ValueType.String);
  });

  it('la colonna riga dichiara di essere la riga originale; verifica: «dopo (proposto)»', async () => {
    const nota = (c: ExcelJS.Cell) => (typeof c.note === 'string' ? c.note : (c.note?.texts ?? []).map((p) => p.text).join(''));
    const c = await rileggi(await scriviRisultato([mano()], 'correggi', await costruisci([])));
    expect(nota(c.getWorksheet('Report')!.getCell('A1'))).toMatch(/ORIGINALE/);
    const v = await rileggi(await scriviRisultato([mano()], 'verifica', await costruisci([])));
    const rep = v.getWorksheet('Report') as ExcelJS.Worksheet;
    expect(intestazioniDi(rep)[6]).toBe('dopo (proposto)');
    expect(nota(rep.getCell('A1'))).toMatch(/ORIGINALE/);
    expect(nota(rep.getCell('A1'))).toMatch(/verifica/i);
  });

  it('testi oltre i limiti di Excel: cella e nota troncate con avviso', async () => {
    const lungo = 'a'.repeat(40000);
    const r = mano();
    r.tabella = tabella([riga({ segnatura: 'b. 1', titolo: lungo })]);
    r.applicati = [esito('titolo', lungo, 'b', 'sicura')];
    const wb = await rileggi(await scriviRisultato([r], 'correggi', await costruisci([])));
    const dati = wb.getWorksheet('Tab') as ExcelJS.Worksheet;
    const v = String(dati.getCell(2, 3).value);
    expect(v.length).toBeLessThanOrEqual(32767);
    expect(v.endsWith('[troncato]')).toBe(true);
    const n = dati.getCell(2, 3).note;
    expect((typeof n === 'string' ? n : (n?.texts ?? []).map((p) => p.text).join('')).length).toBeLessThanOrEqual(32000);
  });
});
