import { describe, expect, it } from 'vitest';
import { adattaTabella } from '../src/core/schema';
import {
  CAMPI_NUOVO,
  INTESTAZIONI_NUOVO,
  INTESTAZIONI_NUOVO_32,
  INTESTAZIONI_TORINO,
  INTESTAZIONI_VECCHIO_MODENA,
} from './fixtures/intestazioni';

const vuota = (n: number) => Array<unknown>(n).fill(null);

describe('adattaTabella', () => {
  it('riconosce il modello nuovo e mappa tutti i 28 campi', () => {
    const riga = INTESTAZIONI_NUOVO.map((_, i) => `v${i}`);
    const t = adattaTabella('a.xlsx', INTESTAZIONI_NUOVO_32, [[...riga, null, null, null, null]], 'Foglio1');
    expect(t.generazione).toBe('nuovo');
    expect(t.extra).toEqual([]);
    expect(t.avvisi).toEqual([]);
    expect(t.nomeFoglio).toBe('Foglio1');
    CAMPI_NUOVO.forEach((c, i) => expect(t.righe[0]![c]).toBe(`v${i}`));
  });

  it('ignora lo spazio finale nelle intestazioni', () => {
    const t = adattaTabella('a.xlsx', INTESTAZIONI_NUOVO, [INTESTAZIONI_NUOVO.map(() => 'x')]);
    expect(t.righe[0]!.regesto).toBe('x');
  });

  it('torino-bologna: unisce persone citate e indicizzate senza duplicati, soggetto conservatore in extra', () => {
    const celle = INTESTAZIONI_TORINO.map(() => null as unknown);
    celle[0] = 'S1';
    celle[14] = 'A, B';
    celle[15] = 'C, D|A, B';
    celle[17] = 'Roma';
    celle[18] = 'Napoli';
    celle[20] = 'Archivio X';
    celle[21] = 'Ente Y';
    const t = adattaTabella('t.xlsx', INTESTAZIONI_TORINO, [celle]);
    expect(t.generazione).toBe('torino-bologna');
    expect(t.righe[0]!.persone).toBe('A, B|C, D');
    expect(t.righe[0]!.luogoProduzione).toBe('Roma');
    expect(t.righe[0]!.luoghiCitati).toBe('Napoli');
    expect(t.righe[0]!.soggettiCitati).toBe('Ente Y');
    expect(t.extra).toEqual([{ intestazione: 'Soggetto conservatore', valori: ['Archivio X'] }]);
  });

  it('vecchio-modena: la prima colonna è la segnatura, il resto non mappato va in extra con avviso', () => {
    const celle = INTESTAZIONI_VECCHIO_MODENA.map(() => null as unknown);
    celle[0] = 'Archivio di Stato di Modena, b. 1';
    celle[1] = 'Archivio di Stato di Modena, b. 1';
    celle[2] = 'Vecchia 7';
    celle[4] = 'Titolo orig';
    celle[14] = 'Pergamena';
    celle[24] = 'Ente Z';
    celle[25] = 'Modena';
    const t = adattaTabella('m.xlsx', INTESTAZIONI_VECCHIO_MODENA, [celle]);
    expect(t.generazione).toBe('vecchio-modena');
    expect(t.righe[0]!.segnatura).toBe('Archivio di Stato di Modena, b. 1');
    expect(t.righe[0]!.altraSegnatura).toBe('Vecchia 7');
    expect(t.righe[0]!.soggettiCitati).toBe('Ente Z');
    expect(t.righe[0]!.luogoProduzione).toBe('Modena');
    const nomi = t.extra.map((e) => e.intestazione);
    expect(nomi).toEqual(['Titolo originale', 'Legatura (tipologia)']);
    expect(t.avvisi.join(' ')).toContain('Titolo originale');
    expect(t.avvisi.join(' ')).toContain('Legatura (tipologia)');
  });

  it('converte le celle in stringhe', () => {
    const celle = INTESTAZIONI_NUOVO.map(() => null as unknown);
    celle[0] = 1668;
    celle[3] = new Date(Date.UTC(1644, 2, 29));
    celle[4] = 1597.0;
    celle[5] = 37.0;
    celle[1] = '3.0';
    celle[6] = { formula: 'A1', result: 42 };
    celle[7] = 1.5;
    celle[8] = { formula: 'A1' };
    celle[9] = NaN;
    const t = adattaTabella('a.xlsx', INTESTAZIONI_NUOVO, [celle]);
    const r = t.righe[0]!;
    expect(r.segnatura).toBe('1668');
    expect(r.estremoRemoto).toBe('1644-03-29');
    expect(r.estremoRecente).toBe('1597');
    expect(r.tipologiaSupporto).toBe('37');
    expect(r.altraSegnatura).toBe('3.0');
    expect(r.supportoMateriale).toBe('42');
    expect(r.altezza).toBe('1.5');
    expect(r.titolo).toBe('');
    expect(r.larghezza).toBe('');
    expect(r.tipoNumerazione).toBe('');
  });

  it('un foglio con la sola intestazione non ha righe', () => {
    const t = adattaTabella('a.xlsx', INTESTAZIONI_NUOVO, []);
    expect(t.righe).toHaveLength(0);
    expect(t.numeriRiga).toEqual([]);
  });

  it('scarta le righe vuote e tiene il numero di riga sul foglio', () => {
    const a = INTESTAZIONI_NUOVO.map(() => 'a');
    const b = INTESTAZIONI_NUOVO.map(() => 'b');
    const t = adattaTabella('a.xlsx', INTESTAZIONI_NUOVO, [a, vuota(28), b, vuota(28)]);
    expect(t.righe).toHaveLength(2);
    expect(t.numeriRiga).toEqual([2, 4]);
  });

  it('colonne senza nome: con valori vanno in extra, vuote si ignorano', () => {
    const h = [...INTESTAZIONI_NUOVO, null, null];
    const celle = [...INTESTAZIONI_NUOVO.map(() => 'x'), 'orfano', null];
    const t = adattaTabella('a.xlsx', h, [celle]);
    expect(t.extra).toEqual([{ intestazione: '(senza nome, colonna 29)', valori: ['orfano'] }]);
    expect(t.avvisi).toHaveLength(1);
  });

  it('generazione sconosciuta con avviso', () => {
    const t = adattaTabella('a.xlsx', ['Foo', 'Bar'], [['1', '2']]);
    expect(t.generazione).toBe('sconosciuta');
    expect(t.avvisi.length).toBeGreaterThan(0);
    expect(t.extra.map((e) => e.intestazione)).toEqual(['Foo', 'Bar']);
  });

  it('conflitto tra due colonne dello stesso campo: vince la prima, avviso; valori uguali: nessun avviso', () => {
    const celle = INTESTAZIONI_VECCHIO_MODENA.map(() => null as unknown);
    celle[0] = 'Sig A';
    celle[1] = 'Sig B';
    const t = adattaTabella('m.xlsx', INTESTAZIONI_VECCHIO_MODENA, [celle]);
    expect(t.righe[0]!.segnatura).toBe('Sig A');
    expect(t.avvisi.filter((a) => a.includes('ignorata'))).toHaveLength(1);
    celle[1] = 'Sig A';
    const u = adattaTabella('m.xlsx', INTESTAZIONI_VECCHIO_MODENA, [celle]);
    expect(u.avvisi.filter((a) => a.includes('ignorata'))).toHaveLength(0);
  });

  it('una sola colonna di persone non viene ripulita', () => {
    const celle = INTESTAZIONI_NUOVO.map(() => null as unknown);
    celle[16] = 'A|A';
    expect(adattaTabella('a.xlsx', INTESTAZIONI_NUOVO, [celle]).righe[0]!.persone).toBe('A|A');
  });

  it('i dati oltre la larghezza delle intestazioni finiscono in extra', () => {
    const celle = [...INTESTAZIONI_NUOVO.map(() => 'x'), 'oltre'];
    const t = adattaTabella('a.xlsx', INTESTAZIONI_NUOVO, [celle]);
    expect(t.extra).toEqual([{ intestazione: '(senza nome, colonna 29)', valori: ['oltre'] }]);
    expect(t.avvisi).toHaveLength(1);
  });
});
