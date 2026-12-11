import { describe, expect, it } from 'vitest';
import { costruisciRiferimento } from '../../strumenti/portale/riferimento';
import type { EntitaCollegata, NodoPortale } from '../../strumenti/portale/tipi';

const ent = (id: string, label: string, tipo: string): EntitaCollegata => ({ id, label, tipo, relazione: 'citato', qualificazione: null });
const ua = (id: string, archivio: string, numerazione: string, entita: EntitaCollegata[] = []): NodoPortale => ({
  id,
  label: id,
  classificazione: 'a4.oc.ua.UA',
  percorso: ['Archivi', 'Sezione', archivio, 'Serie', numerazione.split(',')[0] as string],
  campi: { numerazione_index: numerazione },
  gruppi: {},
  entita,
});

describe('costruisciRiferimento', () => {
  it('due entità con la stessa etichetta («Clero») → una voce con entita: 2', () => {
    const r = costruisciRiferimento(
      [ua('a', 'A', 'b. 1, fasc. 1', [ent('e1', 'Clero', 'cosa notevole')]), ua('b', 'A', 'b. 1, fasc. 2', [ent('e2', 'Clero', 'cosa notevole')])],
      '2026-12-07',
    );
    expect(r.entita.soggettario).toEqual([{ forma: 'Clero', schede: 2, entita: 2 }]);
  });
  it('«Samoggia » e «Samoggia» restano due voci (nessun trim)', () => {
    const r = costruisciRiferimento([ua('a', 'A', 'b. 1, fasc. 1', [ent('l1', 'Samoggia ', 'luogo'), ent('l2', 'Samoggia', 'luogo')])], 'd');
    expect(r.entita.luogo.map((v) => v.forma).sort()).toEqual(['Samoggia', 'Samoggia ']);
  });
  it('la stessa persona in tre schede conta schede: 3 e entita: 1', () => {
    const p = ent('p1', 'Rossi, Mario', 'persona');
    const r = costruisciRiferimento([1, 2, 3].map((i) => ua(`u${i}`, 'A', `b. 1, fasc. ${i}`, [p])), 'd');
    expect(r.entita.persona).toEqual([{ forma: 'Rossi, Mario', schede: 3, entita: 1 }]);
  });
  it('tipi: organizzazione, evento; un tipo sconosciuto non entra nel file', () => {
    const r = costruisciRiferimento([ua('a', 'A', 'b. 1, fasc. 1', [ent('o', 'Inquisizione', 'organizzazione'), ent('v', 'Concilio', 'evento'), ent('x', 'Boh', 'strano')])], 'd');
    expect(r.entita.organizzazione).toHaveLength(1);
    expect(r.entita.evento).toHaveLength(1);
    expect(JSON.stringify(r)).not.toContain('Boh');
  });
  it('archivi: solo le UA; nome = percorso[2]; chiavi ordinate e senza doppioni', () => {
    const al: NodoPortale = { ...ua('x', 'A', 'b. 9'), classificazione: 'a4.oc.ua.AL' };
    const r = costruisciRiferimento([ua('b', 'A', 'b. 1, fasc. 2'), ua('a', 'A', 'b. 1, fasc. 1'), ua('c', 'A', 'b. 1, fasc. 1'), al, ua('d', 'B', 'b. 3, fasc. 1')], 'd');
    expect(r.archivi).toEqual([
      { nome: 'A', schede: 3, chiavi: ['1|1', '1|2'] },
      { nome: 'B', schede: 1, chiavi: ['3|1'] },
    ]);
  });
  it('determinismo: stessi nodi in ordine diverso → stesso risultato', () => {
    const n = [ua('a', 'A', 'b. 1, fasc. 1', [ent('p', 'Zeta', 'persona'), ent('q', 'Alfa', 'persona')]), ua('b', 'B', 'b. 2, fasc. 1', [ent('q', 'Alfa', 'persona')])];
    expect(JSON.stringify(costruisciRiferimento(n, 'd'))).toBe(JSON.stringify(costruisciRiferimento([...n].reverse(), 'd')));
  });
});
