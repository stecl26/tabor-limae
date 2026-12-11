import { beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { caricaRegoleDaCartella } from '../src/core/regole-node';
import type { Regole } from '../src/core/regole';
import { elabora } from '../src/core/motore';
import { apri, scriviPulito } from '../src/io/xlsx';
import { riga, tabella } from './fixtures/tabelle';

let regole: Regole;
beforeAll(async () => {
  regole = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
});

describe('file pulito per Arianna', () => {
  it('un solo foglio, intestazione verde, righe alternate, colonne adattate, nessuna nota', async () => {
    const t = tabella([riga({ segnatura: 'b. 1, f. 1', titolo: 'Un titolo piuttosto lungo per il primo fascicolo' }), riga({ segnatura: 'b. 1, f. 2' }), riga({ segnatura: 'b. 1, f. 3' })]);
    const buf = await scriviPulito([elabora(t, regole, 'correggi')]);
    const letto = await apri(buf);
    expect(letto.worksheets).toHaveLength(1);
    const ws = letto.worksheets[0]!;
    expect((ws.getRow(1).getCell(1).fill as { fgColor?: { argb?: string } }).fgColor?.argb).toBe('FF00FF00');
    // righe: 2 chiara? la 3 (seconda riga di dati) è a fascia, la 2 e la 4 no
    const argb = (n: number) => (ws.getRow(n).getCell(1).fill as { fgColor?: { argb?: string } } | undefined)?.fgColor?.argb;
    expect(argb(2)).toBe('FFF2F2F2');
    expect(argb(3)).toBeUndefined();
    expect(argb(4)).toBe('FFF2F2F2');
    // nessuna colonna collassata, nemmeno le vuote; nessuna nota
    for (let c = 1; c <= 28; c++) expect(ws.getColumn(c).width ?? 0).toBeGreaterThanOrEqual(12);
    ws.eachRow((r) => r.eachCell((cella) => expect(cella.note).toBeUndefined()));
  });

  it('a richiesta evidenzia le celle corrette in giallo con la nota; il file pulito no', async () => {
    const t = tabella([riga({ segnatura: 'b. 1, f. 1', soggettario: 'Eresia|Amminisrazione' })]);
    const r = elabora(t, regole, 'correggi');
    const cambiate = [...r.applicati, ...r.daDecidere].filter((e) => e.dopo !== null);
    const conta = async (evid: boolean) => {
      const ws = (await apri(await scriviPulito([r], evid))).worksheets[0]!;
      let gialle = 0;
      ws.eachRow((row) => row.eachCell((c) => { if ((c.fill as { fgColor?: { argb?: string } } | undefined)?.fgColor?.argb === 'FFFFF2CC' && c.note) gialle++; }));
      return gialle;
    };
    expect(await conta(false)).toBe(0);
    expect(cambiate.length).toBeGreaterThan(0);
    expect(await conta(true)).toBeGreaterThan(0);
  });
});
