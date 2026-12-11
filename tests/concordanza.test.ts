import { describe, expect, it } from 'vitest';
import { aggettivoDi, controllaConcordanza, formaAttesa, lemmaTipologia } from '../src/core/controlli/concordanza';

describe('concordanza del supporto', () => {
  it('forme attese', () => {
    expect(formaAttesa('cartaceo', 'f', 'p')).toBe('cartacee');
    expect(formaAttesa('pergamenaceo', 'm', 'p')).toBe('pergamenacei');
    expect(formaAttesa('membranaceo', 'f', 's')).toBe('membranacea');
  });
  it('lemmi', () => {
    expect(lemmaTipologia('filza')).toEqual({ genere: 'f', numero: 's' });
    expect(lemmaTipologia('registro cartaceo')).toEqual({ genere: 'm', numero: 's' });
    expect(lemmaTipologia('carte sciolte')).toEqual({ genere: 'f', numero: 'p' });
    expect(lemmaTipologia('unità')).toBeNull();
    expect(lemmaTipologia('')).toBeNull();
  });
  it('aggettivo di una forma flessa', () => {
    expect(aggettivoDi('cartacee')).toBe('cartaceo');
    expect(aggettivoDi('Pergamenacea')).toBe('pergamenaceo');
    expect(aggettivoDi('cartacio')).toBeNull();
  });
  it('propone la forma concordata', () => {
    const r = controllaConcordanza('filza', 'cartaceo');
    expect(r.valore).toBe('cartacea');
    expect(r.esiti).toEqual([expect.objectContaining({ regola: 'supporto.concordanza', certezza: 'probabile', prima: 'cartaceo', dopo: 'cartacea', campo: 'supportoMateriale' })]);
    expect(controllaConcordanza('faldone', 'cartacee').valore).toBe('cartaceo');
  });
  it('nessun esito se concorda, se la tipologia è vuota o sconosciuta', () => {
    expect(controllaConcordanza('carte', 'cartacee').esiti).toEqual([]);
    expect(controllaConcordanza('registro', 'pergamenaceo; cartaceo').esiti).toEqual([]);
    expect(controllaConcordanza('', 'cartacea').esiti).toEqual([]);
    expect(controllaConcordanza('unità', 'cartacee').esiti).toEqual([]);
  });
  it('più voci: solo quella che non concorda', () => {
    const r = controllaConcordanza('filza', 'pergamenacea; cartaceo');
    expect(r.valore).toBe('pergamenacea; cartacea');
    expect(r.esiti).toHaveLength(1);
  });
});
