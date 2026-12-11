import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { caricaAnagrafe } from '../src/core/anagrafe';
import { caricaRegole } from '../src/core/regole';
import { caricaRegoleDaCartella } from '../src/core/regole-node';
import { CAMPI } from '../src/core/tipi';

const SORGENTI_MINIME = { 'campi.yaml': CAMPI.map((c) => `${c}:\n  descrizione: "colonna ${c}"\n`).join('') };

const anagrafe = { luoghi: ['Modena', 'Hessen', 'Valencia'].map((forma) => ({ forma, varianti: [], paese: '', lat: 0, lon: 0, fonte: '' })) };

describe('luoghi canonici: anagrafe + luoghi.yaml + luoghi-non-canonici.yaml', () => {
  it('le forme dell’anagrafe sono canoniche, tranne le non canoniche; luoghi.yaml le sovrascrive', () => {
    const regole = caricaRegole(
      { ...SORGENTI_MINIME, 'luoghi.yaml': 'Valencia: València\nTrento: Trento\n', 'luoghi-non-canonici.yaml': '- Hessen\n' },
      anagrafe,
    );
    expect(regole.luoghi).toEqual({ Modena: 'Modena', Valencia: 'València', Trento: 'Trento' });
  });

  it('senza anagrafe restano solo le voci di luoghi.yaml', () => {
    const regole = caricaRegole({ ...SORGENTI_MINIME, 'luoghi.yaml': 'Trento: Trento\n' });
    expect(regole.luoghi).toEqual({ Trento: 'Trento' });
  });

  it('un file non canonici che non è un elenco dà un errore chiaro', () => {
    expect(() => caricaRegole({ ...SORGENTI_MINIME, 'luoghi-non-canonici.yaml': 'a: b\n' })).toThrow(/elenco/);
  });

  it('i file veri: nessuna voce ripetuta e ogni «non canonica» esiste in anagrafe', async () => {
    const forme = new Set(caricaAnagrafe(readFileSync('anagrafe/luoghi.json', 'utf8')).luoghi.map((l) => l.forma));
    const voci = parse(readFileSync('regole/luoghi.yaml', 'utf8')) as Record<string, string>;
    const ripetute = Object.entries(voci).filter(([k, v]) => k === v && forme.has(k)).map(([k]) => k);
    expect(ripetute, 'voci di luoghi.yaml già canoniche per l’anagrafe').toEqual([]);
    const non = parse(readFileSync('regole/luoghi-non-canonici.yaml', 'utf8')) as string[];
    expect(non.filter((f) => !forme.has(f)), 'forme non canoniche che l’anagrafe non ha').toEqual([]);
    expect(non.filter((f) => f in voci), 'forme non canoniche che luoghi.yaml dichiara').toEqual([]);
    const regole = await caricaRegoleDaCartella('regole');
    expect(regole.luoghi['Modena']).toBe('Modena');
    expect(regole.luoghi['Liegi']).toBe('Liège');
    for (const f of non) expect(regole.luoghi[f], `«${f}»`).toBeUndefined();
  });
});
