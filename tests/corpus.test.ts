import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import ExcelJS from 'exceljs';
import { caricaRegoleDaCartella } from '../src/core/regole-node';
import type { Regole } from '../src/core/regole';
import { collaudaCorpus, collaudaFile } from '../strumenti/collaudo/corpus';

let regole: Regole;
let cartella: string;

async function xlsx(righe: unknown[][], altri: Record<string, unknown[][]> = {}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Tab');
  for (const r of righe) ws.addRow(r);
  for (const [nome, rr] of Object.entries(altri)) {
    const w = wb.addWorksheet(nome);
    for (const r of rr) w.addRow(r);
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

beforeAll(async () => {
  regole = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
  cartella = await mkdtemp(join(tmpdir(), 'corpus-'));
  await writeFile(
    join(cartella, 'buono.xlsx'),
    await xlsx([
      ['Segnatura', 'Lingua', 'Soggettario', 'Persone citate o indicizzate', 'Colonna in più'],
      ['b. 1', 'Italiano|Latino', 'Magia|Eresia', 'Beatrice da Vicenza', 'x'],
      [],
      ['b. 2', '', 'Eresia*', 'Rossi , Mario', ''],
      ['', '', '', '', 'solo extra'],
    ]),
  );
  await writeFile(join(cartella, 'senza-tab.xlsx'), await xlsx([['Luogo', 'Coordinate'], ['Modena', '44,10']]));
  await writeFile(join(cartella, 'rotto.xlsx'), 'non sono un xlsx');
});

afterAll(async () => {
  await rm(cartella, { recursive: true, force: true });
});

describe('collaudaFile', () => {
  it('un file Tab: nessun problema, righe e colonne non mappate conservate, idempotente', async () => {
    const e = await collaudaFile(join(cartella, 'buono.xlsx'), cartella, regole);
    expect(e.problemi).toEqual([]);
    expect(e.fogli).toHaveLength(1);
    expect(e.fogli[0]).toMatchObject({ foglio: 'Tab', righe: 3, colonneNonMappate: ['Colonna in più'] });
    expect(e.fogli[0]!.sicure.length).toBeGreaterThan(0);
    // la riga con il solo valore extra resta vuota nel foglio dati: è una nota, non un problema
    expect(e.note.join(' ')).toMatch(/1 righe con valori solo in colonne non mappate/);
  });
  it('colonna «nuove»: vuota senza riferimento, un numero con un riferimento', async () => {
    expect((await collaudaFile(join(cartella, 'buono.xlsx'), cartella, regole)).fogli[0]!.nuove).toBeNull();
    const vuoto = { versione: 1 as const, data: 'd', entita: { persona: [], luogo: [], organizzazione: [], soggettario: [], evento: [] }, archivi: [] };
    const n = (await collaudaFile(join(cartella, 'buono.xlsx'), cartella, regole, vuoto)).fogli[0]!.nuove;
    expect(typeof n).toBe('number');
  });
  it('un file senza fogli Tab: nota, nessun problema', async () => {
    const e = await collaudaFile(join(cartella, 'senza-tab.xlsx'), cartella, regole);
    expect(e.problemi).toEqual([]);
    expect(e.note.join(' ')).toMatch(/Nessun foglio Tab/);
  });
  it('un file illeggibile: problema registrato, nessuna eccezione', async () => {
    const e = await collaudaFile(join(cartella, 'rotto.xlsx'), cartella, regole);
    expect(e.problemi.join(' ')).toMatch(/^Eccezione/);
  });
});

describe('collaudaCorpus', () => {
  it('legge solo le cartelle del corpus e conta i problemi', async () => {
    const radice = await mkdtemp(join(tmpdir(), 'corpus-radice-'));
    try {
      const { mkdir, copyFile } = await import('node:fs/promises');
      await mkdir(join(radice, 'Tab Completi', 'A'), { recursive: true });
      await mkdir(join(radice, 'Tribunali locali'), { recursive: true });
      await mkdir(join(radice, 'Altro'), { recursive: true });
      await copyFile(join(cartella, 'buono.xlsx'), join(radice, 'Tab Completi', 'A', 'buono.xlsx'));
      await copyFile(join(cartella, 'rotto.xlsx'), join(radice, 'Tribunali locali', 'rotto.xlsx'));
      await copyFile(join(cartella, 'rotto.xlsx'), join(radice, 'Altro', 'ignorato.xlsx'));
      const c = await collaudaCorpus(radice, regole);
      expect(c.file.map((f) => f.percorso)).toEqual([join('Tab Completi', 'A', 'buono.xlsx'), join('Tribunali locali', 'rotto.xlsx')]);
      expect(c.problemi).toBe(1);
    } finally {
      await rm(radice, { recursive: true, force: true });
    }
  });
});
