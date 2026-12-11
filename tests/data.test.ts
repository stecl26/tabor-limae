import { describe, expect, it } from 'vitest';
import { controllaData, distribuisciArco, periodoData } from '../src/core/controlli/data';

const invariato = (v: string) => expect(controllaData(v)).toEqual({ valore: v, esiti: [] });

describe('forme valide: invariate e senza esiti', () => {
  it.each([
    '1625-01-09', '1668', 'sec. XVII', 'marzo 1644', 'fine sec. XV', 'inizio sec. XVI',
    'prima metà del sec. XV', 'seconda metà del sec. XV', 'primo quarto del sec. XV',
    'secondo quarto del sec. XVI', 'terzo quarto del sec. XVII', 'ultimo quarto del sec. XVIII',
    '1644-02-29'.replace('1644', '1648'), '1400', '1900', 'sec. XIX',
  ])('%s', (v) => invariato(v));
  it('vuoto: nessun esito', () => {
    expect(controllaData('')).toEqual({ valore: '', esiti: [] });
  });
  it('spazi attorno: lasciati al controllo di testo', () => {
    expect(controllaData(' 1668 ')).toEqual({ valore: ' 1668 ', esiti: [] });
  });
});

describe('correzioni sicure', () => {
  it('gg/mm/aaaa e gg-mm-aaaa', () => {
    const r = controllaData('09/01/1625');
    expect(r.valore).toBe('1625-01-09');
    expect(r.esiti).toEqual([
      expect.objectContaining({ campo: 'estremoRemoto', prima: '09/01/1625', dopo: '1625-01-09', certezza: 'sicura', regola: 'data.gg-mm-aaaa' }),
    ]);
    expect(controllaData('20-01-1649').valore).toBe('1649-01-20');
    expect(controllaData('9/1/1625').valore).toBe('1625-01-09');
  });
  it('campo passato', () => {
    expect(controllaData('20-01-1649', 'estremoRecente').esiti[0]?.campo).toBe('estremoRecente');
  });
  it('mese maiuscolo', () => {
    const r = controllaData('Marzo 1644');
    expect(r.valore).toBe('marzo 1644');
    expect(r.esiti[0]).toMatchObject({ certezza: 'sicura', dopo: 'marzo 1644' });
  });
  it.each([['sec XV', 'sec. XV'], ['Sec. XV', 'sec. XV'], ['Sec XVII', 'sec. XVII'], ['secolo XV', 'sec. XV']])('%s', (v, att) => {
    const r = controllaData(v);
    expect(r.valore).toBe(att);
    expect(r.esiti[0]).toMatchObject({ certezza: 'sicura' });
  });
});

describe('proposte probabili: valore invariato', () => {
  it('XVII sec.', () => {
    const r = controllaData('XVII sec.');
    expect(r.valore).toBe('XVII sec.');
    expect(r.esiti).toHaveLength(1);
    expect(r.esiti[0]).toMatchObject({ certezza: 'probabile', dopo: 'sec. XVII' });
  });
  it('intervallo di anni', () => {
    const r = controllaData('1644-1650');
    expect(r.valore).toBe('1644-1650');
    expect(r.esiti[0]).toMatchObject({ certezza: 'probabile', dopo: '1644' });
    expect(r.esiti[0]?.messaggio).toContain('1650');
  });
  it('due date con |, ordinate dalla più antica', () => {
    const r = controllaData('1662-04-22|1648-10-25');
    expect(r.valore).toBe('1662-04-22|1648-10-25');
    expect(r.esiti[0]).toMatchObject({ certezza: 'probabile', dopo: '1648-10-25' });
    expect(r.esiti[0]?.messaggio).toContain('1662-04-22');
    expect(controllaData('1648-10-25|1662-04-22').esiti[0]?.dopo).toBe('1648-10-25');
  });
});

describe('dubbie: dopo null, valore invariato', () => {
  it.each([
    'n.d.', 's.d.', 'N.D.', 's. d.', 'nd', 'senza data', 'data non disponibile',
    '29 marzo', '1644-02-31', '31/02/1644', '15/13/1644', '32/01/1644', '1644-13-01',
    '1200', '1999', '2024-03-05', '1399', '0016-01-01',
    'sec. XX', 'sec. XIV', 'sec. XXI',
    'ca. 1650', '1650?', '[...]', '[1650]', '1644-1650-1660', '1650-1644',
    'aprile', 'marzu 1644', 'fine sec. XX', 'Fine sec. XV', 'prima metà sec. XV',
    '1662-04-22|1648-13-25', '1662-04-22|', '1662|1648|1650', 'XXI sec.', 'abc',
    '1625-01-09T00:00:00', '1625.01.09',
  ])('%s', (v) => {
    const r = controllaData(v);
    expect(r.valore).toBe(v);
    expect(r.esiti).toHaveLength(1);
    expect(r.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null, prima: v });
  });
  it('data Excel recente: messaggio dedicato', () => {
    expect(controllaData('2024-03-05').esiti[0]?.messaggio).toMatch(/Excel/);
  });
  it('29 febbraio: solo anni bisestili (gregoriano)', () => {
    invariato('1648-02-29');
    expect(controllaData('1649-02-29').esiti[0]?.certezza).toBe('dubbia');
    expect(controllaData('1700-02-29').esiti[0]?.certezza).toBe('dubbia');
  });
});

describe('mese o arco abbreviato', () => {
  it('«1610-11» è ambiguo: dubbia, nessuna proposta; «1610-05» resta mese', () => {
    expect(controllaData('1610-11').esiti).toEqual([expect.objectContaining({ regola: 'data.mese-o-anno', certezza: 'dubbia', dopo: null })]);
    expect(controllaData('1644-03').esiti[0]).toMatchObject({ regola: 'data.mese-numerico' });
  });
});

describe('idempotenza', () => {
  it.each(['09/01/1625', '20-01-1649', 'Marzo 1644', 'sec XV', 'Sec. XVII', 'secolo XV', 'XVII sec.', '1644-1650', '1662-04-22|1648-10-25', 'n.d.', '', '1668'])('%s', (v) => {
    const a = controllaData(v);
    const b = controllaData(a.valore);
    expect(b.valore).toBe(a.valore);
    expect(b.esiti.filter((e) => e.certezza === 'sicura')).toEqual([]);
  });
});

describe('periodoData', () => {
  it.each([
    ['sec. XV', 1401, 1500], ['fine sec. XV', 1491, 1500], ['inizio sec. XVI', 1501, 1510],
    ['prima metà del sec. XV', 1401, 1450], ['seconda metà del sec. XV', 1451, 1500],
    ['primo quarto del sec. XV', 1401, 1425], ['ultimo quarto del sec. XV', 1476, 1500],
    ['1644', 1644, 1644], ['1644-03-29', 1644, 1644], ['marzo 1644', 1644, 1644],
  ])('%s', (v, da, a) => expect(periodoData(v)).toEqual({ da, a }));
  it.each(['1644-03', '12 marzo', 'boh', ''])('forma non valida: «%s»', (v) => expect(periodoData(v)).toBeNull());
});

describe('distribuisciArco', () => {
  it.each([
    ['1600-1650', '1600', '1650'], ['1650|1600', '1600', '1650'],
    ['1644-03-01|1644-03-29', '1644-03-01', '1644-03-29'],
    ['sec. XV-XVI', 'sec. XV', 'sec. XVI'], ['XV-XVI sec.', 'sec. XV', 'sec. XVI'],
    ['prima metà del sec. XV - fine sec. XV', 'prima metà del sec. XV', 'fine sec. XV'],
    ['marzo 1644 - 1645', 'marzo 1644', '1645'],
  ])('%s', (v, remoto, recente) => expect(distribuisciArco(v, '')).toEqual({ remoto, recente }));
  it.each([
    ['1600-1650', '1700'], ['1650-1600', ''], ['sec. XVI-XV', ''], ['sec. XV', ''], ['1600', ''],
    ['1300-1350', ''], ['sec. XV - boh', ''], ['1600-1600', ''],
  ])('nessuna distribuzione: «%s» con recente «%s»', (v, rec) => expect(distribuisciArco(v, rec)).toBeNull());
});

describe('forme derivabili: proposte probabili', () => {
  it.each([
    ['29 marzo 1644', '1644-03-29', 'data.forma-estesa'],
    ['5 Marzo 1644', '1644-03-05', 'data.forma-estesa'],
    ['1644-03', 'marzo 1644', 'data.mese-numerico'],
    ['1610-05', 'maggio 1610', 'data.mese-numerico'],
    ['1644-3-9', '1644-03-09', 'data.iso-incompleta'],
    ['1644-3-09', '1644-03-09', 'data.iso-incompleta'],
  ])('%s → %s', (v, dopo, regola) => {
    const r = controllaData(v);
    expect(r.valore).toBe(v);
    expect(r.esiti).toEqual([expect.objectContaining({ regola, certezza: 'probabile', dopo })]);
  });
  it.each(['31 febbraio 1644', '1644-13', '1644-2-30', '12 marzo'])('%s: nessuna proposta', (v) => {
    const r = controllaData(v);
    expect(r.esiti).toHaveLength(1);
    expect(r.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
  });
});
