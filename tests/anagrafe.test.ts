import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { caricaAnagrafe, trovaLuogo, unisciDuplicati, scartaFuoriArea, formaItaliana } from '../src/core/anagrafe';

const testo = readFileSync(resolve(__dirname, 'fixtures/anagrafe-prova.json'), 'utf8');
const a = caricaAnagrafe(testo);

describe('trovaLuogo', () => {
  it('trova per forma e per variante senza badare a maiuscole e accenti', () => {
    expect(trovaLuogo(a, 'Liège')?.forma).toBe('Liège');
    expect(trovaLuogo(a, 'liege')?.forma).toBe('Liège');
    expect(trovaLuogo(a, 'LIEGI')?.forma).toBe('Liège');
    expect(trovaLuogo(a, '  Borgo   S. Donnino ')?.forma).toBe('Borgo San Donnino');
  });
  it('«Antignano (Asti)» trova la forma con provincia e «Antignano» da solo non trova nulla', () => {
    expect(trovaLuogo(a, 'Antignano (Asti)')?.provincia).toBe('Asti');
    expect(trovaLuogo(a, 'Antignano')).toBeNull();
  });
  it('una variante condivisa da due luoghi è ambigua e non si risolve', () => {
    expect(trovaLuogo(a, 'Pieve')).toBeNull();
    expect(trovaLuogo(a, 'San Pietro')?.forma).toBe('San Pietro');
  });
  it('un luogo assente dà null', () => {
    expect(trovaLuogo(a, 'Atlantide')).toBeNull();
    expect(trovaLuogo(a, '')).toBeNull();
  });
});

describe('caricaAnagrafe', () => {
  it('rifiuta un luogo senza coordinate nominandolo', () => {
    const t = JSON.stringify({ luoghi: [{ forma: 'Roma', varianti: [], paese: 'IT', fonte: 'x' }] });
    expect(() => caricaAnagrafe(t)).toThrow(/Roma/);
  });
  it('rifiuta coordinate fuori dal mondo', () => {
    const t = JSON.stringify({ luoghi: [{ forma: 'Roma', varianti: [], paese: 'IT', lat: 91, lon: 12, fonte: 'x' }] });
    expect(() => caricaAnagrafe(t)).toThrow(/Roma/);
  });
  it('rifiuta un file che non è JSON con un messaggio comprensibile', () => {
    expect(() => caricaAnagrafe('non json')).toThrow(/anagrafe/i);
  });
  it('un testo vuoto è un\'anagrafe vuota (nessun luogo riconosciuto)', () => {
    expect(caricaAnagrafe('').luoghi).toEqual([]);
  });
});

describe('unisciDuplicati', () => {
  const l = (forma: string, paese: string, fonte: string, collegamenti: number, varianti: string[] = []) =>
    ({ forma, varianti, paese, lat: 1, lon: 2, fonte, collegamenti, descrizione: paese });
  it('tiene come principale la voce più nota e le altre diventano omonimi', () => {
    const r = unisciDuplicati([l('Lyon', 'US', 'wikidata:Q2', 33), l('Altro', 'IT', 'wikidata:Q9', 5), l('Lyon', 'FR', 'wikidata:Q1', 197, ['Lione'])]);
    expect(r.map((x) => x.forma)).toEqual(['Lyon', 'Altro']);
    expect(r[0]?.paese).toBe('FR');
    expect(r[0]?.omonimi?.map((o) => o.paese)).toEqual(['US']);
    expect(r[0]?.varianti).toEqual(['Lione']);
  });
  it('lo stesso luogo ripetuto non crea omonimi e dopo l\'unione il nome si risolve', () => {
    const a = { luoghi: unisciDuplicati([l('Dijon', 'FR', 'wikidata:Q1', 50, ['Digione']), l('Dijon', 'FR', 'wikidata:Q1', 50)]) };
    expect(a.luoghi).toHaveLength(1);
    expect(a.luoghi[0]?.omonimi).toBeUndefined();
    expect(trovaLuogo(a, 'Digione')?.forma).toBe('Dijon');
  });
  it('caricaAnagrafe unisce le voci doppie', () => {
    const testo = JSON.stringify({ luoghi: [l('Pula', 'IT', 'wikidata:Q2', 60), l('Pula', 'HR', 'wikidata:Q1', 100)] });
    const a = caricaAnagrafe(testo);
    expect(a.luoghi).toHaveLength(1);
    expect(trovaLuogo(a, 'Pula')?.paese).toBe('HR');
  });
});

describe('scartaFuoriArea', () => {
  const l = (forma: string, paese: string, descrizione: string | undefined, collegamenti: number) =>
    ({ forma, varianti: [], paese, lat: 1, lon: 2, fonte: 'wikidata:Q' + forma, ...(descrizione ? { descrizione } : {}), collegamenti });
  it('toglie gli omonimi poco noti fuori area e i generi che non sono luoghi, tiene il resto', () => {
    const r = scartaFuoriArea([
      l('Germania', 'US', 'comune degli Stati Uniti', 13), l('Georgia', 'US', "stato federato degli Stati Uniti d'America", 233),
      l('Uruguay', 'UY', "fiume dell'America meridionale", 86), l('Canada', 'CA', undefined, 398),
      l('São Paulo', 'BR', 'città del Brasile', 256), l('Modena', 'IT', 'comune italiano', 300), l('Piro', 'IN', 'villaggio', 21), l('Firenze', '', 'comune', 10),
    ]);
    expect(r.map((x) => x.forma)).toEqual(['Canada', 'São Paulo', 'Modena', 'Firenze']);
  });
});

describe('forma italiana e priorità della forma', () => {
  const l = (forma: string, paese: string, varianti: string[]) => ({ forma, varianti, paese, lat: 1, lon: 2, fonte: 'wikidata:Q' + forma });
  it('un luogo italiano con nome dialettale prende la forma canonica tra le varianti', () => {
    const r = formaItaliana([l('Zena', 'IT', ['Genova', 'Genoa']), l('Lyon', 'FR', ['Lione']), l('Abas', 'IT', ['Ales', 'Ala'])], new Set(['Genova', 'Lione', 'Ales', 'Ala']));
    expect(r[0]).toMatchObject({ forma: 'Genova', varianti: ['Zena', 'Genoa'] });
    expect(r[1]?.forma).toBe('Lyon');
    expect(r[2]?.forma).toBe('Abas');
  });
  it('una variante condivisa va al luogo molto più noto; se sono alla pari resta ambigua', () => {
    const c = (forma: string, coll: number) => ({ ...l(forma, 'BE', ['Liegi']), collegamenti: coll });
    expect(trovaLuogo({ luoghi: [c('Liège', 128), c('Luuk', 40)] }, 'Liegi')?.forma).toBe('Liège');
    expect(trovaLuogo({ luoghi: [c('Liège', 128), c('Luuk', 100)] }, 'Liegi')).toBeNull();
    expect(trovaLuogo({ luoghi: [c('A', 10), c('B', 3)] }, 'Liegi')).toBeNull();
  });
  it('la forma di un luogo vince sulla variante di un altro', () => {
    const a = { luoghi: [l('Liège', 'BE', []), l('Luuk', 'BE', ['Liège'])] };
    expect(trovaLuogo(a, 'Liège')?.forma).toBe('Liège');
  });
});
