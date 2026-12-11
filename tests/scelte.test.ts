import { beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import ExcelJS from 'exceljs';
import { caricaRegoleDaCartella } from '../src/core/regole-node';
import type { Regole } from '../src/core/regole';
import { elabora } from '../src/core/motore';
import { raggruppaCasi } from '../src/core/casi';
import { SCELTE_VUOTE, scelteDelFoglio, unisciDecisioni, type ScelteArchivio } from '../src/core/decisioni';
import { leggiDecisioniXlsx } from '../src/io/decisioni-xlsx';
import { scriviRisultato } from '../src/io/xlsx';
import { riga, tabella } from './fixtures/tabelle';

let regole: Regole;
beforeAll(async () => {
  regole = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
});

const SOGG = 'Magia|Eresia'; // il motore lo riordina: Eresia|Magia
const t3 = () =>
  tabella([
    riga({ segnatura: 'X, b. 1, f. 1', soggettario: SOGG }),
    riga({ segnatura: 'X, b. 1, f. 2', soggettario: SOGG }),
    riga({ segnatura: 'X, b. 2, f. 1', soggettario: SOGG }),
  ]); // righe del foglio: 2, 4, 5

const valoreDi = (r: ReturnType<typeof elabora>) => r.tabella.righe.map((x) => x.soggettario);

describe('unisciDecisioni', () => {
  it('quella sopra vince, per campo e per valore, senza toccare le due di partenza', () => {
    const a = { lingua: { x: '1', y: '2' } };
    const b = { lingua: { y: '3' }, titolo: { z: '4' } };
    expect(unisciDecisioni(a, b)).toEqual({ lingua: { x: '1', y: '3' }, titolo: { z: '4' } });
    expect(a).toEqual({ lingua: { x: '1', y: '2' } });
  });
});

describe('scelte di un foglio nel motore', () => {
  it('senza scelte il motore riordina tutte le righe', () => {
    expect(valoreDi(elabora(t3(), regole, 'correggi'))).toEqual(['Eresia|Magia', 'Eresia|Magia', 'Eresia|Magia']);
  });

  it('una decisione sul valore vale per tutto il foglio, e sopra quella del progetto', () => {
    const r = elabora(t3(), regole, 'correggi', { valori: { soggettario: { [SOGG]: SOGG } }, fascicoli: [] });
    expect(valoreDi(r)).toEqual([SOGG, SOGG, SOGG]);
  });

  it('una scelta su un solo fascicolo non tocca gli altri: «mantieni» (forma originale)', () => {
    const r = elabora(t3(), regole, 'correggi', { valori: {}, fascicoli: [{ riga: 4, campo: 'soggettario', prima: SOGG, scelta: SOGG }] });
    expect(valoreDi(r)).toEqual(['Eresia|Magia', SOGG, 'Eresia|Magia']);
    expect([...r.applicati, ...r.daDecidere].filter((e) => e.riga === 4 && e.campo === 'soggettario')).toEqual([]);
  });

  it('una scelta su un solo fascicolo: forma scritta a mano, registrata come decisione di quel fascicolo', () => {
    const r = elabora(t3(), regole, 'correggi', { valori: {}, fascicoli: [{ riga: 5, campo: 'soggettario', prima: SOGG, scelta: 'Magia' }] });
    expect(valoreDi(r)).toEqual(['Eresia|Magia', 'Eresia|Magia', 'Magia']);
    const e = r.applicati.filter((x) => x.regola === 'decisione');
    expect(e.map((x) => [x.riga, x.busta, x.fascicolo])).toEqual([[5, 'b. 2', 'f. 1']]);
  });

  it('la scelta sul fascicolo vince su quella del foglio', () => {
    const r = elabora(t3(), regole, 'correggi', {
      valori: { soggettario: { [SOGG]: 'Magia' } },
      fascicoli: [{ riga: 2, campo: 'soggettario', prima: SOGG, scelta: SOGG }],
    });
    expect(valoreDi(r)).toEqual([SOGG, 'Magia', 'Magia']);
  });

  it('se il valore del fascicolo non è più quello della scelta, la scelta non fa nulla', () => {
    const r = elabora(t3(), regole, 'correggi', { valori: {}, fascicoli: [{ riga: 4, campo: 'soggettario', prima: 'Altro', scelta: 'Magia' }] });
    expect(valoreDi(r)).toEqual(['Eresia|Magia', 'Eresia|Magia', 'Eresia|Magia']);
  });

  it('SCELTE_VUOTE non cambia nulla', () => {
    expect(valoreDi(elabora(t3(), regole, 'correggi', SCELTE_VUOTE))).toEqual(['Eresia|Magia', 'Eresia|Magia', 'Eresia|Magia']);
  });
});

describe('scelteDelFoglio', () => {
  const s: ScelteArchivio = {
    comuni: { lingua: { a: 'comune', b: 'comune' } },
    perFoglio: { 'Foglio A': { lingua: { b: 'solo A' } } },
    fascicoli: { 'Foglio A': [{ riga: 3, campo: 'lingua', prima: 'q', scelta: 'r' }], 'Foglio B': [{ riga: 9, campo: 'lingua', prima: 'q', scelta: 's' }] },
  };
  it('unisce comuni e foglio, e prende solo i fascicoli di quel foglio', () => {
    expect(scelteDelFoglio(s, 'Foglio A')).toEqual({ valori: { lingua: { a: 'comune', b: 'solo A' } }, fascicoli: [{ riga: 3, campo: 'lingua', prima: 'q', scelta: 'r' }] });
    expect(scelteDelFoglio(s, 'Foglio C')).toEqual({ valori: { lingua: { a: 'comune', b: 'comune' } }, fascicoli: [] });
  });
});

describe('casi per foglio e per fascicolo', () => {
  const tab = (nome: string, segn: string[]) => ({ ...tabella(segn.map((s) => riga({ segnatura: s, luogoConservazione: 'Archivio di Stato di Modena' }))), nomeFoglio: nome });
  it('lo stesso caso in due fogli sono due casi, ognuno con i suoi fascicoli', () => {
    const r1 = elabora(tab('A', ['b. 1, f. 1', 'b. 1, f. 2']), regole, 'correggi');
    const r2 = elabora(tab('B', ['b. 7, f. 1']), regole, 'correggi');
    const { casi } = raggruppaCasi([r1, r2], 'correggi');
    const lc = casi.filter((c) => c.campo === 'luogoConservazione');
    expect(lc.map((c) => [c.foglio, c.celle, c.fascicoli.map((f) => [f.riga, f.busta, f.fascicolo])])).toEqual([
      ['A', 2, [[2, 'b. 1', 'f. 1'], [4, 'b. 1', 'f. 2']]],
      ['B', 1, [[2, 'b. 7', 'f. 1']]],
    ]);
  });
});

type Cella = string | number | null;
async function xlsxDecisioni(righe: Cella[][]): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Decisioni');
  righe.forEach((r, i) => r.forEach((v, c) => { if (v !== null) ws.getCell(i + 1, c + 1).value = v; }));
  return new Uint8Array((await wb.xlsx.writeBuffer()) as ArrayBuffer).buffer;
}
const T = ['foglio', 'riga', 'segnatura', 'campo', 'forma originale', 'proposta', 'predefinito', 'scelta', 'celle', 'regola', 'perché'];

describe('foglio «Decisioni»: foglio e riga', () => {
  it('scrive una riga per foglio e le colonne foglio e riga', async () => {
    const r1 = elabora({ ...t3(), nomeFoglio: 'A' }, regole, 'correggi');
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await scriviRisultato([r1], 'correggi', await xlsxDecisioni([T])));
    const ws = wb.getWorksheet('Decisioni') as ExcelJS.Worksheet;
    const intest = (ws.getRow(1).values as ExcelJS.CellValue[]).slice(1).map(String);
    expect(intest.slice(0, 4)).toEqual(['foglio', 'riga', 'segnatura', 'campo']);
  });

  it('la scelta con foglio vale per quel foglio, senza foglio per tutti, con riga per un solo fascicolo', async () => {
    const lette = await leggiDecisioniXlsx(await xlsxDecisioni([
      T,
      ['A', null, null, 'lingua', 'Ital.', 'Italiano', 'applicata', 'italiano', 3, 'x', 'm'],
      [null, null, null, 'lingua', 'Lat.', 'Latino', 'applicata', 'applica', 2, 'x', 'm'],
      ['A', 4, 'b. 1, f. 2', 'soggettario', 'Magia|Eresia', null, 'applicata', 'mantieni', 1, 'x', 'm'],
    ]));
    expect(lette.scelte).toEqual({
      comuni: { lingua: { 'Lat.': 'Latino' } },
      perFoglio: { A: { lingua: { 'Ital.': 'italiano' } } },
      fascicoli: { A: [{ riga: 4, campo: 'soggettario', prima: 'Magia|Eresia', scelta: 'Magia|Eresia' }] },
    });
  });

  it('una riga ripetuta con scelte diverse è un errore che dice quale', async () => {
    await expect(leggiDecisioniXlsx(await xlsxDecisioni([
      T,
      ['A', null, null, 'lingua', 'Ital.', null, null, 'x', 1, 'r', 'm'],
      ['A', null, null, 'lingua', 'Ital.', null, null, 'y', 1, 'r', 'm'],
    ]))).rejects.toThrow(/righe 2 e 3/);
  });

  it('la stessa forma in due fogli diversi non è un conflitto', async () => {
    const lette = await leggiDecisioniXlsx(await xlsxDecisioni([
      T,
      ['A', null, null, 'lingua', 'Ital.', null, null, 'x', 1, 'r', 'm'],
      ['B', null, null, 'lingua', 'Ital.', null, null, 'y', 1, 'r', 'm'],
    ]));
    expect(lette.scelte.perFoglio).toEqual({ A: { lingua: { 'Ital.': 'x' } }, B: { lingua: { 'Ital.': 'y' } } });
  });

  it('il vecchio formato, senza foglio e riga, vale per tutti i fogli', async () => {
    const vecchio = ['campo', 'forma originale', 'proposta', 'predefinito', 'scelta', 'celle', 'regola', 'perché'];
    const lette = await leggiDecisioniXlsx(await xlsxDecisioni([vecchio, ['lingua', 'Ital.', null, null, 'italiano', 1, 'r', 'm']]));
    expect(lette.scelte.comuni).toEqual({ lingua: { 'Ital.': 'italiano' } });
    expect(lette.scelte.perFoglio).toEqual({});
  });

  it('una riga che non è un numero intero positivo è un errore', async () => {
    await expect(leggiDecisioniXlsx(await xlsxDecisioni([
      T, ['A', 'quattro', null, 'lingua', 'Ital.', null, null, 'x', 1, 'r', 'm'],
    ]))).rejects.toThrow(/riga/i);
  });

  it('le scelte in uso restano nel file scritto e si rileggono uguali', async () => {
    const scelte: ScelteArchivio = {
      comuni: {},
      perFoglio: { A: { soggettario: { Zeta: 'Zeta' } } },
      fascicoli: { A: [{ riga: 4, campo: 'soggettario', prima: SOGG, scelta: SOGG }] },
    };
    const r1 = elabora({ ...t3(), nomeFoglio: 'A' }, regole, 'correggi', scelteDelFoglio(scelte, 'A'));
    const buf = await scriviRisultato([r1], 'correggi', await xlsxDecisioni([T]), { scelte });
    const lette = await leggiDecisioniXlsx(buf);
    expect(lette.scelte).toEqual(scelte);
  });
});

describe('segnalibro nel file', () => {
  it('si scrive nel foglio «Revisione» e si rilegge; senza segnalibro il foglio non c’è', async () => {
    const { scriviRisultato, apri } = await import('../src/io/xlsx');
    const { leggiDecisioniXlsx } = await import('../src/io/decisioni-xlsx');
    const { elabora } = await import('../src/core/motore');
    const { caricaRegoleDaCartella } = await import('../src/core/regole-node');
    const { riga, tabella } = await import('./fixtures/tabelle');
    const ExcelJS = (await import('exceljs')).default;
    const regole = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
    const vuoto = async () => {
      const wb = new ExcelJS.Workbook();
      wb.addWorksheet('Tab').addRow(['Segnatura']);
      return new Uint8Array((await wb.xlsx.writeBuffer()) as ArrayBuffer).buffer;
    };
    const r = elabora(tabella([riga({ segnatura: 'b. 1, f. 2' })]), regole, 'correggi');
    const senza = await scriviRisultato([r], 'correggi', await vuoto());
    expect((await apri(senza)).getWorksheet('Revisione')).toBeUndefined();
    expect((await leggiDecisioniXlsx(senza)).segnalibro).toBeNull();
    const con = await scriviRisultato([r], 'correggi', await vuoto(), { segnalibro: { foglio: 'Tab', riga: 2, segnatura: 'b. 1, f. 2' } });
    expect((await leggiDecisioniXlsx(con)).segnalibro).toEqual({ foglio: 'Tab', riga: 2, segnatura: 'b. 1, f. 2' });
  });
});
