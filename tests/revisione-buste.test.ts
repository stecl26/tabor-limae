import { describe, expect, it } from 'vitest';
import { elaboraDati } from '../src/ui/elabora-diretto';
import { xlsxDi } from './fixtures/xlsx';

const bustaDeiCasi = (e: Awaited<ReturnType<typeof elaboraDati>>) =>
  new Set(e.revisione.casi.flatMap((c) => c.fascicoli.map((f) => f.busta)));
const bustaDellaGriglia = (e: Awaited<ReturnType<typeof elaboraDati>>) =>
  new Set(e.revisione.fogli.flatMap((f) => f.buste.map((b) => b.busta)));

describe('«Per busta»: ogni caso sta sotto una busta della griglia', () => {
  it('anche se «correggi» cambia la segnatura da «b. 1» a «B. 1»', async () => {
    const dati = await xlsxDi([
      { Segnatura: 'b. 1', Titolo: 'A', Soggettario: 'Amminisrazione' },
      { Segnatura: 'b. 4', Titolo: 'B', 'Estremo remoto': '1644-1650' },
      { Segnatura: '', Titolo: 'C', 'Estremo remoto': '31/02/1650' },
    ]);
    const e = await elaboraDati(dati, 'prova.xlsx', 'correggi');
    expect(e.revisione.casi.length).toBeGreaterThan(0);
    const griglia = bustaDellaGriglia(e);
    for (const b of bustaDeiCasi(e)) expect(griglia.has(b), `busta ${JSON.stringify(b)} dei casi assente dalla griglia ${JSON.stringify([...griglia])}`).toBe(true);
  });

  it('segnatura di soli spazi: il caso sta sotto una busta della griglia', async () => {
    const dati = await xlsxDi([{ Segnatura: '   ', Titolo: 'C', 'Estremo remoto': '31/02/1650' }]);
    const e = await elaboraDati(dati, 'prova.xlsx', 'correggi');
    const griglia = bustaDellaGriglia(e);
    for (const b of bustaDeiCasi(e)) expect(griglia.has(b)).toBe(true);
  });
});
