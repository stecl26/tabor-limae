import { describe, expect, it } from 'vitest';
import { CAMPI } from '../src/core/tipi';

describe('CAMPI', () => {
  it('contiene i 28 campi canonici', () => {
    expect(CAMPI.length).toBe(28);
  });

  it('comincia da segnatura e finisce con idImmagine', () => {
    expect(CAMPI[0]).toBe('segnatura');
    expect(CAMPI[27]).toBe('idImmagine');
  });

  it('non ha duplicati', () => {
    expect(new Set(CAMPI).size).toBe(CAMPI.length);
  });
});
