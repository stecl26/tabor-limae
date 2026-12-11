import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { decomprimi, MSG_NON_DECOMPRIMO } from '../src/ui/gzip';
import { ErroreUtente } from '../src/ui/tipi-ui';

describe('gzip dei dati incorporati', () => {
  it('rende il testo originale, accenti compresi', async () => {
    const testo = JSON.stringify({ luogo: 'València', altro: 'Αθήνα' }).repeat(50);
    expect(await decomprimi(gzipSync(testo).toString('base64'))).toBe(testo);
  });

  it('la stringa vuota (dato assente) resta vuota', async () => {
    expect(await decomprimi('')).toBe('');
  });

  it('dati rovinati danno un messaggio per l’utente, non un errore tecnico', async () => {
    await expect(decomprimi('AAAA')).rejects.toThrow(ErroreUtente);
    await expect(decomprimi('AAAA')).rejects.toThrow(MSG_NON_DECOMPRIMO);
  });
});
