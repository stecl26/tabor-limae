import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fotografa, raccogliSchede } from '../../strumenti/portale/fotografia';
import { chiediAlbero } from '../../strumenti/portale/lettura';

const UA = 'a4.oc.ua.UA';
const AL = 'a4.oc.al.AL';
const FIGLI: Record<string, string[]> = { A1: [], B1: ['u1', 'u2', 'u3'], A2: ['u4', 'u5'] };
const ALBERO = [
  { label: 'Archivio 1', id: 'A1', document_classification: AL, branches: [{ label: 'Busta 1', id: 'B1', document_classification: AL, branches: [] }] },
  { label: 'Archivio 2', id: 'A2', document_classification: AL, branches: [] },
];

interface Finto { fetch: typeof fetch; richiesteNodi: () => number }
function portaleFinto(opz: { cadeDopo?: number; nodoNullo?: string } = {}): Finto {
  let nodi = 0;
  const f = (async (_u: unknown, init: { body: string }) => {
    const q = (JSON.parse(init.body) as { query: string }).query;
    const ok = (data: unknown) => ({ ok: true, status: 200, json: async () => ({ data }) }) as unknown as Response;
    if (q.includes('getTreeOfItems')) return ok({ getTreeOfItems: ALBERO });
    if (q.includes('getNodeChildren')) {
      const id = /getNodeChildren\(id: "([^"]+)"/.exec(q)![1]!;
      const items = (FIGLI[id] ?? []).map((x) => ({ id: x, label: x, document_classification: UA }));
      return ok({ getNodeChildren: { items, totalCount: items.length } });
    }
    nodi++;
    if (opz.cadeDopo !== undefined && nodi > opz.cadeDopo) throw new Error('rete caduta');
    const data: Record<string, unknown> = {};
    for (const m of q.matchAll(/n(\d+): getNode\(id: "([^"]+)"/g)) {
      const id = m[2]!;
      data[`n${m[1]}`] = id === opz.nodoNullo ? null : { id, label: id, document_classification: id.startsWith('u') ? UA : AL, fields: [], relatedEntities: [], breadcrumbs: [] };
    }
    return ok(data);
  }) as unknown as typeof fetch;
  return { fetch: f, richiesteNodi: () => nodi };
}

const cartella = () => mkdtemp(join(tmpdir(), 'foto-'));
const righe = async (p: string) => (await readFile(p, 'utf8')).split('\n').filter(Boolean);

describe('raccogliSchede', () => {
  it('nodi e schede in ordine d\'albero, senza doppioni', async () => {
    const { fetch } = portaleFinto();
    const albero = await chiediAlbero({ fetch, pausaMs: 0 });
    expect(await raccogliSchede(albero, { fetch, pausaMs: 0 })).toEqual(['A1', 'B1', 'u1', 'u2', 'u3', 'A2', 'u4', 'u5']);
  });
});

describe('fotografa', () => {
  it('scrive albero, nodi e manifest completi', async () => {
    const dir = await cartella();
    const m = await fotografa(dir, { fetch: portaleFinto().fetch, pausaMs: 0, data: '2026-12-07' });
    expect(m).toMatchObject({ completa: true, versione: 1, data: '2026-12-07', conteggi: { nodiAlbero: 3, schede: 5, nodi: 8 }, errori: [] });
    expect(await righe(join(dir, 'nodi.jsonl'))).toHaveLength(8);
    expect(JSON.parse(await readFile(join(dir, 'manifest.json'), 'utf8'))).toEqual(m);
    expect(JSON.parse(await readFile(join(dir, 'albero.json'), 'utf8')).figli).toHaveLength(2);
  });

  it('interrotta lascia completa=false; rilanciata non richiede gli id già scritti', async () => {
    const dir = await cartella();
    const rotto = await fotografa(dir, { fetch: portaleFinto({ cadeDopo: 1 }).fetch, pausaMs: 0, tentativi: 1, blocco: 3, data: 'd' });
    expect(rotto.completa).toBe(false);
    expect(rotto.errori[0]).toMatch(/rete caduta/);
    expect(await righe(join(dir, 'nodi.jsonl'))).toHaveLength(3);
    const sano = portaleFinto();
    const m = await fotografa(dir, { fetch: sano.fetch, pausaMs: 0, blocco: 3, data: 'd' });
    expect(sano.richiesteNodi()).toBe(2);
    expect(m.completa).toBe(true);
    expect(await righe(join(dir, 'nodi.jsonl'))).toHaveLength(8);
  });

  it('ripresa con riga troncata: il file resta leggibile riga per riga', async () => {
    const dir = await cartella();
    await writeFile(join(dir, 'nodi.jsonl'), '{"id":"u1","classif');
    const m = await fotografa(dir, { fetch: portaleFinto().fetch, pausaMs: 0, blocco: 3, data: 'd' });
    expect(m.completa).toBe(true);
    const testo = (await readFile(join(dir, 'nodi.jsonl'), 'utf8')).split('\n').filter(Boolean);
    expect(testo).toHaveLength(8);
    for (const r of testo) expect(() => JSON.parse(r)).not.toThrow();
  });

  it('figli null dal portale: errore, non fotografia completa e vuota', async () => {
    const dir = await cartella();
    const finto = portaleFinto().fetch;
    const f: typeof fetch = async (u, i) => {
      const q = String(JSON.parse(String((i as RequestInit).body)).query);
      if (q.includes('getNodeChildren')) return new Response(JSON.stringify({ data: { getNodeChildren: null } }));
      return finto(u, i);
    };
    const m = await fotografa(dir, { fetch: f, pausaMs: 0, tentativi: 1, data: 'd' });
    expect(m.completa).toBe(false);
    expect(m.errori.join(' ')).toMatch(/figli/);
  });

  it('un id che il portale non restituisce va in errori, non in nodi.jsonl', async () => {
    const dir = await cartella();
    const m = await fotografa(dir, { fetch: portaleFinto({ nodoNullo: 'u2' }).fetch, pausaMs: 0, data: 'd' });
    expect(m.completa).toBe(false);
    expect(m.errori.join()).toContain('u2');
    expect(await righe(join(dir, 'nodi.jsonl'))).toHaveLength(7);
  });
});
