import { describe, expect, it } from 'vitest';
import type { Riferimento, TipoEntita, VoceRiferimento } from '../src/core/riferimento';
import { creaIndice, riconcilia } from '../src/core/riconciliazione';

const rif = (entita: Partial<Record<TipoEntita, VoceRiferimento[]>>): Riferimento => ({
  versione: 1,
  data: '2026-12-07',
  entita: { persona: [], luogo: [], organizzazione: [], soggettario: [], evento: [], ...entita },
  archivi: [],
});
const v = (forma: string, schede = 1, entita = 1): VoceRiferimento => ({ forma, schede, entita });

describe('riconcilia', () => {
  it('identico mantiene gli spazi: «Samoggia » contro «Samoggia » è identico', () => {
    const i = creaIndice(rif({ luogo: [v('Samoggia ')] }));
    expect(riconcilia(i, 'luogo', 'Samoggia ')).toMatchObject({ classe: 'identico', ambigua: false });
  });
  it('pulita contro sporca → uguale-a-meno-di / spazi', () => {
    const i = creaIndice(rif({ luogo: [v('Samoggia ')] }));
    const r = riconcilia(i, 'luogo', 'Samoggia');
    expect(r).toMatchObject({ classe: 'uguale-a-meno-di', motivo: 'spazi' });
    expect(r.trovate.map((t) => t.forma)).toEqual(['Samoggia ']);
  });
  it('sporca contro pulita → uguale-a-meno-di / spazi', () => {
    const i = creaIndice(rif({ luogo: [v('Camposanto')] }));
    expect(riconcilia(i, 'luogo', 'Camposanto ')).toMatchObject({ classe: 'uguale-a-meno-di', motivo: 'spazi' });
    expect(riconcilia(i, 'luogo', 'Campo  santo')).toMatchObject({ classe: 'simile', motivo: 'distanza' });
  });
  it('«Clero» con due entità → identico e ambigua', () => {
    const i = creaIndice(rif({ soggettario: [v('Clero', 39, 2)] }));
    const r = riconcilia(i, 'soggettario', 'Clero');
    expect(r).toMatchObject({ classe: 'identico', ambigua: true });
    expect(r.trovate).toEqual([{ forma: 'Clero', schede: 39, entita: 2 }]);
  });
  it('maiuscole e accenti', () => {
    const i = creaIndice(rif({ luogo: [v('Kraków')] }));
    expect(riconcilia(i, 'luogo', 'KRAKOW')).toMatchObject({ classe: 'uguale-a-meno-di', motivo: 'maiuscole-accenti' });
  });
  it('punteggiatura e apostrofi tipografici', () => {
    const i = creaIndice(rif({ persona: [v("Dell'Orto, Giovanni")] }));
    expect(riconcilia(i, 'persona', 'Dell’Orto Giovanni')).toMatchObject({ classe: 'uguale-a-meno-di', motivo: 'punteggiatura' });
  });
  it('ordine del nome (solo persone)', () => {
    const i = creaIndice(rif({ persona: [v('di Savoia, Ludovico I (duca di Savoia)'), v('di Savoia, Ludovico I')], luogo: [v('Pavia Antica')] }));
    expect(riconcilia(i, 'persona', 'Ludovico I di Savoia')).toMatchObject({ classe: 'uguale-a-meno-di', motivo: 'ordine-nome' });
    expect(riconcilia(i, 'luogo', 'Antica Pavia')).toMatchObject({ classe: 'nuovo' });
  });
  it('Ludovico I contro Ludovico II non è simile', () => {
    const i = creaIndice(rif({ persona: [v('Ludovico II')], luogo: [v('Strada 12')] }));
    expect(riconcilia(i, 'persona', 'Ludovico I').classe).toBe('nuovo');
    expect(riconcilia(i, 'luogo', 'Strada 13').classe).toBe('nuovo');
    expect(riconcilia(i, 'luogo', 'Strade 12').classe).toBe('simile');
  });
  it('refuso a distanza 1 su voce lunga è simile; su voce di 4 lettere è nuova', () => {
    const i = creaIndice(rif({ persona: [v('Rossignoli, Mario', 5), v('Rossignolo, Mario', 2)], luogo: [v('Pisa'), v('Pavia')] }));
    const r = riconcilia(i, 'persona', 'Rosignoli, Mario');
    expect(r).toMatchObject({ classe: 'simile', motivo: 'distanza' });
    expect(r.trovate[0]?.forma).toBe('Rossignoli, Mario'); // la più diffusa prima
    expect(riconcilia(i, 'luogo', 'Pasa').classe).toBe('nuovo');
  });
  it('trasposizione = distanza 1', () => {
    const i = creaIndice(rif({ persona: [v('Bartolomei, Giovanni')] }));
    expect(riconcilia(i, 'persona', 'Bartolomie, Giovanni').classe).toBe('simile');
  });
  it('qualificazione: «Cesena» e «Cesena (FC)»', () => {
    const i = creaIndice(rif({ luogo: [v('Cesena (FC)'), v('Pisa (PI)')] }));
    expect(riconcilia(i, 'luogo', 'Cesena')).toMatchObject({ classe: 'simile', motivo: 'qualificazione' });
    expect(riconcilia(i, 'luogo', 'Pisa')).toMatchObject({ classe: 'simile', motivo: 'qualificazione' });
    const j = creaIndice(rif({ luogo: [v('Cesena')] }));
    expect(riconcilia(j, 'luogo', 'Cesena (FC)')).toMatchObject({ classe: 'simile', motivo: 'qualificazione' });
  });
  it('massimo 3 candidate', () => {
    const i = creaIndice(rif({ persona: ['Rossignoli, Mario', 'Rossignolo, Mario', 'Rossignole, Mario', 'Rossignolu, Mario', 'Rossignolt, Mario'].map((f, k) => v(f, k + 1)) }));
    expect(riconcilia(i, 'persona', 'Rossignoli, Mario ').trovate.length).toBeLessThanOrEqual(3);
    expect(riconcilia(i, 'persona', 'Rossignoly, Mario').trovate).toHaveLength(3);
  });
  it('voce vuota → nuovo senza trovate; riferimento vuoto non cade', () => {
    const i = creaIndice(rif({}));
    expect(riconcilia(i, 'persona', '')).toEqual({ classe: 'nuovo', trovate: [], ambigua: false });
    expect(riconcilia(i, 'persona', '   ').classe).toBe('nuovo');
  });
  it('prestazioni: 2.000 voci contro 12.800 persone in meno di 2 secondi', () => {
    let seme = 7;
    const casuale = (n: number) => (seme = (seme * 1103515245 + 12345) % 2147483648) % n;
    const lettere = 'abcdefghilmnopqrstuvz';
    const parola = () => Array.from({ length: 4 + casuale(6) }, () => lettere[casuale(lettere.length)]).join('');
    const nomi = Array.from({ length: 12800 }, () => `${parola()}, ${parola()}`);
    const i = creaIndice(rif({ persona: nomi.map((f) => v(f)) }));
    const t0 = performance.now();
    for (let k = 0; k < 2000; k++) riconcilia(i, 'persona', k % 2 ? (nomi[casuale(nomi.length)] as string).replace('a', 'o') : `${parola()}, ${parola()}`);
    expect(performance.now() - t0).toBeLessThan(2000);
  });
});

describe('riconcilia: strette sulle «simile» (9/12, dal collaudo della previsione)', () => {
  it('qualificazione: due parentesi diverse sono persone diverse, non una stessa voce scritta in due modi', () => {
    const i = creaIndice(rif({ persona: [v('Silvestro (santo)'), v('Fontana, Domenico (frate)')], luogo: [v('Massa (Massa-Carrara)')] }));
    expect(riconcilia(i, 'persona', 'Silvestro (di Bastiano)').classe).toBe('nuovo');
    // una forma senza parentesi contro una con parentesi resta simile, nei due versi
    expect(riconcilia(i, 'persona', 'Fontana, Domenico')).toMatchObject({ classe: 'simile', motivo: 'qualificazione' });
    expect(riconcilia(i, 'luogo', 'Massa')).toMatchObject({ classe: 'simile', motivo: 'qualificazione' });
    const j = creaIndice(rif({ persona: [v('Silvestro')] }));
    expect(riconcilia(j, 'persona', 'Silvestro (di Bastiano)')).toMatchObject({ classe: 'simile', motivo: 'qualificazione' });
  });
  it('qualificazione: uno spazio in fondo alla voce non la fa passare per qualificata', () => {
    const i = creaIndice(rif({ luogo: [v('Colorno (Parma)')] }));
    expect(riconcilia(i, 'luogo', 'Colorno ')).toMatchObject({ classe: 'simile', motivo: 'qualificazione' });
  });
  it('persone: la distanza conta solo con lo stesso nome di battesimo e un cognome di almeno 7 lettere', () => {
    const i = creaIndice(rif({ persona: [v('Rossignoli, Mario'), v('Poli, Giovanni'), v('Bianchi, Giovanni')] }));
    // refuso nel cognome lungo, stesso nome: simile
    expect(riconcilia(i, 'persona', 'Rosignoli, Mario')).toMatchObject({ classe: 'simile', motivo: 'distanza' });
    // cognome corto: troppi cognomi diversi a una lettera di distanza
    expect(riconcilia(i, 'persona', 'Pola, Giovanni').classe).toBe('nuovo');
    // stesso cognome lungo, nome diverso: un'altra persona
    expect(riconcilia(i, 'persona', 'Bianchi, Giovanna').classe).toBe('nuovo');
    // senza virgola non si distingue il cognome: nessuna distanza
    expect(riconcilia(i, 'persona', 'Rosignoli Mario').classe).toBe('nuovo');
  });
  it('luoghi: la distanza resta com’è (Rossano/Fossano è comunque un caso da guardare)', () => {
    const i = creaIndice(rif({ luogo: [v('Bagnacavallo')] }));
    expect(riconcilia(i, 'luogo', 'Bagnocavallo')).toMatchObject({ classe: 'simile', motivo: 'distanza' });
  });
});
