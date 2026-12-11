import { beforeAll, describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { caricaRegole, type Regole } from '../src/core/regole';
import { caricaRegoleDaCartella } from '../src/core/regole-node';

let reali: Regole;
beforeAll(async () => {
  reali = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
});

const conAttendibilita = (testo: string): Regole => {
  const base = resolve(__dirname, '../regole');
  const sorgenti: Record<string, string> = {};
  const leggi = (d: string, prefisso = '') => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) leggi(resolve(d, e.name), `${prefisso}${e.name}/`);
      else if (/\.ya?ml$/.test(e.name)) sorgenti[`${prefisso}${e.name}`] = readFileSync(resolve(d, e.name), 'utf8');
    }
  };
  leggi(base);
  sorgenti['attendibilita.yaml'] = testo;
  return caricaRegole(sorgenti);
};

describe('attendibilita.yaml', () => {
  it('le regole vere: livelli dalla controprova del 7/12', () => {
    expect(reali.attendibilita.persone?.livello).toBe('non-verificata');
    expect(reali.attendibilita.luogoConservazione?.livello).toBe('non-verificata');
    expect(reali.attendibilita.soggettoProduttore?.livello).toBe('non-verificata');
    expect(reali.attendibilita.luoghiCitati?.livello).toBe('plausibile');
    expect(reali.attendibilita.luogoProduzione?.livello).toBe('plausibile');
    expect(reali.attendibilita.soggettario?.livello).toBe('plausibile');
    expect(reali.attendibilita.eventi?.livello).toBe('non-verificata');
    for (const v of Object.values(reali.attendibilita)) expect(v.nota.length).toBeGreaterThan(10);
  });
  it('si legge; un campo mancante non c\'è (vale non-verificata per chi lo usa)', () => {
    const r = conAttendibilita('persone:\n  livello: verificata\n  nota: prova di lettura\n');
    expect(r.attendibilita).toEqual({ persone: { livello: 'verificata', nota: 'prova di lettura' } });
    expect(r.attendibilita.soggettario).toBeUndefined();
  });
  it('errori chiari: livello sconosciuto, campo inesistente, nota mancante', () => {
    expect(() => conAttendibilita('persone:\n  livello: certissima\n  nota: x\n')).toThrow(/attendibilita\.yaml.*«persone».*livello/);
    expect(() => conAttendibilita('colore:\n  livello: verificata\n  nota: x\n')).toThrow(/attendibilita\.yaml.*«colore»/);
    expect(() => conAttendibilita('persone:\n  livello: verificata\n')).toThrow(/attendibilita\.yaml.*«persone».*nota/);
  });
});
