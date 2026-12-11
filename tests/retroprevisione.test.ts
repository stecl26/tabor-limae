import { describe, expect, it } from 'vitest';
import { retroprevisione } from '../strumenti/collaudo/retroprevisione';
import type { EntitaCollegata, NodoPortale } from '../strumenti/portale/tipi';

const ent = (id: string, label: string, tipo = 'luogo'): EntitaCollegata => ({ id, label, tipo, relazione: 'citato', qualificazione: null });
const ua = (id: string, archivio: string, n: number, entita: EntitaCollegata[]): NodoPortale => ({
  id,
  label: id,
  classificazione: 'a4.oc.ua.UA',
  percorso: ['Archivi', 'Sezione', archivio, 'Serie', 'b. 1'],
  campi: { numerazione_index: `b. 1, fasc. ${n}` },
  gruppi: {},
  entita,
});
/** Tre archivi: A ha «Atlantide» (solo suo), «Roma» (anche di B), «Samoggia » (solo suo, con spazio); B ha «Roma» e «Samoggia» (pulita); C ha «Roma». */
const nodi: NodoPortale[] = [
  ua('a1', 'A', 1, [ent('l1', 'Atlantide'), ent('l2', 'Roma'), ent('l3', 'Samoggia ')]),
  ua('a2', 'A', 2, [ent('l1', 'Atlantide')]),
  ua('b1', 'B', 1, [ent('l2', 'Roma'), ent('l4', 'Samoggia')]),
  ua('c1', 'C', 1, [ent('l2', 'Roma')]),
];

describe('retroprevisione', () => {
  const r = retroprevisione(nodi, '2026-12-07', { minSchede: 1 });
  const perA = () => r.find((x) => x.archivio === 'A')!;

  it('togliendo A: le voci solo di A sono nuove, quelle condivise sono identiche', () => {
    const luoghi = perA().tipi.find((t) => t.tipo === 'luogo')!;
    expect(luoghi.distinte).toBe(3);
    expect(luoghi.vereSoloDelFile).toBe(2); // Atlantide e «Samoggia »
    expect(luoghi.previsteNuove).toBe(1); // «Samoggia » è riconosciuta come uguale-a-meno-di a «Samoggia»
    expect(luoghi.classi.identico).toBe(1);
  });
  it('la discordanza costruita ad arte compare come uguale-a-meno-di, con la voce tra virgolette nei dati', () => {
    const d = perA().discordanze;
    expect(d).toEqual([expect.objectContaining({ tipo: 'luogo', voce: 'Samoggia ', classe: 'uguale-a-meno-di', motivo: 'spazi', trovate: ['Samoggia'] })]);
  });
  it('un archivio sotto la soglia di schede non viene collaudato', () => {
    expect(retroprevisione(nodi, '2026-12-07', { minSchede: 3 }).map((x) => x.archivio)).toEqual([]);
    expect(retroprevisione(nodi, '2026-12-07', { minSchede: 2 }).map((x) => x.archivio)).toEqual(['A']);
  });
  it('le voci «simili» portano il link alla prima scheda in cui compaiono', () => {
    const n: NodoPortale[] = [
      ua('x1', 'X', 1, [ent('p1', 'Rosignoli, Mario', 'persona')]),
      ua('y1', 'Y', 1, [ent('p2', 'Rossignoli, Mario', 'persona')]),
    ];
    const [x] = retroprevisione(n, 'd', { minSchede: 1 }).filter((k) => k.archivio === 'X');
    expect(x!.simili).toEqual([expect.objectContaining({ voce: 'Rosignoli, Mario', trovate: ['Rossignoli, Mario'], link: 'https://inquisition.arianna4.cloud/patrimonio/x1/x' })]);
  });
});
