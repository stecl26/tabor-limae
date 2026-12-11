import { describe, expect, it } from 'vitest';
import { chiaveVariante, trovaVarianti } from '../src/core/controlli/varianti';

const mappa = (o: Record<string, number>) => new Map(Object.entries(o));

describe('chiaveVariante', () => {
  it('piega maiuscole, accenti, apostrofi e spazi', () => {
    expect(chiaveVariante('  Pietro  d’Alcántara ')).toBe(chiaveVariante("pietro d'alcantara"));
    expect(chiaveVariante('Rossi, Mario')).toBe('rossi mario');
  });
});

describe('trovaVarianti', () => {
  it('rara contro comune a distanza 1', () => {
    expect(trovaVarianti(mappa({ 'Rosi, Mario': 1, 'Rossi, Mario': 11 }), { distanza: true })).toEqual([{ rara: 'Rosi, Mario', comune: 'Rossi, Mario' }]);
  });
  it('la rara con più di 2 occorrenze non è una coppia', () => {
    expect(trovaVarianti(mappa({ 'Rossi, Maria': 4, 'Rossi, Mario': 11 }), { distanza: true })).toEqual([]);
  });
  it('stessa chiave piegata: coppia', () => {
    expect(trovaVarianti(mappa({ Parigi: 5, parigi: 1 }))).toEqual([{ rara: 'parigi', comune: 'Parigi' }]);
  });
  it('due voci entrambe frequenti: nessuna coppia', () => {
    expect(trovaVarianti(mappa({ 'Rossi, Mario': 10, 'Rosi, Mario': 9 }), { distanza: true })).toEqual([]);
  });
  it('di default la distanza di edit è spenta: Rosi/Rossi non è una coppia', () => {
    expect(trovaVarianti(mappa({ 'Rosi, Mario': 1, 'Rossi, Mario': 11 }))).toEqual([]);
  });
  it('numerali finali diversi non sono refusi', () => {
    expect(trovaVarianti(mappa({ 'Paolo VI': 9, 'Paolo V': 1 }), { distanza: true })).toEqual([]);
  });
  it('prestazioni: 5.000 voci distinte in meno di 5 s', () => {
    const m = new Map<string, number>();
    for (let i = 0; i < 5000; i++) m.set(`Cognome${i.toString(36)} Nome${(i * 7).toString(36)}`, i % 50 === 0 ? 5 : 1);
    const t0 = Date.now();
    trovaVarianti(m, { distanza: true });
    expect(Date.now() - t0).toBeLessThan(5000);
  });
});
