import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { leggiTabella } from '../../src/io/xlsx';
import { scriviTabXlsx } from '../../strumenti/portale/scrivi-tab';
import { riga } from '../fixtures/tabelle';

describe('scriviTabXlsx', () => {
  it('rilegge le stesse righe, 28 colonne, spazi e numeri come testo', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'tab-'));
    const p = join(dir, 'prova.xlsx');
    const righe = [
      riga({ segnatura: 'Archivio, b. 1, fasc. 1', titolo: 'Atti', estremoRemoto: '1719', luoghiCitati: 'Samoggia |Bologna', regesto: 'uno\n\ndue' }),
      riga({ segnatura: 'Archivio, b. 1, fasc. 2', altezza: '194' }),
    ];
    await scriviTabXlsx(righe, p);
    const [t] = await leggiTabella(await readFile(p), 'prova.xlsx');
    expect(t!.righe).toEqual(righe);
    expect(t!.extra).toEqual([]);
    expect(t!.generazione).toBe('nuovo');
  });
});
