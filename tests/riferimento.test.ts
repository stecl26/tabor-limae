import { describe, expect, it } from 'vitest';
import { caricaRiferimento, type Riferimento } from '../src/core/riferimento';

const vuoto = { persona: [], luogo: [], organizzazione: [], soggettario: [], evento: [] };

describe('caricaRiferimento', () => {
  it('testo vuoto → null', () => {
    expect(caricaRiferimento('')).toBeNull();
    expect(caricaRiferimento('  \n')).toBeNull();
  });
  it('JSON non valido o forma sbagliata → errore che nomina il problema', () => {
    expect(() => caricaRiferimento('{')).toThrow(/riferimento/i);
    expect(() => caricaRiferimento('{}')).toThrow(/versione/);
    expect(() => caricaRiferimento(JSON.stringify({ versione: 1, data: '2026-12-07', entita: { persona: [] }, archivi: [] }))).toThrow(/luogo/);
  });
  it('un riferimento ben formato viene letto uguale (anche «Clero» con due entità)', () => {
    const r: Riferimento = {
      versione: 1,
      data: '2026-12-07',
      entita: { ...vuoto, soggettario: [{ forma: 'Clero', schede: 39, entita: 2 }] },
      archivi: [{ nome: 'Modena, Archivio di Stato', schede: 2, chiavi: ['1|1', '1|2'] }],
    };
    expect(caricaRiferimento(JSON.stringify(r))).toEqual(r);
  });
});
