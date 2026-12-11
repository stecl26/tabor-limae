import { beforeAll, describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { caricaRegole, type Regole } from '../src/core/regole';
import { caricaRegoleDaCartella } from '../src/core/regole-node';
import { regoleArchivio } from '../src/core/segnatura';
import { elabora } from '../src/core/motore';
import { riga, tabella } from './fixtures/tabelle';

let reali: Regole;
beforeAll(async () => {
  reali = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
});

/** Le regole vere, con `archivi.yaml` sostituito. */
const conArchivi = (testo: string): Regole => {
  const base = resolve(__dirname, '../regole');
  const sorgenti: Record<string, string> = {};
  const leggi = (d: string, prefisso = '') => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) leggi(resolve(d, e.name), `${prefisso}${e.name}/`);
      else if (/\.ya?ml$/.test(e.name)) sorgenti[`${prefisso}${e.name}`] = readFileSync(resolve(d, e.name), 'utf8');
    }
  };
  leggi(base);
  sorgenti['archivi.yaml'] = testo;
  return caricaRegole(sorgenti);
};

describe('archivi.yaml', () => {
  it('si legge: sigle di busta e archivi senza buste', () => {
    const r = conArchivi('Tab ASTo:\n  buste: [m]\nSavona:\n  senza_buste: true\n');
    expect(r.archivi).toEqual([
      { archivio: 'Tab ASTo', buste: ['m'], senzaBuste: false },
      { archivio: 'Savona', buste: [], senzaBuste: true },
    ]);
  });
  it('Archiginnasio: manoscritti «b. N» senza livello di busta (come nel portale), nessun avviso', () => {
    const r = regoleArchivio('Tab Bologna - Archiginnasio.xlsx', reali.archivi);
    expect(r.senzaBuste).toBe(true);
    const t = { ...tabella([riga({ segnatura: 'Archiginnasio di Bologna, Ms., b. 1860' })]), nomeFile: 'Tab Bologna - Archiginnasio.xlsx' };
    expect(elabora(t, reali, 'verifica').tabella.avvisi.some((a) => /busta riconoscibile/.test(a))).toBe(false);
  });
  it('«portale:» è il nome dell\'archivio nel portale; vuoto o non testo → errore che nomina archivio e chiave', () => {
    const r = conArchivi('AGABo:\n  portale: Bologna, Archivio Generale Arcivescovile\n');
    expect(r.archivi).toEqual([{ archivio: 'AGABo', buste: [], senzaBuste: false, portale: 'Bologna, Archivio Generale Arcivescovile' }]);
    expect(() => conArchivi('AGABo:\n  portale: 3\n')).toThrow(/archivi\.yaml.*«AGABo».*«portale»/);
    expect(() => conArchivi('AGABo:\n  portale: "  "\n')).toThrow(/archivi\.yaml.*«AGABo».*«portale»/);
  });
  it('errori chiari', () => {
    expect(() => conArchivi('Savona:\n  boh: 1\n')).toThrow(/archivi\.yaml.*«Savona».*«boh»/);
    expect(() => conArchivi('Savona:\n  buste: m\n')).toThrow(/archivi\.yaml.*«Savona».*elenco/);
    expect(() => conArchivi('Savona:\n  senza_buste: forse\n')).toThrow(/archivi\.yaml.*«Savona».*vero o falso/);
  });
  it('regoleArchivio: frammento del nome del file, senza maiuscole né accenti', () => {
    const r = conArchivi('Tab ASTo:\n  buste: [m]\n');
    expect(regoleArchivio('Tab ASTo.xlsx', r.archivi)).toEqual({ buste: ['m'], senzaBuste: false });
    expect(regoleArchivio('tab asto (2).xlsx', r.archivi).buste).toEqual(['m']);
    expect(regoleArchivio('Altro.xlsx', r.archivi)).toEqual({ buste: [], senzaBuste: false });
  });
  it('le regole del progetto riconoscono Torino e Savona', () => {
    expect(regoleArchivio('Tab ASTo.xlsx', reali.archivi).buste).toContain('m');
    expect(regoleArchivio('Modello Modulo Savona rivisto.xlsx', reali.archivi).senzaBuste).toBe(true);
  });
});

describe('avviso sulla busta non riconosciuta', () => {
  const r = (file: string, segnature: string[]) => elabora({ ...tabella(segnature.map((s) => riga({ segnatura: s }))), nomeFile: file }, reali, 'correggi');
  const avviso = (x: ReturnType<typeof r>) => x.tabella.avvisi.find((a) => /busta/i.test(a));

  it('tutte riconosciute: nessun avviso', () => {
    expect(avviso(r('Nuovo.xlsx', ['A, b. 1, f. 1', 'A, b. 2, f. 1']))).toBeUndefined();
  });
  it('alcune non riconosciute: dice quante, un esempio, e chiede di segnalarlo', () => {
    const a = avviso(r('Nuovo.xlsx', ['A, b. 1, f. 1', 'F1', 'F2'])) as string;
    expect(a).toMatch(/2 fascicoli su 3 non hanno una busta riconoscibile nella segnatura/);
    expect(a).toMatch(/«F1»/);
    expect(a).toMatch(/riga 4 e un’altra/);
    expect(a).toMatch(/segnalarlo/);
    expect(a).toMatch(/non modifica mai la segnatura/);
  });
  it('un solo fascicolo: singolare', () => {
    expect(avviso(r('Nuovo.xlsx', ['F1']))).toMatch(/^1 fascicolo su 1 non ha una busta/);
  });
  it('archivio dichiarato senza buste: nessun avviso', () => {
    expect(avviso(r('Modello Modulo Savona rivisto.xlsx', ['F1', 'F2']))).toBeUndefined();
  });
  it('con le sigle dell’archivio la busta si riconosce', () => {
    expect(avviso(r('Tab ASTo.xlsx', ['m.1, inv., f.1', 'm.2, inv., f.3']))).toBeUndefined();
  });
  it('rielaborando lo stesso foglio l’avviso non si accumula', () => {
    const uno = r('Nuovo.xlsx', ['F1']);
    const due = elabora(uno.tabella, reali, 'correggi');
    expect(due.tabella.avvisi.filter((a) => /busta/i.test(a))).toHaveLength(1);
  });
  it('le modifiche portano la busta dell’archivio', () => {
    const t = { ...tabella([riga({ segnatura: 'm.1, inv., f.1', titolo: 'xx  yy' })]), nomeFile: 'Tab ASTo.xlsx' };
    const x = elabora(t, reali, 'correggi');
    expect(x.applicati[0]).toMatchObject({ busta: 'm.1', fascicolo: 'inv., f.1' });
  });
});
