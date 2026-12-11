import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { caricaRegole } from '../src/core/regole';
import { caricaAnagrafe } from '../src/core/anagrafe';
import { CAMPI_LUOGO, conAnagrafe, conAnagrafeScelte, decisioniInYaml, type Decisioni } from '../src/core/decisioni';

/** Le regole vere, con `decisioni.yaml` sostituito. */
function regoleCon(decisioniYaml: string): Record<string, string> {
  const base = resolve(__dirname, '../regole');
  const s: Record<string, string> = {};
  for (const f of ['campi.yaml', 'eccezioni.yaml', 'luoghi.yaml']) s[f] = readFileSync(resolve(base, f), 'utf8');
  for (const f of readdirSync(resolve(base, 'vocabolari'))) s[`vocabolari/${f}`] = readFileSync(resolve(base, 'vocabolari', f), 'utf8');
  s['decisioni.yaml'] = decisioniYaml;
  return s;
}

const a = caricaAnagrafe(readFileSync(resolve(__dirname, 'fixtures/anagrafe-prova.json'), 'utf8'));

describe('conAnagrafeScelte', () => {
  it('vale per le scelte comuni, di foglio e di fascicolo', () => {
    const r = conAnagrafeScelte({
      comuni: { luoghiCitati: { 'Liegi (Leodien)': 'Liege' } },
      perFoglio: { A: { luogoProduzione: { Lieja: 'Liege' } } },
      fascicoli: { A: [{ riga: 4, campo: 'luoghiCitati', prima: 'Liegi', scelta: 'Liege' }, { riga: 5, campo: 'lingua', prima: 'x', scelta: 'Liege' }] },
    }, a);
    expect(r.scelte).toEqual({
      comuni: { luoghiCitati: { 'Liegi (Leodien)': 'Liège' } },
      perFoglio: { A: { luogoProduzione: { Lieja: 'Liège' } } },
      fascicoli: { A: [{ riga: 4, campo: 'luoghiCitati', prima: 'Liegi', scelta: 'Liège' }, { riga: 5, campo: 'lingua', prima: 'x', scelta: 'Liege' }] },
    });
    expect(r.corrette.map((c) => c.prima)).toEqual(['Liegi (Leodien)', 'Lieja', 'Liegi']);
  });
});

describe('conAnagrafe', () => {
  it('una scelta su un campo non luogo resta com\'è', () => {
    const d: Decisioni = { lingua: { 'Ital.': 'Liege' } };
    expect(conAnagrafe(d, a)).toEqual({ decisioni: d, corrette: [] });
  });

  it('su un campo luogo la forma dell\'anagrafe sostituisce la scelta e la sostituzione è elencata', () => {
    const r = conAnagrafe({ luoghiCitati: { 'Liegi (Leodien)': 'Liege' } }, a);
    expect(r.decisioni).toEqual({ luoghiCitati: { 'Liegi (Leodien)': 'Liège' } });
    expect(r.corrette).toEqual([{ campo: 'luoghiCitati', prima: 'Liegi (Leodien)', scelta: 'Liege', forma: 'Liège' }]);
  });

  it('una scelta già uguale alla forma dell\'anagrafe non produce correzioni', () => {
    const d: Decisioni = { luogoProduzione: { Liegi: 'Liège' } };
    expect(conAnagrafe(d, a)).toEqual({ decisioni: d, corrette: [] });
  });

  it('una scelta fuori dall\'anagrafe resta', () => {
    const d: Decisioni = { luoghiCitati: { Xx: 'Atlantide' } };
    expect(conAnagrafe(d, a).decisioni).toEqual(d);
  });

  it('una scelta con più luoghi corregge voce per voce e non spezza le parentesi', () => {
    const r = conAnagrafe({ luoghiCitati: { x: 'Liege|Antignano (Asti)|Atlantide' } }, a);
    expect(r.decisioni.luoghiCitati?.['x']).toBe('Liège|Antignano (Asti)|Atlantide');
    expect(r.corrette).toHaveLength(1);
  });

  it('non modifica l\'oggetto ricevuto', () => {
    const d: Decisioni = { luoghiCitati: { x: 'Liege' } };
    conAnagrafe(d, a);
    expect(d.luoghiCitati?.['x']).toBe('Liege');
  });

  it('i campi luogo sono i tre della Guida', () => {
    expect([...CAMPI_LUOGO].sort()).toEqual(['luogoConservazione', 'luogoProduzione', 'luoghiCitati'].sort());
  });
});

describe('decisioniInYaml', () => {
  it('riletto da caricaRegole dà la stessa mappa, anche con caratteri speciali', () => {
    const d: Decisioni = {
      luoghiCitati: { 'Liegi (Leodien)': 'Liège', 'a: b': '# non un commento', "l'uno|l'altro": 'x' },
      lingua: { 'Ital.': 'Italiano' },
    };
    expect(caricaRegole(regoleCon(decisioniInYaml(d))).decisioni).toEqual(d);
  });
  it('senza decisioni dà un testo che si rilegge come vuoto', () => {
    expect(caricaRegole(regoleCon(decisioniInYaml({}))).decisioni).toEqual({});
  });
});
