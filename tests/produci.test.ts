import { describe, expect, it } from 'vitest';
import { xlsxDi } from './fixtures/xlsx';
import { elaboraDati } from '../src/ui/elabora-diretto';
import { conDecisioni } from '../src/ui/regole-incorporate';
import { EXTRA_VUOTO } from '../src/ui/tipi-ui';

/** L'analisi non costruisce gli xlsx: si costruiscono al clic su «Scarica» (`extra.produci`). */
describe('elaboraDati: quali xlsx costruisce', () => {
  const dati = () => xlsxDi([{ Segnatura: 'B. 1', Titolo: 'T', 'Estremo remoto': 'boh' }]);
  const pesi = (e: Awaited<ReturnType<typeof elaboraDati>>) => [e.xlsx.byteLength, e.xlsxPulito.byteLength, e.xlsxEvidenziato.byteLength].map((n) => n > 0);

  it('con produci vuoto non ne costruisce nessuno', async () => {
    const e = await elaboraDati(await dati(), 'prova.xlsx', 'correggi', conDecisioni(null), undefined, { ...EXTRA_VUOTO, produci: [] });
    expect(pesi(e)).toEqual([false, false, false]);
  });

  it('con produci [pulito] costruisce solo il file pulito', async () => {
    const e = await elaboraDati(await dati(), 'prova.xlsx', 'correggi', conDecisioni(null), undefined, { ...EXTRA_VUOTO, produci: ['pulito'] });
    expect(pesi(e)).toEqual([false, true, false]);
  });

  it('senza produci li costruisce tutti', async () => {
    const e = await elaboraDati(await dati(), 'prova.xlsx', 'correggi');
    expect(pesi(e)).toEqual([true, true, true]);
  });
});
