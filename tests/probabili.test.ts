import { beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { caricaRegoleDaCartella } from '../src/core/regole-node';
import type { Regole } from '../src/core/regole';
import { elabora } from '../src/core/motore';
import { riga, tabella } from './fixtures/tabelle';

let regole: Regole;
beforeAll(async () => {
  regole = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
});

const una = (valori: Parameters<typeof riga>[0]) => tabella([riga(valori)]);

describe('le probabili si applicano in «correggi»', () => {
  it('applica la proposta e la lascia elencata come probabile', () => {
    const r = elabora(una({ segnatura: 'a', estremoRemoto: 'XVII sec.' }), regole, 'correggi');
    expect(r.tabella.righe[0]?.estremoRemoto).toBe('sec. XVII');
    expect(r.daDecidere.find((e) => e.regola === 'data.secolo-inverso')).toMatchObject({ certezza: 'probabile', prima: 'XVII sec.', dopo: 'sec. XVII' });
  });

  it('in «verifica» non cambia nulla', () => {
    const r = elabora(una({ segnatura: 'a', estremoRemoto: 'XVII sec.' }), regole, 'verifica');
    expect(r.tabella.righe[0]?.estremoRemoto).toBe('XVII sec.');
  });

  it('applica la proposta a una sola voce di un campo a voci', () => {
    const r = elabora(una({ segnatura: 'a', persone: 'di Savoia, Ludovico I|Rossi, Mario' }), regole, 'correggi');
    const v = r.tabella.righe[0]?.persone ?? '';
    expect(v.split('|')).toContain('Savoia, Ludovico I di');
    expect(v).not.toContain('di Savoia, Ludovico I');
    expect(v.split('|')).toContain('Rossi, Mario');
  });

  it('non applica le proposte che perderebbero un dato (intervallo o due date con il recente già compilato)', () => {
    const r = elabora(una({ segnatura: 'a', estremoRemoto: '1644-1650', estremoRecente: '1700' }), regole, 'correggi');
    expect(r.tabella.righe[0]?.estremoRemoto).toBe('1644-1650');
    const d = elabora(una({ segnatura: 'a', estremoRemoto: '1662-04-22|1648-10-25', estremoRecente: '1700' }), regole, 'correggi');
    expect(d.tabella.righe[0]?.estremoRemoto).toBe('1662-04-22|1648-10-25');
  });

  it('con il recente vuoto l\'arco si distribuisce sulle due celle', () => {
    const r = elabora(una({ segnatura: 'a', estremoRemoto: '1662-04-22|1648-10-25' }), regole, 'correggi');
    expect(r.tabella.righe[0]).toMatchObject({ estremoRemoto: '1648-10-25', estremoRecente: '1662-04-22' });
  });

  it('una decisione che ribalta (forma → se stessa) tiene il valore originale', () => {
    const r = { ...regole, decisioni: { estremoRemoto: { 'XVII sec.': 'XVII sec.' } } };
    const e = elabora(una({ segnatura: 'a', estremoRemoto: 'XVII sec.' }), r, 'correggi');
    expect(e.tabella.righe[0]?.estremoRemoto).toBe('XVII sec.');
  });

  it('è stabile: rielaborando il file corretto non restano probabili applicabili', () => {
    const t = una({ segnatura: 'a', estremoRemoto: 'XVII sec.', persone: 'di Savoia, Ludovico I|Rossi, Mario' });
    const uno = elabora(t, regole, 'correggi');
    const due = elabora(uno.tabella, regole, 'correggi');
    expect(due.tabella.righe).toEqual(uno.tabella.righe);
    expect(due.daDecidere.filter((e) => e.certezza === 'probabile' && e.dopo !== null && !e.regola.startsWith('data.'))).toEqual([]);
  });
});
