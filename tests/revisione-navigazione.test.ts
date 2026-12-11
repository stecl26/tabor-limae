import { describe, expect, it } from 'vitest';
import type { Caso } from '../src/core/casi';
import { STATO_VUOTO, decidiCaso, decidiFascicolo } from '../src/ui/revisione-stato';
import {
  TIPI_IDENTITA, bustaDaChiave, chiaveBusta, contaPassi, effettoDelGruppo, passiDisponibili, passoDopoIlLavoro, passoSeguente, prossimaUnita, serveConferma, statoCaso,
  type UnitaLavoro,
} from '../src/ui/revisione-navigazione';

const fasc = (riga: number, busta: string | null) => ({ riga, segnatura: `Arch, ${busta ?? 'x'}, f.${riga}`, busta, fascicolo: `f.${riga}` });
const caso = (campo: Caso['campo'], prima: string, regola: string, fascicoli: ReturnType<typeof fasc>[], proposta: string | null = 'P'): Caso =>
  ({ foglio: 'Tab', campo, prima, proposta, certezza: 'probabile', regola, messaggio: 'm', celle: fascicoli.length, applicata: false, fascicoli });

const particella = caso('persone', "d'Africa, Ascia", 'persona.particella', [fasc(3, 'b.1'), fasc(9, 'b.2')]);
const varianti = caso('persone', 'Rossi', 'persona.varianti', [fasc(4, 'b.1'), fasc(5, 'b.2'), fasc(6, 'b.2')]);
const luogo = caso('luogoConservazione', 'Archivio X', 'luogo.lista', [fasc(3, 'b.1')]);

describe('passi', () => {
  it('il luogo di conservazione compare solo se c’è', () => {
    expect(passiDisponibili({ conLuogo: false })).toEqual(['panoramica', 'tipi', 'buste', 'previsione', 'scarico']);
    expect(passiDisponibili({ conLuogo: true })).toContain('luogo');
  });
  it('il passo seguente segue l’ordine del menu e finisce allo scarico', () => {
    expect(passoSeguente(passiDisponibili({ conLuogo: true }), 'panoramica')).toBe('luogo');
    expect(passoSeguente(passiDisponibili({ conLuogo: false }), 'panoramica')).toBe('tipi');
    expect(passoSeguente(passiDisponibili({ conLuogo: false }), 'scarico')).toBeNull();
  });
});

describe('chiave della busta', () => {
  it('distingue «senza busta» da «senza nome»', () => {
    expect(bustaDaChiave(chiaveBusta(null))).toBeNull();
    expect(bustaDaChiave(chiaveBusta(''))).toBe('');
    expect(chiaveBusta(null)).not.toBe(chiaveBusta(''));
  });
});

describe('stato di un caso', () => {
  it('è in parte quando solo alcuni fascicoli hanno la loro scelta', () => {
    const s = decidiFascicolo(STATO_VUOTO, varianti, 4, { tipo: 'accetta' });
    expect(statoCaso(varianti, s)).toEqual({ tipo: 'in-parte', fatti: 1, di: 3 });
  });
  it('è deciso con una scelta sul caso e aperto senza scelte', () => {
    expect(statoCaso(varianti, decidiCaso(STATO_VUOTO, varianti, { tipo: 'mantieni' }))).toEqual({ tipo: 'deciso' });
    expect(statoCaso(varianti, STATO_VUOTO)).toEqual({ tipo: 'aperto' });
  });
});

describe('conta dei passi', () => {
  it('tipi e buste contano gli stessi casi, anche se un caso sta in due buste', () => {
    const k = contaPassi([particella, varianti, luogo], 'Tab', STATO_VUOTO);
    expect(k).toMatchObject({ tipi: 2, buste: 2, luogo: 1, fatti: 0, totale: 3 });
    const s = decidiFascicolo(STATO_VUOTO, varianti, 4, { tipo: 'accetta' });
    const k2 = contaPassi([particella, varianti, luogo], 'Tab', s);
    expect(k2.tipi).toBe(k2.buste);
    expect(k2.tipi).toBe(2);
  });
  it('un caso deciso scala tipi, buste e fatti', () => {
    const s = decidiCaso(STATO_VUOTO, particella, { tipo: 'accetta' });
    expect(contaPassi([particella, varianti, luogo], 'Tab', s)).toMatchObject({ tipi: 1, buste: 1, fatti: 1, totale: 3 });
  });
});

describe('conferma nei tipi di identità', () => {
  it('serve per le varianti della stessa persona, non per le particelle', () => {
    expect(TIPI_IDENTITA.has('persona.varianti')).toBe(true);
    expect(serveConferma(varianti)).toBe(true);
    expect(serveConferma(particella)).toBe(false);
  });
  it('l’effetto conta buste e fascicoli, tutti o solo quelli delle buste date', () => {
    expect(effettoDelGruppo([varianti], new Set())).toEqual({ fascicoli: 3, buste: ['b.1', 'b.2'] });
    expect(effettoDelGruppo([varianti], new Set<string | null>(['b.2']))).toEqual({ fascicoli: 2, buste: ['b.2'] });
  });
});

describe('dopo un tipo o una busta, dove si prosegue', () => {
  const u = (chiave: string, daDecidere: number): UnitaLavoro => ({ chiave, nome: chiave, casi: 3, daDecidere });
  it('la prossima unità con lavoro da fare salta quelle già decise', () => {
    expect(prossimaUnita([u('a', 1), u('b', 0), u('c', 2)], 'a')?.chiave).toBe('c');
  });
  it('in fondo all’elenco riparte dall’inizio, senza tornare sulla corrente', () => {
    expect(prossimaUnita([u('a', 2), u('b', 0), u('c', 0)], 'c')?.chiave).toBe('a');
    expect(prossimaUnita([u('a', 2), u('b', 0)], 'a')).toBeNull();
  });
  it('senza unità corrente propone la prima da fare', () => {
    expect(prossimaUnita([u('a', 0), u('b', 4)], null)?.chiave).toBe('b');
  });
  it('se è tutto deciso non propone niente', () => {
    expect(prossimaUnita([u('a', 0), u('b', 0)], 'a')).toBeNull();
    expect(prossimaUnita([], null)).toBeNull();
  });
  it('dai tipi e dalle buste si va alla previsione, non all’altro modo che mostra gli stessi casi', () => {
    const passi = passiDisponibili({ conLuogo: true });
    expect(passoDopoIlLavoro(passi, 'tipi')).toBe('previsione');
    expect(passoDopoIlLavoro(passi, 'buste')).toBe('previsione');
    expect(passoDopoIlLavoro(passi, 'panoramica')).toBe('luogo');
    expect(passoDopoIlLavoro(passi, 'previsione')).toBe('scarico');
  });
});
