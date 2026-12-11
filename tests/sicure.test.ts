import { beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { caricaRegoleDaCartella } from '../src/core/regole-node';
import type { Regole } from '../src/core/regole';
import { elabora } from '../src/core/motore';
import { MAX_COPPIE, riassumiSicure } from '../src/ui/sicure';
import { riga, tabella } from './fixtures/tabelle';

let regole: Regole;
beforeAll(async () => {
  regole = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
});
const el = (righe: ReturnType<typeof riga>[]) => [elabora(tabella(righe), regole, 'correggi')];

describe('riassunto delle correzioni sicure', () => {
  it('raggruppa per regola e campo, con le coppie più frequenti prima', () => {
    const r = riassumiSicure(el([
      ...[1, 2, 3].map((n) => riga({ segnatura: `b. 1, f. ${n}`, titolo: ' A  b ' })),
      ...[4, 5].map((n) => riga({ segnatura: `b. 1, f. ${n}`, titolo: 'C  d' })),
    ]));
    const g = r.sicure.find((s) => s.campo === 'titolo' && s.coppie.some((c) => c.prima === ' A  b '))!;
    expect(g.foglio).toBe('Tab');
    expect(g.celle).toBe(5);
    expect(g.fascicoli).toBe(5);
    expect(g.coppie[0]).toEqual({ prima: ' A  b ', dopo: 'A b', celle: 3 });
    expect(g.omesse).toBe(0);
  });

  it('conta le celle per busta, nell’ordine di comparsa', () => {
    const r = riassumiSicure(el([
      ...[1, 2, 3].map((n) => riga({ segnatura: `b. 1, f. ${n}`, titolo: 'x  y' })),
      ...[1, 2].map((n) => riga({ segnatura: `b. 2, f. ${n}`, titolo: 'x  y' })),
    ]));
    const celle = r.sicurePerBusta.map((b) => b.celle);
    expect(r.sicurePerBusta.map((b) => b.foglio)).toEqual(['Tab', 'Tab']);
    // ogni fascicolo ha lo stesso numero di correzioni: 3 fascicoli contro 2
    expect(celle[0]! * 2).toBe(celle[1]! * 3);
    expect(r.sicurePerBusta[0]!.busta).not.toBe(r.sicurePerBusta[1]!.busta);
  });

  it('oltre MAX_COPPIE le coppie in più sono contate in omesse', () => {
    const righe = Array.from({ length: MAX_COPPIE + 5 }, (_, i) => riga({ segnatura: `b. 1, f. ${i + 1}`, titolo: `Titolo ${i}  doppio` }));
    const g = riassumiSicure(el(righe)).sicure.find((s) => s.campo === 'titolo')!;
    expect(g.coppie).toHaveLength(MAX_COPPIE);
    expect(g.omesse).toBe(5);
    expect(g.celle).toBe(MAX_COPPIE + 5);
  });

  it('senza correzioni sicure, array vuoti', () => {
    const r = riassumiSicure(el([riga({ segnatura: 'b. 1, f. 1', titolo: 'Titolo pulito' })]));
    expect(r.sicure.filter((s) => s.campo === 'titolo')).toEqual([]);
  });

  it('un esito sicuro senza valore dopo conta tra le celle (come nel riepilogo) ma non tra le coppie', () => {
    const base = { campo: 'titolo', regola: 'testo.separatore', certezza: 'sicura', messaggio: '', riga: 2, busta: 'b.1', fascicolo: 'f.1', segnatura: 'b. 1, f. 1' } as const;
    const finto = { tabella: { nomeFoglio: 'Tab' }, applicati: [{ ...base, prima: 'a', dopo: 'b' }, { ...base, prima: 'c', dopo: null }] } as unknown as Parameters<typeof riassumiSicure>[0][number];
    const g = riassumiSicure([finto]).sicure[0]!;
    expect(g.celle).toBe(2);
    expect(g.coppie).toEqual([{ prima: 'a', dopo: 'b', celle: 1 }]);
  });
});
