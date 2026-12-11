// Rilievi della revisione finale del ramo «audit della Guida»: ogni test è nato rosso.
import { beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import ExcelJS from 'exceljs';
import { caricaRegoleDaCartella } from '../src/core/regole-node';
import type { Regole } from '../src/core/regole';
import { caricaAnagrafe } from '../src/core/anagrafe';
import { controllaTesto } from '../src/core/controlli/testo';
import { elabora } from '../src/core/motore';
import { scriviRisultato } from '../src/io/xlsx';
import type { Campo } from '../src/core/tipi';
import { riga, tabella } from './fixtures/tabelle';

let regole: Regole;
beforeAll(async () => {
  regole = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
});
const una = (valori: Parameters<typeof riga>[0]) => tabella([riga(valori)]);
const ct = (campo: Campo, v: string) => controllaTesto(v, regole.campi[campo]);

describe('C1: accettare la proposta dell’arco non cancella il recente', () => {
  it('decisione «1600-1650» → «1600» (la proposta stessa): il 1650 resta in «Estremo recente»', () => {
    const r = elabora(una({ estremoRemoto: '1600-1650' }), { ...regole, decisioni: { estremoRemoto: { '1600-1650': '1600' } } }, 'correggi');
    expect(r.tabella.righe[0]).toMatchObject({ estremoRemoto: '1600', estremoRecente: '1650' });
  });
  it('decisione «mantieni» sul valore: resta com’era', () => {
    const r = elabora(una({ estremoRemoto: '1600-1650' }), { ...regole, decisioni: { estremoRemoto: { '1600-1650': '1600-1650' } } }, 'correggi');
    expect(r.tabella.righe[0]).toMatchObject({ estremoRemoto: '1600-1650', estremoRecente: '' });
  });
});

describe('C2: la concordanza del supporto rispetta le decisioni', () => {
  const base = { tipologiaSupporto: 'carte sciolte', supportoMateriale: 'cartaceo' };
  it('senza decisione: cartacee (probabile)', () => {
    expect(elabora(una(base), regole, 'correggi').tabella.righe[0]?.supportoMateriale).toBe('cartacee');
  });
  it('«mantieni» sul valore: resta cartaceo', () => {
    const r = elabora(una(base), { ...regole, decisioni: { supportoMateriale: { cartaceo: 'cartaceo' } } }, 'correggi');
    expect(r.tabella.righe[0]?.supportoMateriale).toBe('cartaceo');
  });
  it('scelta scritta a mano: resta quella', () => {
    const r = elabora(una({ ...base, supportoMateriale: 'cartaceo' }), { ...regole, decisioni: { supportoMateriale: { cartaceo: 'pergamenaceo' } } }, 'correggi');
    expect(r.tabella.righe[0]?.supportoMateriale).toBe('pergamenaceo');
  });
});

describe('I2: l’unità ricavata dalla quantità si può rifiutare', () => {
  it('senza decisione: 128 cc. → quantità 128 + «per carte»', () => {
    expect(elabora(una({ consistenzaQuantita: '128 cc.' }), regole, 'correggi').tabella.righe[0]).toMatchObject({ consistenzaQuantita: '128', consistenzaUnita: 'per carte' });
  });
  it('«mantieni» sulla quantità: resta «128 cc.» e l’unità non compare', () => {
    const r = elabora(una({ consistenzaQuantita: '128 cc.' }), { ...regole, decisioni: { consistenzaQuantita: { '128 cc.': '128 cc.' } } }, 'correggi');
    expect(r.tabella.righe[0]).toMatchObject({ consistenzaQuantita: '128 cc.', consistenzaUnita: '' });
  });
});

describe('I1: i controlli tra campi arrivano al «Report»', () => {
  it('date invertite, titolo vuoto, larghezza mancante e remoto assente hanno una riga ciascuno', async () => {
    const t = tabella([
      riga({ segnatura: 'Archivio, b. 1, f. 1', titolo: 'T', estremoRemoto: '1700', estremoRecente: '1600' }),
      riga({ segnatura: 'Archivio, b. 1, f. 2', titolo: '', estremoRemoto: '1650', altezza: '300' }),
      riga({ segnatura: 'Archivio, b. 1, f. 3', titolo: 'U' }),
    ]);
    const r = elabora(t, regole, 'correggi');
    const wbo = new ExcelJS.Workbook();
    wbo.addWorksheet('Tab').addRow(['Segnatura']);
    const orig = new Uint8Array((await wbo.xlsx.writeBuffer()) as ArrayBuffer).buffer;
    const buf = await scriviRisultato([r], 'correggi', orig, { anagrafe: caricaAnagrafe(readFileSync(resolve(__dirname, 'fixtures/anagrafe-prova.json'), 'utf8')) });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);
    const regoleReport: string[] = [];
    wb.getWorksheet('Report')?.eachRow((x) => regoleReport.push(String(x.getCell(8).value)));
    for (const id of ['incrocio.date-invertite', 'testo.titolo-vuoto', 'incrocio.dimensioni-incomplete', 'incrocio.remoto-assente']) {
      expect(regoleReport, id).toContain(id);
    }
  });
});

describe('I3: virgolette del regesto', () => {
  const virg = (v: string) => ct('regesto', v).esiti.filter((e) => e.regola === 'testo.virgolette');
  it('«misto “a" b"»: nessuna riscrittura probabile', () => {
    expect(virg('Misto “a" b"').every((e) => e.dopo === null)).toBe(true);
  });
  it('già apicali più dritte: nessuna riscrittura probabile', () => {
    expect(virg('Cita “già” e "nuove".').every((e) => e.dopo === null)).toBe(true);
  });
  it('virgolette accanto a un apostrofo: nessuna riscrittura probabile', () => {
    expect(virg('Legge l\'"Utopia" di Moro.').every((e) => e.dopo === null)).toBe(true);
  });
  it('virgolette dispari: il punto finale arriva lo stesso', () => {
    const r = ct('regesto', 'Dice "a" e "b');
    expect(r.valore).toBe('Dice "a" e "b.');
    expect(r.esiti.map((e) => e.regola)).toContain('testo.punto');
  });
  it('una coppia ben fatta: punto sicuro e proposta probabile insieme, senza perdere il punto', () => {
    const r = ct('regesto', 'Contiene "Il Principe" nel testo');
    expect(r.esiti.map((e) => [e.regola, e.certezza])).toEqual([['testo.punto', 'sicura'], ['testo.virgolette', 'probabile']]);
    expect(r.esiti[1]?.dopo).toBe('Contiene “Il Principe” nel testo.');
  });
});

describe('I4: dimensioni sotto 100 → dubbia con proposta ×10', () => {
  it.each([['25', '250'], ['12', '120'], ['99', '990']])('altezza %s → %s', (v, dopo) => {
    expect(ct('altezza', v).esiti).toEqual([expect.objectContaining({ regola: 'testo.dimensione-cm', certezza: 'dubbia', dopo })]);
  });
  it('«1.200» è mille e duecento (separatore delle migliaia), non 1,2', () => {
    const e = ct('altezza', '1.200').esiti.find((x) => x.regola === 'testo.dimensione-cm');
    expect(e?.dopo ?? '1200').toBe('1200');
  });
  it.each(['100', '300', '0'])('altezza %s: nessuna proposta', (v) => {
    expect(ct('altezza', v).esiti.some((e) => e.regola === 'testo.dimensione-cm')).toBe(false);
  });
});
