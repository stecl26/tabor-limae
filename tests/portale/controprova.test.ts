import { describe, expect, it } from 'vitest';
import { abbinaRighe, chiaveRiga, confrontaCella, riepilogaColonne } from '../../strumenti/portale/controprova';
import { riga } from '../fixtures/tabelle';

describe('confrontaCella', () => {
  it('classi di differenza', () => {
    expect(confrontaCella('persone', 'A|B', 'A|B')).toBe('uguale');
    expect(confrontaCella('persone', 'A|B', 'B|A')).toBe('ordine');
    expect(confrontaCella('luoghiCitati', 'Samoggia ', 'Samoggia')).toBe('spazi');
    expect(confrontaCella('luoghiCitati', 'Bologna|Samoggia ', 'Bologna|Samoggia')).toBe('spazi');
    expect(confrontaCella('titolo', 'Atti', 'atti')).toBe('maiuscole-accenti');
    expect(confrontaCella('titolo', 'Città', 'Citta')).toBe('maiuscole-accenti');
    expect(confrontaCella('soggettoProduttore', 'Inquisizione di Bologna', "Tribunale dell'Inquisizione di Bologna")).toBe('altro');
    expect(confrontaCella('titolo', '', '')).toBe('uguale');
    expect(confrontaCella('titolo', 'Atti', '')).toBe('altro');
  });
  it('l\'ordine conta solo nei campi a più voci', () => {
    expect(confrontaCella('titolo', 'A|B', 'B|A')).toBe('altro');
  });
});

describe('chiaveRiga', () => {
  it('forme diverse della stessa segnatura Bologna → stessa chiave', () => {
    const file = "Archivio Arcivescovile di Bologna, Sant'Officio, Cause e Abiure, aa. 168, fasc. 28";
    const portale = "Bologna, Archivio Generale Arcivescovile, Sant'Uffizio, Cause e abiure, b. AA 168, fasc. 28";
    expect(chiaveRiga(file)).toBe(chiaveRiga(portale));
    expect(chiaveRiga(file)).toBe('168|28');
  });
  it('«inv.» e «non inv.» hanno chiavi diverse', () => {
    expect(chiaveRiga('A, m.1, inv., f.1')).not.toBe(chiaveRiga('A, m.1, non inv., f.1'));
  });
  it('«b. 232-bis» non è «b. 232»', () => {
    expect(chiaveRiga('A, b. 232-bis, fasc. 1')).not.toBe(chiaveRiga('A, b. 232, fasc. 1'));
  });
  it('fascicoli fusi mantengono il separatore; senza busta si usa la segnatura intera', () => {
    expect(chiaveRiga('Archivio, b. 31, fasc. 12;13')).toBe('31|12;13');
    expect(chiaveRiga('Trinity College Dublin, ms. 1261')).toMatch(/^s:/);
  });
});

describe('abbinaRighe', () => {
  const r = (seg: string) => riga({ segnatura: seg });
  it('abbina per chiave', () => {
    const a = abbinaRighe([r('A, b. 1, fasc. 1'), r('A, b. 1, fasc. 2')], [r('A, b. 1, fasc. 2'), r('A, b. 1, fasc. 1')]);
    expect(a.coppie).toEqual([[0, 1], [1, 0]]);
    expect(a.soloFile).toEqual([]);
    expect(a.soloPortale).toEqual([]);
  });
  it('scheda fusa del portale contro righe separate del file → fuse', () => {
    const a = abbinaRighe([r('A, b. 1, fasc. 12'), r('A, b. 1, fasc. 13'), r('A, b. 1, fasc. 14')], [r('A, b. 1, fasc. 12;13'), r('A, b. 1, fasc. 14')]);
    expect(a.fuse).toEqual([{ portale: 0, file: [0, 1] }]);
    expect(a.coppie).toEqual([[2, 1]]);
  });
  it('chiavi ripetute non si abbinano in silenzio', () => {
    const a = abbinaRighe([r('A, b. 1, fasc. 1'), r('A, b. 1, fasc. 1')], [r('A, b. 1, fasc. 1')]);
    expect(a.coppie).toEqual([]);
    expect(a.soloFile).toEqual([0, 1]);
    expect(a.soloPortale).toEqual([0]);
  });
});

describe('riepilogaColonne', () => {
  it('conta le classi per colonna', () => {
    const s = riepilogaColonne([
      { file: riga({ titolo: 'a', persone: 'A|B' }), portale: riga({ titolo: 'a', persone: 'B|A' }) },
      { file: riga({ titolo: 'a' }), portale: riga({ titolo: 'b' }) },
    ]);
    expect(s.titolo).toMatchObject({ uguale: 1, altro: 1 });
    expect(s.persone).toMatchObject({ ordine: 1, uguale: 1 });
  });
});

describe('eseguiControprova (fumo)', () => {
  it('confronta un file con il portale e produce il report', async () => {
    const { mkdtemp, mkdir } = await import('node:fs/promises');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const { scriviTabXlsx } = await import('../../strumenti/portale/scrivi-tab');
    const { eseguiControprova, reportMarkdown } = await import('../../strumenti/portale/controprova');
    const { normalizzaNodo } = await import('../../strumenti/portale/lettura');
    const { NODO_AGABO } = await import('../fixtures/portale');
    const base = await mkdtemp(join(tmpdir(), 'inq-'));
    await mkdir(join(base, 'Tab Completi'), { recursive: true });
    const n = normalizzaNodo(NODO_AGABO)!;
    await scriviTabXlsx(
      [riga({ segnatura: "Archivio Arcivescovile di Bologna, Sant'Officio, Cause e Abiure, aa. 168, fasc. 28", titolo: 'Atti per diversi', persone: 'Nanni, Giuseppe|Cannelli, Giovanni', soggettoProduttore: 'Inquisizione di Bologna' })],
      join(base, 'Tab Completi', 'prova.xlsx'),
    );
    const r = await eseguiControprova([n], base, [{ archivio: 'Bologna, Archivio Generale Arcivescovile', file: 'Tab Completi/prova.xlsx' }]);
    expect(r[0]).toMatchObject({ righeFile: 1, righePortale: 1, abbinate: 1, soloFile: 0, soloPortale: 0 });
    expect(r[0]!.colonne.titolo).toMatchObject({ uguale: 1 });
    expect(r[0]!.colonne.persone).toMatchObject({ ordine: 0, altro: 1 });
    expect(r[0]!.colonne.soggettoProduttore).toMatchObject({ altro: 1 });
    expect(r[0]!.colonne.idImmagine).toBeUndefined();
    const md = reportMarkdown(r, '2026-12-07');
    expect(md).toContain('## Bologna, Archivio Generale Arcivescovile');
    expect(md).toContain("«Inquisizione di Bologna» → «Tribunale dell'Inquisizione di Bologna»");
  });
});
