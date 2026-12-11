import { beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import ExcelJS from 'exceljs';
import { caricaRegoleDaCartella } from '../src/core/regole-node';
import type { Regole } from '../src/core/regole';
import { elabora } from '../src/core/motore';
import { scelteDelFoglio } from '../src/core/decisioni';
import { leggiDecisioniXlsx } from '../src/io/decisioni-xlsx';
import { scriviRisultato } from '../src/io/xlsx';
import { riga, tabella } from './fixtures/tabelle';

let regole: Regole;
beforeAll(async () => {
  regole = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
});

type Cella = string | number | null;
async function foglio(decisioni: Cella[][] | null, localita: Cella[][] | null = null): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  const scrivi = (nome: string, righe: Cella[][]) => {
    const ws = wb.addWorksheet(nome);
    righe.forEach((r, i) => r.forEach((v, c) => { if (v !== null) ws.getCell(i + 1, c + 1).value = v; }));
  };
  if (decisioni) scrivi('Decisioni', decisioni);
  if (localita) scrivi('Località', localita);
  return new Uint8Array((await wb.xlsx.writeBuffer()) as ArrayBuffer).buffer;
}
const TD = ['campo', 'forma originale', 'proposta', 'predefinito', 'scelta', 'celle', 'regola', 'perché'];
const dec = (...righe: Cella[][]) => foglio([TD, ...righe]);
const TL = ['luogo', 'fascicoli', 'latitudine', 'longitudine', 'stato', 'nota'];

describe('leggiDecisioniXlsx: Decisioni', () => {
  it('scelta vuota non produce decisioni', async () => {
    const r = await leggiDecisioniXlsx(await dec(['lingua', 'Ital.', 'Italiano', 'applicata', null, 3, 'x', 'm']));
    expect(r.scelte.comuni).toEqual({});
  });
  it('scelta con un testo produce campo → {originale: scelta}', async () => {
    const r = await leggiDecisioniXlsx(await dec(['lingua', 'Ital.', 'Italiano', 'applicata', 'italiano', 3, 'x', 'm']));
    expect(r.scelte.comuni).toEqual({ lingua: { 'Ital.': 'italiano' } });
  });
  it('«applica» usa la proposta e «mantieni» tiene la forma originale', async () => {
    const r = await leggiDecisioniXlsx(await dec(
      ['lingua', 'Ital.', 'Italiano', 'non applicata', 'applica', 3, 'x', 'm'],
      ['lingua', 'Lat.', 'Latino', 'applicata', 'Mantieni ', 1, 'x', 'm'],
    ));
    expect(r.scelte.comuni).toEqual({ lingua: { 'Ital.': 'Italiano', 'Lat.': 'Lat.' } });
  });
  it('«applica» senza proposta è un errore che nomina la riga', async () => {
    await expect(leggiDecisioniXlsx(await dec(['lingua', 'Ital.', null, 'decisa', 'applica', 0, 'x', 'm']))).rejects.toThrow(/riga 2/);
  });
  it('un campo che non esiste è un errore che nomina riga e campo', async () => {
    await expect(leggiDecisioniXlsx(await dec(['inventato', 'a', 'b', 'applicata', 'c', 1, 'x', 'm']))).rejects.toThrow(/riga 2.*inventato/);
  });
  it('due righe per lo stesso caso con scelte diverse sono un errore; uguali no', async () => {
    const a: Cella[] = ['lingua', 'Ital.', 'Italiano', 'applicata', 'x', 1, 'r', 'm'];
    await expect(leggiDecisioniXlsx(await dec(a, [...a.slice(0, 4), 'y', ...a.slice(5)]))).rejects.toThrow(/righe 2 e 3/);
    expect((await leggiDecisioniXlsx(await dec(a, a))).scelte.comuni).toEqual({ lingua: { 'Ital.': 'x' } });
  });
  it('intestazioni ritoccate: errore che dice quali mancano', async () => {
    await expect(leggiDecisioniXlsx(await foglio([['campo', 'forma', 'scelta'], ['lingua', 'a', 'b']]))).rejects.toThrow(/forma originale/);
  });
  it('righe vuote in mezzo e celle numeriche non rompono la lettura', async () => {
    const r = await leggiDecisioniXlsx(await dec([null], ['numerazione', 'XVII', null, 'x', 17, 1, 'r', 'm']));
    expect(r.scelte.comuni).toEqual({ numerazione: { XVII: '17' } });
  });
  it('un file senza i fogli attesi è un errore comprensibile', async () => {
    await expect(leggiDecisioniXlsx(await foglio(null))).rejects.toThrow(/Decisioni.*Località/);
  });
});

describe('leggiDecisioniXlsx: Località', () => {
  const loc = async (...righe: Cella[][]) => (await leggiDecisioniXlsx(await foglio(null, [TL, ...righe]))).manuali;
  it('«in anagrafe» e stato vuoto non producono nulla', async () => {
    expect(await loc(['Liège', 2, 50.6, 5.5, 'in anagrafe'], ['Roma', 1, null, null, null])).toEqual({});
  });
  it('un file delle versioni precedenti, con «schede» al posto di «fascicoli», si legge ancora', async () => {
    const vecchio = ['luogo', 'schede', 'latitudine', 'longitudine', 'stato', 'nota'];
    const m = (await leggiDecisioniXlsx(await foglio(null, [vecchio, ['Atlantide', 1, 36.5, -25.1, 'verificato']]))).manuali;
    expect(m).toEqual({ Atlantide: { stato: 'verificato', lat: 36.5, lon: -25.1 } });
  });
  it('«verificato» con coordinate, anche con la virgola e gli spazi', async () => {
    const m = await loc(['Atlantide', 1, '36,5', ' -25.1 ', 'Verificato']);
    expect(m).toEqual({ Atlantide: { stato: 'verificato', lat: 36.5, lon: -25.1 } });
  });
  it('«da aggiungere» e «cancella» si ricordano', async () => {
    expect(await loc(['A', 1, null, null, 'da aggiungere'], ['B', 1, null, null, 'cancella'])).toEqual({
      A: { stato: 'da aggiungere' }, B: { stato: 'cancella' },
    });
  });
  it('coordinate non numeriche o fuori dal mondo: errore con riga e luogo', async () => {
    await expect(loc(['Atlantide', 1, 'nord', 5, 'verificato'])).rejects.toThrow(/riga 2.*Atlantide/);
    await expect(loc(['Atlantide', 1, 95, 5, 'verificato'])).rejects.toThrow(/riga 2/);
  });
  it('una sola coordinata: errore', async () => {
    await expect(loc(['Atlantide', 1, 36.5, null, 'verificato'])).rejects.toThrow(/entrambe/);
  });
  it('stato sconosciuto: errore con il numero di riga e gli stati ammessi', async () => {
    await expect(loc(['Atlantide', 1, null, null, 'forse'])).rejects.toThrow(/riga 2.*verificato/);
  });
});

describe('giro completo', () => {
  it('ribaltare una probabile fa tornare l\'originale', async () => {
    const t = tabella([riga({ segnatura: 'a', estremoRemoto: 'XVII sec.' })]);
    const originale = new ExcelJS.Workbook();
    originale.addWorksheet('Tab').addRow(['Segnatura']);
    const orig = new Uint8Array((await originale.xlsx.writeBuffer()) as ArrayBuffer).buffer;
    const uno = elabora(t, regole, 'correggi');
    expect(uno.tabella.righe[0]?.estremoRemoto).toBe('sec. XVII');
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await scriviRisultato([uno], 'correggi', orig));
    const ws = wb.getWorksheet('Decisioni') as ExcelJS.Worksheet;
    ws.getCell(2, 8).value = 'mantieni';
    const compilato = new Uint8Array((await wb.xlsx.writeBuffer()) as ArrayBuffer).buffer;
    const { scelte } = await leggiDecisioniXlsx(compilato);
    expect(scelte).toEqual({ comuni: {}, perFoglio: { Tab: { estremoRemoto: { 'XVII sec.': 'XVII sec.' } } }, fascicoli: {} });
    const due = elabora(t, regole, 'correggi', scelteDelFoglio(scelte, 'Tab'));
    expect(due.tabella.righe[0]?.estremoRemoto).toBe('XVII sec.');
    // e la decisione resta nel foglio del giro successivo
    const wb2 = new ExcelJS.Workbook();
    await wb2.xlsx.load(await scriviRisultato([due], 'correggi', orig, { scelte }));
    const d = wb2.getWorksheet('Decisioni') as ExcelJS.Worksheet;
    expect(d.getCell(2, 7).value).toBe('decisa');
    expect(d.getCell(2, 8).value).toBe('XVII sec.');
  });
});

describe('scelta già presa su un valore con spazi attorno', () => {
  it('«mantieni» su «21» vale anche per la cella « 21»: la proposta non torna come caso da decidere', () => {
    const scelte = { comuni: {}, perFoglio: { Tab: { larghezza: { '21': '21' } } }, fascicoli: {} };
    const casi = (v: string) => elabora(tabella([riga({ segnatura: 'a', larghezza: v })]), regole, 'correggi', scelteDelFoglio(scelte, 'Tab'))
      .daDecidere.filter((e) => e.campo === 'larghezza');
    expect(casi('21')).toEqual([]);
    expect(casi(' 21')).toEqual([]);
  });
});
