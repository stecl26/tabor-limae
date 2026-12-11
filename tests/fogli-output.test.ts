import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import ExcelJS from 'exceljs';
import { caricaRegoleDaCartella } from '../src/core/regole-node';
import type { Regole } from '../src/core/regole';
import { caricaAnagrafe } from '../src/core/anagrafe';
import { elabora } from '../src/core/motore';
import { scriviRisultato } from '../src/io/xlsx';
import { riga, tabella } from './fixtures/tabelle';

let regole: Regole;
beforeAll(async () => {
  regole = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
});
const anagrafe = caricaAnagrafe(readFileSync(resolve(__dirname, 'fixtures/anagrafe-prova.json'), 'utf8'));
async function originale(): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  wb.addWorksheet('Tab').addRow(['Segnatura']);
  return new Uint8Array((await wb.xlsx.writeBuffer()) as ArrayBuffer).buffer;
}

async function prova(righe: Parameters<typeof riga>[0][], modalita: 'correggi' | 'verifica' = 'correggi', opzioni = {}) {
  const r = elabora(tabella(righe.map((v) => riga(v))), regole, modalita);
  const buf = await scriviRisultato([r], modalita, await originale(), { anagrafe, ...opzioni });
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  return wb;
}
const righeDi = (ws: ExcelJS.Worksheet) => {
  const out: Record<string, unknown>[] = [];
  const nomi = (ws.getRow(1).values as unknown[]).slice(1).map(String);
  ws.eachRow((row, n) => {
    if (n === 1) return;
    out.push(Object.fromEntries(nomi.map((c, i) => [c, row.getCell(i + 1).value])));
  });
  return out;
};

describe('fogli di output', () => {
  it('contiene Decisioni, Località, Riepilogo e Istruzioni, e non più «Da decidere»', async () => {
    const wb = await prova([{ segnatura: 'a', estremoRemoto: 'XVII sec.' }]);
    const nomi = wb.worksheets.map((w) => w.name);
    expect(nomi).toEqual(expect.arrayContaining(['Decisioni', 'Località', 'Riepilogo', 'Istruzioni']));
    expect(nomi).toContain('Report'); // registro di ciò che è stato cambiato
    expect(nomi).not.toContain('Da decidere');
  });

  it('Decisioni ha una riga per caso distinto con il numero di celle e il predefinito', async () => {
    const wb = await prova([{ segnatura: 'a', estremoRemoto: 'XVII sec.' }, { segnatura: 'b', estremoRemoto: 'XVII sec.' }]);
    const d = righeDi(wb.getWorksheet('Decisioni') as ExcelJS.Worksheet);
    expect(d).toHaveLength(1);
    expect(d[0]).toMatchObject({ campo: 'estremoRemoto', 'forma originale': 'XVII sec.', proposta: 'sec. XVII', predefinito: 'applicata', celle: 2 });
    expect(d[0]?.['scelta']).toBeNull();
  });

  it('in «verifica» la proposta risulta non applicata; l\'intervallo con il recente vuoto si applica in «correggi»', async () => {
    const v = righeDi((await prova([{ segnatura: 'a', estremoRemoto: 'XVII sec.' }], 'verifica')).getWorksheet('Decisioni') as ExcelJS.Worksheet);
    expect(v[0]?.['predefinito']).toBe('non applicata');
    const c = righeDi((await prova([{ segnatura: 'a', estremoRemoto: '1644-1650' }])).getWorksheet('Decisioni') as ExcelJS.Worksheet);
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ proposta: '1644', predefinito: 'applicata' });
    const k = righeDi((await prova([{ segnatura: 'a', estremoRemoto: '1644-1650', estremoRecente: '1700' }])).getWorksheet('Decisioni') as ExcelJS.Worksheet);
    expect(k[0]).toMatchObject({ proposta: '1644', predefinito: 'non applicata' });
  });

  it('la cella cambiata da una probabile è evidenziata e la nota riporta il valore di prima', async () => {
    const wb = await prova([{ segnatura: 'a', estremoRemoto: 'XVII sec.' }]);
    const cella = (wb.worksheets[0] as ExcelJS.Worksheet).getCell(2, 4);
    expect(cella.value).toBe('sec. XVII');
    expect(String(JSON.stringify(cella.note))).toContain('XVII sec.');
  });

  it('un luogo sconosciuto non è in Decisioni ma in Località «da aggiungere» e nel Riepilogo', async () => {
    const wb = await prova([{ segnatura: 'a', luoghiCitati: 'Atlantide' }]);
    expect(righeDi(wb.getWorksheet('Decisioni') as ExcelJS.Worksheet)).toEqual([]);
    const l = righeDi(wb.getWorksheet('Località') as ExcelJS.Worksheet);
    expect(l).toEqual([{ luogo: 'Atlantide', fascicoli: 1, latitudine: null, longitudine: null, stato: 'da aggiungere', nota: null }]);
    const testo = JSON.stringify(righeDi(wb.getWorksheet('Riepilogo') as ExcelJS.Worksheet));
    expect(testo).toContain('Luoghi non in anagrafe');
  });

  it('il Riepilogo dà i casi aperti in tutto: la somma di quelli decisi in automatico e di quelli da decidere', async () => {
    const wb = await prova([{ segnatura: 'a', persone: "d'Africa, Ascia", estremoRemoto: 'n.d.' }]);
    const voci = righeDi(wb.getWorksheet('Riepilogo') as ExcelJS.Worksheet) as { voce: string; valore: number }[];
    const n = (inizio: string) => voci.find((v) => v.voce.startsWith(inizio))!.valore;
    expect(n('Casi aperti in tutto')).toBeGreaterThan(0);
    expect(n('Casi aperti in tutto')).toBe(n('Casi decisi in automatico') + n('Casi da decidere'));
  });

  it('Località ha latitudine e longitudine numeriche e il menu a tendina sullo stato', async () => {
    const wb = await prova([{ segnatura: 'a', luoghiCitati: 'Liège' }]);
    const ws = wb.getWorksheet('Località') as ExcelJS.Worksheet;
    expect(ws.getCell(2, 3).value).toBe(50.6326);
    expect(ws.getCell(2, 4).value).toBe(5.5797);
    expect(ws.getCell(2, 5).dataValidation?.type).toBe('list');
  });

  it('le decisioni in uso restano nel foglio, già compilate, anche se non servono in questo file', async () => {
    const wb = await prova([{ segnatura: 'a' }], 'correggi', { decisioni: { lingua: { 'Ital.': 'Italiano' } } });
    const d = righeDi(wb.getWorksheet('Decisioni') as ExcelJS.Worksheet);
    expect(d).toEqual([expect.objectContaining({ campo: 'lingua', 'forma originale': 'Ital.', scelta: 'Italiano', predefinito: 'decisa', celle: 0 })]);
  });

  it('il Riepilogo elenca le scelte sostituite dall\'anagrafe', async () => {
    const wb = await prova([{ segnatura: 'a' }], 'correggi', { corrette: [{ campo: 'luoghiCitati', prima: 'Liegi (Leodien)', scelta: 'Liege', forma: 'Liège' }] });
    const testo = JSON.stringify(righeDi(wb.getWorksheet('Riepilogo') as ExcelJS.Worksheet));
    expect(testo).toContain('Liege');
    expect(testo).toContain('Liège');
  });

  it('i fogli di dati e le colonne non mappate restano', async () => {
    const wb = await prova([{ segnatura: 'a' }]);
    expect(wb.worksheets[0]?.name).toBe('Tab');
  });
});

describe('foglio «Copertura»', () => {
  it('c’è, con la riga in testa e una riga per campo; il Riepilogo la richiama', async () => {
    const wb = await prova([{ segnatura: 'Archivio, b. 1, f. 1', titolo: 'T', luogoProduzione: 'modena' }]);
    const ws = wb.getWorksheet('Copertura');
    expect(ws).toBeDefined();
    expect(String(ws?.getCell(1, 1).value)).toBe('Campi senza alcun controllo: 2');
    expect(ws?.rowCount).toBe(3 + 28);
    const riep = wb.getWorksheet('Riepilogo');
    const voci: string[] = [];
    riep?.eachRow((r) => voci.push(String(r.getCell(1).value)));
    expect(voci.some((v) => v.startsWith('Campi senza alcun controllo'))).toBe(true);
  });
});

describe('foglio «Previsione»', () => {
  const previsione = (): import('../src/core/previsione').Previsione => ({
    data: '2026-12-07',
    archivio: 'Modena, Archivio di Stato',
    schede: { totale: 3, giaPresenti: 1, nuove: 1, senzaChiave: 1 },
    avvisi: [],
    entita: (['persona', 'luogo', 'organizzazione', 'soggettario', 'evento'] as const).map((tipo) => ({
      tipo,
      campi: tipo === 'persona' ? ['persone' as const] : [],
      attendibilita: { livello: 'non-verificata' as const, nota: 'prova' },
      distinte: tipo === 'persona' ? 2 : 0,
      classi: { identico: tipo === 'persona' ? 1 : 0, 'uguale-a-meno-di': 0, simile: 0, nuovo: tipo === 'persona' ? 1 : 0 },
      nuove: tipo === 'persona'
        ? [{ voce: 'Bianchi, Luigi ', schede: 2, campi: ['persone' as const], riconciliazione: { classe: 'nuovo' as const, trovate: [], ambigua: false } }]
        : [],
      simili: [],
      rischioDoppione: [],
      ugualiAMenoDi: [],
      ambigue: [],
    })),
  });
  const conPrevisione = async (opzioni: object = { previsioni: [{ nomeFoglio: 'Tab', previsione: previsione() }] }) => prova([{ segnatura: 'a' }], 'correggi', opzioni);

  it('c\'è dopo «Copertura» e prima di «Istruzioni», con la riga fissa e la data', async () => {
    const wb = await conPrevisione();
    const nomi = wb.worksheets.map((w) => w.name);
    expect(nomi.indexOf('Previsione')).toBe(nomi.indexOf('Copertura') + 1);
    expect(nomi.indexOf('Istruzioni')).toBeGreaterThan(nomi.indexOf('Previsione'));
    const ws = wb.getWorksheet('Previsione') as ExcelJS.Worksheet;
    expect(String(ws.getCell(1, 1).value)).toBe('Previsione rispetto al portale del 2026-12-07: non è una garanzia sull’esito dell’import.');
    const testo = JSON.stringify(ws.getSheetValues());
    expect(testo).toContain('Modena, Archivio di Stato');
    expect(testo).toContain('non-verificata');
  });
  it('elenca le voci nuove tra virgolette, così gli spazi ai bordi si vedono', async () => {
    const wb = await conPrevisione();
    expect(JSON.stringify((wb.getWorksheet('Previsione') as ExcelJS.Worksheet).getSheetValues())).toContain('«Bianchi, Luigi »');
  });
  it('senza previsioni il foglio non c\'è', async () => {
    const wb = await conPrevisione({});
    expect(wb.getWorksheet('Previsione')).toBeUndefined();
  });
});
