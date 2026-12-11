import { describe, expect, it } from 'vitest';
import { nomeRegola } from '../src/ui/nomi-regole';

describe('nomi leggibili delle regole', () => {
  it('«decisione» (una scelta già presa dal curatore) non si mostra come codice grezzo', () => {
    expect(nomeRegola('decisione').rendi('it')).toBe('Scelta già presa');
    expect(nomeRegola('decisione').rendi('en')).toBe('Choice already made');
  });

  it('il codice interno di un’eccezione non si mostra: resta «Eccezione nota»', () => {
    expect(nomeRegola('eccezione.senato-nizza').rendi('it')).toBe('Eccezione nota');
    expect(nomeRegola('eccezione.senato-nizza').rendi('en')).toBe('Known exception');
  });
});
