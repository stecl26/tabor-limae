import { describe, expect, it } from 'vitest';
import type { Caso } from '../src/core/casi';
import { STATO_VUOTO, chiaveCaso, decidiCaso, decidiFascicolo } from '../src/ui/revisione-stato';
import { FILTRO_INIZIALE, chiaveTipo, decidiSelezione, decisoIn, elenco, ordineTipi, posizione, prossimoDaDecidere, type Filtro } from '../src/ui/revisione-vista';

const f = (riga: number, busta: string | null) => ({ riga, segnatura: `A, ${busta ?? 'x'}, f.${riga}`, busta, fascicolo: `f.${riga}` });
const caso = (campo: Caso['campo'], regola: string, prima: string, proposta: string | null, fascicoli: ReturnType<typeof f>[], foglio = 'Tab'): Caso => ({
  foglio, campo, prima, proposta, certezza: proposta === null ? 'dubbia' : 'probabile', regola, messaggio: regola, celle: fascicoli.length, fascicoli, applicata: false,
});
const A = caso('persone', 'persona.particella', 'd’Africa', 'Africa d’', [f(3, 'b.1'), f(9, 'b.2')]);
const B = caso('luoghiCitati', 'luogo.estero', 'Parigi', 'Francia', [f(4, 'b.2'), f(12, 'b.3')]);
const C = caso('persone', 'persona.particella', 'de Rossi', 'Rossi de', [f(20, 'b.3')]);
const D = caso('estremoRemoto', 'data.nd', 'n.d.', null, [f(5, 'b.1')]);
const L = caso('luogoConservazione', 'luogo.lista', 'Archivio X', 'X', [f(3, 'b.1')]);
const X = caso('persone', 'persona.particella', 'altro foglio', 'x', [f(3, 'b.1')], 'Altro');
const tutti = [A, B, C, D, L, X];
const buste = ['b.1', 'b.2', 'b.3'];
const F = (p: Partial<Filtro>): Filtro => ({ ...FILTRO_INIZIALE, ...p });
const nessuna = new Set<string | null>();
const chiavi = (l: Caso[]) => l.map((c) => c.prima);

describe('vista della revisione', () => {
  it('il filtro per tipo e per busta si combina in AND', () => {
    const l = elenco(tutti, 'Tab', F({ tipi: new Set([chiaveTipo(A)]), buste: new Set(['b.3']) }), STATO_VUOTO, buste, 'busta');
    expect(chiavi(l)).toEqual(['de Rossi']);
  });

  it('con stato da-decidere nasconde i casi decisi nella vista, non quelli con fascicoli scoperti fuori dalla vista', () => {
    // A tocca b.1 e b.2: deciso solo il fascicolo di b.2
    let s = decidiFascicolo(STATO_VUOTO, A, 9, { tipo: 'accetta' });
    const filtroB2 = F({ buste: new Set(['b.2']) });
    expect(chiavi(elenco(tutti, 'Tab', filtroB2, s, buste, 'busta'))).toEqual(['Parigi']);
    // senza filtro per busta A resta da decidere (il fascicolo di b.1 manca)
    expect(chiavi(elenco(tutti, 'Tab', FILTRO_INIZIALE, s, buste, 'busta'))).toContain('d’Africa');
    expect(chiavi(elenco(tutti, 'Tab', F({ stato: 'tutti', buste: new Set(['b.2']) }), s, buste, 'busta'))).toContain('d’Africa');
    s = decidiCaso(s, A, { tipo: 'mantieni' });
    expect(chiavi(elenco(tutti, 'Tab', FILTRO_INIZIALE, s, buste, 'busta'))).not.toContain('d’Africa');
  });

  it('decisoIn: scelta per caso, oppure ogni fascicolo delle buste coperto', () => {
    expect(decisoIn(A, STATO_VUOTO, nessuna)).toBe(false);
    expect(decisoIn(A, decidiCaso(STATO_VUOTO, A, { tipo: 'accetta' }), new Set(['b.1']))).toBe(true);
    const s = decidiFascicolo(STATO_VUOTO, A, 3, { tipo: 'accetta' });
    expect(decisoIn(A, s, new Set(['b.1']))).toBe(true);
    expect(decisoIn(A, s, new Set(['b.2']))).toBe(false);
    expect(decisoIn(A, s, nessuna)).toBe(false);
  });

  it('l’ordine per busta segue ordineBuste e poi la riga; per tipo i non decisi vengono prima', () => {
    expect(chiavi(elenco(tutti, 'Tab', FILTRO_INIZIALE, STATO_VUOTO, buste, 'busta'))).toEqual(['d’Africa', 'n.d.', 'Parigi', 'de Rossi']);
    const s = decidiCaso(STATO_VUOTO, A, { tipo: 'accetta' });
    const perTipo = elenco(tutti, 'Tab', F({ stato: 'tutti' }), s, buste, 'tipo');
    expect(chiavi(perTipo)).toEqual(['de Rossi', 'd’Africa', 'Parigi', 'n.d.']);
  });

  it('il luogo di conservazione e gli altri fogli non compaiono nell’elenco', () => {
    const l = elenco(tutti, 'Tab', F({ stato: 'tutti' }), STATO_VUOTO, buste, 'busta');
    expect(l).not.toContain(L);
    expect(l).not.toContain(X);
  });

  it('prossimoDaDecidere salta i decisi, riparte una sola volta, e non trova nulla quando tutto è deciso', () => {
    const lista = [A, B, C];
    const s1 = decidiCaso(STATO_VUOTO, B, { tipo: 'accetta' });
    expect(prossimoDaDecidere(lista, chiaveCaso(A), s1, nessuna)).toEqual({ chiave: chiaveCaso(C), riparte: false });
    expect(prossimoDaDecidere(lista, chiaveCaso(C), s1, nessuna)).toEqual({ chiave: chiaveCaso(A), riparte: true });
    expect(prossimoDaDecidere(lista, null, s1, nessuna)).toEqual({ chiave: chiaveCaso(A), riparte: false });
    const tuttoDeciso = decidiTutti3(s1);
    expect(prossimoDaDecidere(lista, chiaveCaso(A), tuttoDeciso, nessuna)).toEqual({ chiave: null, riparte: false });
  });

  it('posizione: n è l’indice 1-based del corrente, null se fuori elenco; m conta tutti i filtrati', () => {
    expect(posizione([A, B, C], chiaveCaso(B))).toEqual({ n: 2, m: 3 });
    expect(posizione([A, B, C], chiaveCaso(D))).toEqual({ n: null, m: 3 });
    expect(posizione([A, B, C], null)).toEqual({ n: null, m: 3 });
  });

  it('decidiSelezione senza buste scrive la scelta per caso', () => {
    const r = decidiSelezione(STATO_VUOTO, [A, B], { tipo: 'accetta' }, nessuna);
    expect(Object.keys(r.stato.casi)).toEqual([chiaveCaso(A), chiaveCaso(B)]);
    expect(r.saltati).toBe(0);
  });

  it('decidiSelezione con buste scrive scelte per fascicolo solo di quelle buste e non tocca stato.casi', () => {
    const r = decidiSelezione(STATO_VUOTO, [A, B], { tipo: 'mantieni' }, new Set(['b.2']));
    expect(r.stato.casi).toEqual({});
    expect(r.stato.fascicoli[chiaveCaso(A)]).toEqual({ 9: { tipo: 'mantieni' } });
    expect(r.stato.fascicoli[chiaveCaso(B)]).toEqual({ 4: { tipo: 'mantieni' } });
  });

  it('accetta salta i casi senza proposta e li conta in saltati', () => {
    const r = decidiSelezione(STATO_VUOTO, [A, D], { tipo: 'accetta' }, nessuna);
    expect(Object.keys(r.stato.casi)).toEqual([chiaveCaso(A)]);
    expect(r.saltati).toBe(1);
  });

  it('togliere la scelta cancella quella del caso e quelle dei fascicoli', () => {
    let s = decidiCaso(STATO_VUOTO, A, { tipo: 'accetta' });
    s = decidiFascicolo(s, A, 3, { tipo: 'mantieni' });
    const r = decidiSelezione(s, [A], null, nessuna);
    expect(r.stato).toEqual(STATO_VUOTO);
    expect(s.casi[chiaveCaso(A)]).toBeDefined(); // lo stato di partenza non cambia
  });
});

describe('decidiSelezione: conteggi e buste', () => {
  it('conta solo i casi che cambiano davvero', () => {
    const gia = decidiCaso(STATO_VUOTO, A, { tipo: 'accetta' });
    const r = decidiSelezione(gia, [A, B], { tipo: 'accetta' }, nessuna);
    expect(r.cambiati).toBe(1); // A ha già «accetta»: nessun cambiamento
  });

  it('con le buste, un caso senza fascicoli in quelle buste non viene toccato né contato', () => {
    // A tocca b.1 e b.2; C solo b.3
    const r = decidiSelezione(STATO_VUOTO, [A, C], { tipo: 'mantieni' }, new Set(['b.2']));
    expect(r.cambiati).toBe(1);
    expect(r.fuori).toBe(1);
    expect(r.stato.fascicoli[chiaveCaso(C)]).toBeUndefined();
  });

  it('togliere la scelta in una busta spezza la scelta di caso: gli altri fascicoli la conservano', () => {
    const s = decidiCaso(STATO_VUOTO, A, { tipo: 'accetta' }); // A: riga 3 (b.1), riga 9 (b.2)
    const r = decidiSelezione(s, [A], null, new Set(['b.2']));
    expect(r.cambiati).toBe(1);
    expect(r.stato.casi[chiaveCaso(A)]).toBeUndefined();
    expect(r.stato.fascicoli[chiaveCaso(A)]).toEqual({ 3: { tipo: 'accetta' } });
    expect(decisoIn(A, r.stato, new Set(['b.2']))).toBe(false);
    expect(decisoIn(A, r.stato, new Set(['b.1']))).toBe(true);
  });
});

describe('ordine per tipo', () => {
  it('un caso appena deciso (in «recenti») resta al suo posto finché non cambia la vista', () => {
    const s = decidiCaso(STATO_VUOTO, A, { tipo: 'accetta' });
    const recenti = new Set([chiaveCaso(A)]);
    const l = elenco(tutti, 'Tab', F({ stato: 'tutti' }), s, buste, 'tipo', recenti);
    expect(chiavi(l)).toEqual(['d’Africa', 'de Rossi', 'Parigi', 'n.d.']);
  });
});

describe('un solo ordine dei tipi (elenco e voci della mappa)', () => {
  it('è quello di prima apparizione nei casi del foglio: gli altri fogli e il luogo di conservazione non contano', () => {
    const Y = caso('luoghiCitati', 'luogo.estero', 'altrove', 'x', [f(1, 'b.1')], 'Altro');
    const pos = ordineTipi([Y, D, A, B, C, L, X], 'Tab');
    expect([chiaveTipo(A), chiaveTipo(B), chiaveTipo(D)].sort((a, b) => pos(a) - pos(b))).toEqual([chiaveTipo(D), chiaveTipo(A), chiaveTipo(B)]);
    // un tipo senza casi nel foglio (per esempio con sole correzioni sicure) va dopo tutti gli altri
    expect(pos('titolo|testo.spazi')).toBeGreaterThan(pos(chiaveTipo(B)));
    expect(pos(chiaveTipo(L))).toBe(pos('titolo|testo.spazi'));
  });
  it('l’elenco per tipo lo segue, anche se un altro foglio ha i tipi in un altro ordine', () => {
    const Y = caso('luoghiCitati', 'luogo.estero', 'altrove', 'x', [f(1, 'b.1')], 'Altro');
    expect(chiavi(elenco([Y, A, B, C, D], 'Tab', FILTRO_INIZIALE, STATO_VUOTO, buste, 'tipo'))).toEqual(['d’Africa', 'de Rossi', 'Parigi', 'n.d.']);
  });
});

describe('prossimoDaDecidere: l’unico caso rimasto è il corrente', () => {
  it('lo rimette a fuoco senza dire che riparte dall’inizio', () => {
    const s = decidiSelezione(STATO_VUOTO, [A, B], { tipo: 'mantieni' }, nessuna).stato; // resta da decidere solo C
    expect(prossimoDaDecidere([A, B, C], chiaveCaso(C), s, nessuna)).toEqual({ chiave: chiaveCaso(C), riparte: false });
    expect(prossimoDaDecidere([A, B, C], chiaveCaso(A), s, nessuna)).toEqual({ chiave: chiaveCaso(C), riparte: false });
  });
});

function decidiTutti3(s: typeof STATO_VUOTO) {
  return decidiSelezione(s, [A, B, C], { tipo: 'mantieni' }, nessuna).stato;
}
