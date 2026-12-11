import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import ExcelJS from 'exceljs';
import { caricaRegoleDaCartella } from '../src/core/regole-node';
import type { Regole } from '../src/core/regole';
import { elabora } from '../src/core/motore';
import { CAMPI } from '../src/core/tipi';
import { leggiTabella } from '../src/io/xlsx';
import { confrontaModena } from '../strumenti/collaudo/collaudo';
import { misura, type Misure } from '../strumenti/collaudo/misure';

let regole: Regole;
let radice: string;
let m: Misure;

const S = "Archivio di Stato di Modena, Tribunale dell'Inquisizione di Modena, Processi";
const INTESTAZIONI = ['Segnatura', 'Titolo', 'Regesto', 'Persone citate o indicizzate', 'Luoghi citati', 'Soggettario', 'Lingua'];

async function xlsx(righe: string[][]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Tab');
  for (const r of righe) ws.addRow(r);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

const FILE = {
  grezzo: join('Tab Completi', 'Modena', 'Tab ASMo.xlsx'),
  normalizzato: join('Tab Completi', 'Modena', 'ASMo Normalizzato.xlsx'),
  altro: join('Tribunali locali', 'Altro archivio.xlsx'),
};

beforeAll(async () => {
  regole = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
  radice = await mkdtemp(join(tmpdir(), 'misure-'));
  await mkdir(join(radice, 'Tab Completi', 'Modena'), { recursive: true });
  await mkdir(join(radice, 'Tribunali locali'), { recursive: true });
  await mkdir(join(radice, 'Fuori'), { recursive: true });
  await writeFile(
    join(radice, FILE.grezzo),
    await xlsx([
      INTESTAZIONI,
      [`${S}, b. 1, fasc. 1`, 'Processo contro Rossi', 'Processo per bestemmia', 'Beatrice da Vicenza|Rossi , Mario', 'Modena|Carpi', 'Magia|Eresia*', 'italiano; latino'],
      [`${S}, b. 1, fasc. 2`, 'Processo contro Bianchi', 'Processo per magia.', 'Bianchi, Luca', 'Reggio', 'Magia', 'italiano'],
    ]),
  );
  await writeFile(
    join(radice, FILE.normalizzato),
    await xlsx([
      INTESTAZIONI,
      [`${S}, b. 1, fasc. 1`, 'Processo contro Rossi', 'Processo per bestemmia.', 'Rossi, Mario|Vicenza, Beatrice da', 'Carpi|Modena', 'Eresia|Magia', 'italiano; latino'],
      [`${S}, b. 1, fasc. 2`, 'Processo contro Bianchi', 'Processo per magia.', 'Bianchi, Luca', 'Reggio Emilia', 'Magia', 'italiano'],
    ]),
  );
  await writeFile(
    join(radice, FILE.altro),
    await xlsx([
      INTESTAZIONI,
      ['b. 3', 'lettera', 'Lettera al vescovo', 'Padre Anselmo da Varese', 'Montespesulano', 'Amminisrazione|Bigamia', 'Italiano|Latino'],
      [],
      ['b. 4', 'Lettera', 'Lettera  al nunzio.', '', 'Roma', 'Clero', 'latino'],
    ]),
  );
  // fuori dalle cartelle del corpus: non deve contare
  await writeFile(join(radice, 'Fuori', 'ignorato.xlsx'), await readFile(join(radice, FILE.altro)));
  m = await misura(radice, regole);
});

afterAll(async () => {
  await rm(radice, { recursive: true, force: true });
});

async function attese() {
  const out = [];
  for (const rel of [FILE.grezzo, FILE.normalizzato, FILE.altro]) {
    const tabelle = await leggiTabella(await readFile(join(radice, rel)), rel.split(/[/\\]/).pop() as string);
    out.push(...tabelle.map((t) => ({ t, r: elabora(t, regole, 'correggi') })));
  }
  return out;
}

describe('misura', () => {
  it('conta file, fogli e righe delle sole cartelle del corpus', async () => {
    const a = await attese();
    expect(m.file).toBe(3);
    expect(m.fogli).toBe(3);
    expect(m.righe).toBe(a.reduce((n, x) => n + x.t.righe.length, 0));
    expect(m.righe).toBe(6);
  });

  it('sicure, probabili e dubbie coincidono con gli esiti di elabora', async () => {
    const a = await attese();
    const tutti = a.flatMap((x) => [...x.r.applicati, ...x.r.daDecidere]);
    expect(m.sicure).toBe(a.reduce((n, x) => n + x.r.applicati.length, 0));
    expect(m.probabili).toBe(tutti.filter((e) => e.certezza === 'probabile').length);
    expect(m.dubbie).toBe(tutti.filter((e) => e.certezza === 'dubbia').length);
    expect(m.sicure).toBeGreaterThan(0);
    expect(m.probabili + m.dubbie).toBeGreaterThan(0);
  });

  it('celle controllate = celle non vuote dei 28 campi', async () => {
    const a = await attese();
    const n = a.reduce((s, x) => s + x.t.righe.reduce((k, r) => k + CAMPI.filter((c) => r[c].trim() !== '').length, 0), 0);
    expect(m.celleControllate).toBe(n);
  });

  it('perRegola, perCampo e perFile sommano al totale', () => {
    const totale = m.sicure + m.probabili + m.dubbie;
    const regoleTot = Object.values(m.perRegola).reduce((s, c) => s + c.sicura + c.probabile + c.dubbia, 0);
    expect(regoleTot).toBe(totale);
    expect(Object.values(m.perRegola).reduce((s, c) => s + c.sicura, 0)).toBe(m.sicure);
    expect(Object.keys(m.perCampo).sort()).toEqual([...CAMPI].sort());
    expect(Object.values(m.perCampo).reduce((s, n) => s + n, 0)).toBe(totale);
    expect(m.perFile.map((f) => f.nome)).toEqual([FILE.grezzo, FILE.normalizzato, FILE.altro].sort((p, q) => p.localeCompare(q)));
    expect(m.perFile.reduce((s, f) => s + f.righe, 0)).toBe(m.righe);
    expect(m.perFile.reduce((s, f) => s + f.sicure + f.probabili + f.dubbie, 0)).toBe(totale);
  });

  it('celle con almeno una correzione sicura, una proposta, una segnalazione', async () => {
    const a = await attese();
    const celle = (cert: string) =>
      a.reduce((s, x) => s + new Set([...x.r.applicati, ...x.r.daDecidere].filter((e) => e.certezza === cert).map((e) => `${e.riga}\u0000${e.campo}`)).size, 0);
    expect(m.celle.conSicure).toBe(celle('sicura'));
    expect(m.celle.conProbabili).toBe(celle('probabile'));
    expect(m.celle.conDubbie).toBe(celle('dubbia'));
    expect(m.celle.conSicure).toBeLessThanOrEqual(m.sicure);
  });

  it('quote sul totale degli esiti, in percentuale con un decimale', () => {
    const totale = m.sicure + m.probabili + m.dubbie;
    expect(m.quote.sicure).toBe(Math.round((m.sicure / totale) * 1000) / 10);
    expect(Math.abs(m.quote.sicure + m.quote.probabili + m.quote.dubbie - 100)).toBeLessThanOrEqual(0.2);
  });

  it('le copie di «ASMo Normalizzato» restano fuori dal riepilogo senza controlli', () => {
    const norm = m.perFile.find((f) => f.nome === FILE.normalizzato)!;
    expect(m.senzaControlli.file).toBe(2);
    expect(m.senzaControlli.righe).toBe(m.righe - norm.righe);
    expect(m.senzaControlli.sicure).toBe(m.sicure - norm.sicure);
    expect(m.senzaControlli.probabili).toBe(m.probabili - norm.probabili);
    expect(m.senzaControlli.dubbie).toBe(m.dubbie - norm.dubbie);
    const t = m.senzaControlli.sicure + m.senzaControlli.probabili + m.senzaControlli.dubbie;
    expect(m.senzaControlli.quote.dubbie).toBe(Math.round((m.senzaControlli.dubbie / t) * 1000) / 10);
    expect(m.senzaControlli.celleControllate).toBeLessThan(m.celleControllate);
    const pr = Object.values(m.senzaControlli.perRegola);
    expect(pr.reduce((n, c) => n + c.sicura, 0)).toBe(m.senzaControlli.sicure);
    expect(pr.reduce((n, c) => n + c.probabile, 0)).toBe(m.senzaControlli.probabili);
    expect(pr.reduce((n, c) => n + c.dubbia, 0)).toBe(m.senzaControlli.dubbie);
  });

  it('riferimenti contati sulle regole in uso', () => {
    expect(m.riferimenti.campi).toBe(CAMPI.length);
    expect(m.riferimenti.terminiSoggettario).toBe(regole.vocabolari['soggettario']!.length);
    expect(m.riferimenti.formeLuoghi).toBe(Object.keys(regole.luoghi).length);
    expect(m.riferimenti.eccezioni).toBe(regole.eccezioni.length);
    expect(m.riferimenti.eccezioniOrdine).toBe(regole.eccezioniOrdine.length);
    expect(m.riferimenti.decisioni).toBe(Object.values(regole.decisioni).reduce((n, d) => n + Object.keys(d).length, 0));
  });

  it('falsi positivi e concordanza su Modena vengono dal confronto del collaudo', async () => {
    const c = await confrontaModena(radice);
    const somma = (k: 'ritrovate' | 'discordanti' | 'mancate') => Object.values(c.perCampo).reduce((s, p) => s + p[k], 0);
    expect(m.falsiPositiviSicure).toBe(c.falsiPositiviSicure.length);
    expect(m.concordanzaModena).toEqual({ ritrovate: somma('ritrovate'), discordanti: somma('discordanti'), mancate: somma('mancate') });
    expect(m.concordanzaModena.ritrovate).toBeGreaterThan(0);
  });
});
