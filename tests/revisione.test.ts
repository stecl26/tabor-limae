import { describe, expect, it } from 'vitest';
import type { Caso } from '../src/core/casi';
import { SCELTE_ARCHIVIO_VUOTE } from '../src/core/decisioni';
import {
  STATO_VUOTO, chiaveCaso, conteggi, deciso, confronto, decidiCaso, decidiFascicolo, decidiTutti, etichettaCampo, scelteDaRevisione,
} from '../src/ui/revisione-stato';

const caso = (o: Partial<Caso> = {}): Caso => ({
  foglio: 'Tab', campo: 'persone', prima: "d'Africa, Ascia", proposta: "Africa, Ascia d'", certezza: 'probabile', regola: 'persona.particella',
  messaggio: 'La particella passa dopo il nome', celle: 2, applicata: true,
  fascicoli: [
    { riga: 3, segnatura: 'N, b.1, f.2', busta: 'b.1', fascicolo: 'f.2' },
    { riga: 9, segnatura: 'N, b.2, f.7', busta: 'b.2', fascicolo: 'f.7' },
  ],
  ...o,
});

describe('scelteDaRevisione', () => {
  it('senza nessuna scelta restituisce le scelte di partenza', () => {
    expect(scelteDaRevisione([caso()], STATO_VUOTO, SCELTE_ARCHIVIO_VUOTE)).toEqual(SCELTE_ARCHIVIO_VUOTE);
  });
  it('accetta: la scelta è la proposta, per foglio; mantieni: la forma originale; testo: quello scritto', () => {
    const a = caso();
    const b = caso({ campo: 'luoghiCitati', prima: 'Liegi', proposta: 'Liège' });
    const c = caso({ campo: 'estremoRemoto', prima: 'n.d.', proposta: null, certezza: 'dubbia', applicata: false });
    let s = decidiCaso(STATO_VUOTO, a, { tipo: 'accetta' });
    s = decidiCaso(s, b, { tipo: 'mantieni' });
    s = decidiCaso(s, c, { tipo: 'testo', testo: 's.d.' });
    expect(scelteDaRevisione([a, b, c], s, SCELTE_ARCHIVIO_VUOTE).perFoglio).toEqual({
      Tab: { persone: { "d'Africa, Ascia": "Africa, Ascia d'" }, luoghiCitati: { Liegi: 'Liegi' }, estremoRemoto: { 'n.d.': 's.d.' } },
    });
  });
  it('un testo vuoto non è una scelta', () => {
    const c = caso({ proposta: null });
    expect(scelteDaRevisione([c], decidiCaso(STATO_VUOTO, c, { tipo: 'testo', testo: '  ' }), SCELTE_ARCHIVIO_VUOTE)).toEqual(SCELTE_ARCHIVIO_VUOTE);
  });
  it('una scelta su un solo fascicolo diventa una scelta di fascicolo', () => {
    const a = caso();
    const s = decidiFascicolo(STATO_VUOTO, a, 9, { tipo: 'mantieni' });
    expect(scelteDaRevisione([a], s, SCELTE_ARCHIVIO_VUOTE).fascicoli).toEqual({
      Tab: [{ riga: 9, campo: 'persone', prima: "d'Africa, Ascia", scelta: "d'Africa, Ascia" }],
    });
  });
  it('il caso e un suo fascicolo diversi: valgono entrambi', () => {
    const a = caso();
    let s = decidiCaso(STATO_VUOTO, a, { tipo: 'accetta' });
    s = decidiFascicolo(s, a, 3, { tipo: 'mantieni' });
    const r = scelteDaRevisione([a], s, SCELTE_ARCHIVIO_VUOTE);
    expect(r.perFoglio['Tab']?.['persone']).toEqual({ "d'Africa, Ascia": "Africa, Ascia d'" });
    expect(r.fascicoli['Tab']).toHaveLength(1);
  });
  it('le scelte già nel file restano, quelle nuove le sostituiscono per lo stesso caso', () => {
    const base = { comuni: {}, perFoglio: { Tab: { lingua: { x: 'y' }, persone: { "d'Africa, Ascia": 'vecchia' } } }, fascicoli: {} };
    const a = caso();
    const r = scelteDaRevisione([a], decidiCaso(STATO_VUOTO, a, { tipo: 'accetta' }), base);
    expect(r.perFoglio['Tab']).toEqual({ lingua: { x: 'y' }, persone: { "d'Africa, Ascia": "Africa, Ascia d'" } });
    expect(base.perFoglio['Tab']?.persone).toEqual({ "d'Africa, Ascia": 'vecchia' }); // non si modifica l'originale
  });
  it('annullare una scelta la toglie', () => {
    const a = caso();
    const s = decidiCaso(decidiCaso(STATO_VUOTO, a, { tipo: 'accetta' }), a, null);
    expect(scelteDaRevisione([a], s, SCELTE_ARCHIVIO_VUOTE)).toEqual(SCELTE_ARCHIVIO_VUOTE);
    expect(Object.keys(s.casi)).toEqual([]);
  });
});

describe('decidiTutti', () => {
  it('«accetta tutte le probabili» tocca solo i casi con proposta e certezza probabile', () => {
    const p = caso();
    const d = caso({ campo: 'estremoRemoto', prima: 'n.d.', proposta: null, certezza: 'dubbia', applicata: false });
    const s = decidiTutti(STATO_VUOTO, [p, d], (c) => c.certezza === 'probabile' && c.proposta !== null, { tipo: 'accetta' });
    expect(Object.keys(s.casi)).toEqual([chiaveCaso(p)]);
  });
});

describe('conteggi', () => {
  it('fascicoli e casi ancora da rivedere, contando le scelte già nel file tra i fatti', () => {
    const a = caso();
    const b = caso({ campo: 'luoghiCitati', prima: 'Liegi', proposta: 'Liège', fascicoli: [{ riga: 3, segnatura: 'N, b.1, f.2', busta: 'b.1', fascicolo: 'f.2' }] });
    const s = decidiCaso(STATO_VUOTO, a, { tipo: 'accetta' });
    expect(conteggi([a, b], s, 4)).toMatchObject({ casi: 2, decisi: 1, restano: 1, fascicoliDaRivedere: 1, totale: 6 });
  });
});

describe('caso deciso fascicolo per fascicolo', () => {
  it('con una scelta per ogni fascicolo toccato il caso è deciso e il conteggio scende', () => {
    const c = caso();
    let st = decidiFascicolo(STATO_VUOTO, c, 3, { tipo: 'accetta' });
    expect(deciso(c, st)).toBe(false);
    expect(conteggi([c], st, 0)).toMatchObject({ restano: 1, decisi: 0 });
    st = decidiFascicolo(st, c, 9, { tipo: 'mantieni' });
    expect(deciso(c, st)).toBe(true);
    expect(conteggi([c], st, 0)).toMatchObject({ restano: 0, decisi: 1, fascicoliDaRivedere: 0 });
  });
});

describe('conteggi e luogo di conservazione', () => {
  it('la decisione sul luogo di conservazione conta tra i casi ma non tra i fascicoli da rivedere', () => {
    const lc = caso({ campo: 'luogoConservazione', prima: 'Archivio X', proposta: 'Napoli' });
    expect(conteggi([lc], STATO_VUOTO, 0)).toMatchObject({ restano: 1, fascicoliDaRivedere: 0 });
  });
});

describe('confronto', () => {
  it('valore semplice: prima e dopo', () => {
    expect(confronto('Liegi', 'Liège')).toEqual({ tipo: 'semplice', prima: 'Liegi', dopo: 'Liège' });
  });
  it('senza proposta', () => {
    expect(confronto('n.d.', null)).toEqual({ tipo: 'senza-proposta', prima: 'n.d.' });
  });
  it('elenchi con «|»: solo le voci tolte e aggiunte', () => {
    expect(confronto('A|B|C', 'A|C|D')).toEqual({ tipo: 'elenco', tolte: ['B'], aggiunte: ['D'], voci: 3, riordinato: false });
  });
  it('stesse voci, ordine diverso: riordinato', () => {
    expect(confronto('B|A', 'A|B')).toEqual({ tipo: 'elenco', tolte: [], aggiunte: [], voci: 2, riordinato: true });
  });
});

describe('etichettaCampo', () => {
  it('usa l’intestazione ufficiale della colonna', () => {
    expect(etichettaCampo('luogoConservazione').rendi('it')).toBe('Luogo di conservazione');
    expect(etichettaCampo('luogoConservazione').rendi('en')).toBe('Place of conservation');
    expect(etichettaCampo('persone').rendi('it')).toBe('Persone citate o indicizzate');
  });
});
