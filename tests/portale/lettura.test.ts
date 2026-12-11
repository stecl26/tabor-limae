import { describe, expect, it } from 'vitest';
import { chiediNodi, normalizzaNodo, queryNodi } from '../../strumenti/portale/lettura';
import { NODO_AGABO, NODO_VUOTO } from '../fixtures/portale';

const risposta = (data: unknown, ok = true, status = 200) => ({ ok, status, json: async () => data }) as unknown as Response;

describe('normalizzaNodo', () => {
  it('conserva percorso, campi ed entità senza trim', () => {
    const n = normalizzaNodo({
      ...NODO_VUOTO,
      fields: [{ key: 'estremo_remoto', value: 'Samoggia ' }],
      relatedEntities: [{ count: 1, entity: { id: 'e1', label: 'Samoggia ', typeOfEntity: 'luogo', relation: 'citato', qualification: null } }],
    });
    expect(n?.percorso[2]).toBe('Prova, Archivio ');
    expect(n?.campi['estremo_remoto']).toBe('Samoggia ');
    expect(n?.entita[0]).toEqual({ id: 'e1', label: 'Samoggia ', tipo: 'luogo', relazione: 'citato', qualificazione: null });
  });

  it('legge la scheda AGABo: campi, gruppo lingua, dodici entità', () => {
    const n = normalizzaNodo(NODO_AGABO)!;
    expect(n.classificazione).toBe('a4.oc.ua.UA');
    expect(n.campi['numerazione_index']).toBe('b. AA 168, fasc. 28');
    expect(n.gruppi['documentazioneTestuale']).toEqual([{ lingua: 'italiano|latino' }]);
    expect(n.entita).toHaveLength(12);
    expect(n.percorso.slice(-3)).toEqual(['Sant\'Uffizio', 'Cause e abiure', 'b. AA 168']);
  });

  it('nodo senza gruppi né entità: strutture vuote, nessun undefined', () => {
    const n = normalizzaNodo(NODO_VUOTO)!;
    expect(n.gruppi).toEqual({});
    expect(n.entita).toEqual([]);
    expect(n.campi).toEqual({ numerazione_index: '1' });
  });

  it('un valore nullo non diventa «null»', () => {
    const n = normalizzaNodo({ ...NODO_VUOTO, fields: [{ key: 'altezza', value: null }, { label: 'consistenza', fields: [{}] }] })!;
    expect(n.campi).toEqual({});
    expect(n.gruppi).toEqual({});
  });

  it('risposta nulla → null', () => expect(normalizzaNodo(null)).toBeNull());
});

describe('queryNodi e chiediNodi', () => {
  it('usa un alias per ogni id', () => {
    const q = queryNodi(['a', 'b']);
    expect(q).toContain('n0: getNode(id: "a")');
    expect(q).toContain('n1: getNode(id: "b")');
    expect(q).not.toContain('mutation');
  });

  it('restituisce i nodi nell\'ordine degli id e null per un alias nullo', async () => {
    const f = (async () => risposta({ data: { n0: NODO_AGABO, n1: null } })) as unknown as typeof fetch;
    const r = await chiediNodi(['x', 'y'], { fetch: f, pausaMs: 0 });
    expect(r[0]?.id).toBe(NODO_AGABO.id);
    expect(r[1]).toBeNull();
  });

  it('rifiuta più di 20 id', async () => {
    await expect(chiediNodi(Array.from({ length: 21 }, (_, i) => `i${i}`), { pausaMs: 0 })).rejects.toThrow(/20/);
  });

  it('ritenta su HTTP 500 e poi lancia con il messaggio', async () => {
    let n = 0;
    const f = (async () => { n++; return risposta({}, false, 500); }) as unknown as typeof fetch;
    await expect(chiediNodi(['x'], { fetch: f, pausaMs: 0, tentativi: 3 })).rejects.toThrow(/HTTP 500/);
    expect(n).toBe(3);
  });

  it('un errore GraphQL è un errore', async () => {
    const f = (async () => risposta({ errors: [{ message: 'boom' }] })) as unknown as typeof fetch;
    await expect(chiediNodi(['x'], { fetch: f, pausaMs: 0, tentativi: 1 })).rejects.toThrow(/boom/);
  });
});
