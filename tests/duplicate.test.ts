import { beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { caricaRegoleDaCartella } from '../src/core/regole-node';
import type { Regole } from '../src/core/regole';
import { elabora } from '../src/core/motore';
import { messaggioDuplicate, trovaSegnatureRipetute } from '../src/core/segnatura';
import { scriviRisultato } from '../src/io/xlsx';
import { elaboraDati } from '../src/ui/elabora-diretto';
import { apri, INTESTAZIONI_UFFICIALI } from '../src/io/xlsx';
import ExcelJS from 'exceljs';
import { riga, tabella } from './fixtures/tabelle';

let regole: Regole;
beforeAll(async () => {
  regole = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
});

const seg = (...s: string[]) => s.map((x) => ({ segnatura: x }));

describe('trovaSegnatureRipetute', () => {
  it('nessuna ripetizione: nessun gruppo', () => {
    expect(trovaSegnatureRipetute(seg('b. 1', 'b. 2'), [2, 3])).toEqual([]);
  });

  it('raggruppa le righe con la stessa segnatura, nell’ordine della prima comparsa', () => {
    const g = trovaSegnatureRipetute(seg('b. 2', 'b. 1', 'b. 2', 'b. 3', 'b. 1', 'b. 2'), [2, 3, 4, 5, 6, 8]);
    expect(g).toEqual([
      { segnatura: 'b. 2', righe: [2, 4, 8] },
      { segnatura: 'b. 1', righe: [3, 6] },
    ]);
  });

  it('spazi e maiuscole non distinguono; il gruppo porta la forma della prima riga', () => {
    expect(trovaSegnatureRipetute(seg('b. 6', 'B.  6 ', 'b. 6'), [2, 3, 4])).toEqual([{ segnatura: 'b. 6', righe: [2, 3, 4] }]);
  });

  it('le segnature vuote non contano come ripetute', () => {
    expect(trovaSegnatureRipetute(seg('', '  ', 'b. 1'), [2, 3, 4])).toEqual([]);
  });
});

describe('messaggioDuplicate', () => {
  it('dice quanti fascicoli, due o tre esempi, che cosa fare e che la segnatura non viene toccata', () => {
    const m = messaggioDuplicate([{ segnatura: 'b. 6', righe: [3, 4, 7, 9] }, { segnatura: 'b. 7', righe: [5, 6] }], 47);
    expect(m).toMatch(/6 fascicoli su 47/);
    expect(m).toMatch(/righe 3, 4, 7 e un’altra/);
    expect(m).toMatch(/«b\. 6»/);
    expect(m).toMatch(/Verificare se la segnatura è completa/);
    expect(m).toMatch(/segnalarlo all’invio del file/);
    expect(m).toMatch(/non modifica mai la segnatura/);
  });
  it('con un solo fascicolo ripetuto usa il singolare corretto', () => {
    expect(messaggioDuplicate([{ segnatura: 'b. 6', righe: [3, 4] }], 10)).toMatch(/2 fascicoli su 10/);
  });
});

describe('nel motore e nel file', () => {
  const t = () => tabella([riga({ segnatura: 'X, b. 6' }), riga({ segnatura: 'X, b. 6' }), riga({ segnatura: 'X, b. 7' })]); // righe 2, 4, 5

  it('il risultato elenca i gruppi e il foglio ha l’avviso', () => {
    const r = elabora(t(), regole, 'correggi');
    expect(r.duplicate).toEqual([{ segnatura: 'X, b. 6', righe: [2, 4] }]);
    expect(r.tabella.avvisi.some((a) => /2 fascicoli su 3 hanno una segnatura che compare più volte/.test(a))).toBe(true);
  });

  it('senza ripetizioni nessun gruppo e nessun avviso', () => {
    const r = elabora(tabella([riga({ segnatura: 'b. 1' }), riga({ segnatura: 'b. 2' })]), regole, 'correggi');
    expect(r.duplicate).toEqual([]);
    expect(r.tabella.avvisi).toEqual([]);
  });

  it('il file ha il foglio «Da segnalare all’invio» solo se servono', async () => {
    const con = await scriviRisultato([elabora(t(), regole, 'correggi')], 'correggi', await vuoto());
    const wb = await apri(con);
    const ws = wb.getWorksheet('Da segnalare all’invio');
    expect(ws).toBeDefined();
    const intest = (ws!.getRow(1).values as unknown[]).slice(1);
    expect(intest).toEqual(['foglio', 'segnatura', 'righe', 'fascicoli', 'messaggio']);
    expect(ws!.getCell(2, 2).value).toBe('X, b. 6');
    expect(ws!.getCell(2, 3).value).toBe('2, 4');
    expect(ws!.getCell(2, 4).value).toBe(2);
    const senza = await scriviRisultato([elabora(tabella([riga({ segnatura: 'a' })]), regole, 'correggi')], 'correggi', await vuoto());
    expect((await apri(senza)).getWorksheet('Da segnalare all’invio')).toBeUndefined();
  });

  it('il Riepilogo conta le segnature ripetute', async () => {
    const wb = await apri(await scriviRisultato([elabora(t(), regole, 'correggi')], 'correggi', await vuoto()));
    const ws = wb.getWorksheet('Riepilogo')!;
    const voci = new Map<string, unknown>();
    ws.eachRow((r) => voci.set(String(r.getCell(1).value), r.getCell(2).value));
    expect([...voci.keys()].some((k) => /Segnature ripetute/.test(k))).toBe(true);
  });

  it('la pagina riceve l’avviso tra gli avvisi del foglio', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Tab');
    ws.addRow(INTESTAZIONI_UFFICIALI);
    for (const sg of ['b. 6', 'b. 6', 'b. 7']) ws.addRow([sg]);
    const dati = new Uint8Array((await wb.xlsx.writeBuffer()) as ArrayBuffer).buffer;
    const e = await elaboraDati(dati, 'prova.xlsx', 'correggi');
    expect(e.fogli[0]?.avvisi.some((x) => /2 fascicoli su 3 hanno una segnatura che compare più volte/.test(x))).toBe(true);
    expect(e.fogli[0]?.segnatureRipetute).toEqual({ gruppi: 1, fascicoli: 2 });
  });
});

async function vuoto(): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  wb.addWorksheet('Tab').addRow(['Segnatura']);
  return new Uint8Array((await wb.xlsx.writeBuffer()) as ArrayBuffer).buffer;
}
