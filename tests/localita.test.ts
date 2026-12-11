import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { caricaAnagrafe } from '../src/core/anagrafe';
import { costruisciLocalita, localitaInCsv, type RigaLocalita } from '../src/core/localita';
import type { RisultatoElaborazione } from '../src/core/motore';
import { riga, tabella } from './fixtures/tabelle';

const a = caricaAnagrafe(readFileSync(resolve(__dirname, 'fixtures/anagrafe-prova.json'), 'utf8'));
const risultato = (...valori: Parameters<typeof riga>[0][]): RisultatoElaborazione => ({
  tabella: tabella(valori.map((v) => riga(v))), applicati: [], daDecidere: [], riepilogo: {}, duplicate: [],
});
const trova = (righe: RigaLocalita[], luogo: string) => righe.find((r) => r.luogo === luogo);

describe('costruisciLocalita', () => {
  it('un luogo ripetuto in più celle e più file è una riga con il conteggio giusto', () => {
    const r = costruisciLocalita([risultato({ luoghiCitati: 'Liège' }, { luoghiCitati: 'Liège' }), risultato({ luoghiCitati: 'Liège' })], a, {});
    expect(r.righe).toHaveLength(1);
    expect(r.righe[0]).toMatchObject({ luogo: 'Liège', fascicoli: 3 });
  });
  it('la stessa scheda con il luogo in due campi conta una volta', () => {
    const r = costruisciLocalita([risultato({ luoghiCitati: 'Liège', luogoProduzione: 'Liège' })], a, {});
    expect(r.righe[0]?.fascicoli).toBe(1);
  });
  it('un luogo in anagrafe prende le sue coordinate e lo stato «in anagrafe»', () => {
    const l = trova(costruisciLocalita([risultato({ luoghiCitati: 'Liegi' })], a, {}).righe, 'Liegi');
    expect(l).toMatchObject({ stato: 'in anagrafe', lat: 50.6326, lon: 5.5797 });
  });
  it('un luogo assente è «da aggiungere» con coordinate vuote', () => {
    const l = trova(costruisciLocalita([risultato({ luoghiCitati: 'Atlantide' })], a, {}).righe, 'Atlantide');
    expect(l).toMatchObject({ stato: 'da aggiungere', lat: null, lon: null });
  });
  it('«verificato» con coordinate manuali usa quelle', () => {
    const r = costruisciLocalita([risultato({ luoghiCitati: 'Atlantide' })], a, { Atlantide: { stato: 'verificato', lat: 36.5, lon: -25.1 } });
    expect(r.righe[0]).toMatchObject({ stato: 'verificato', lat: 36.5, lon: -25.1 });
  });
  it('«verificato» senza coordinate resta senza coordinate', () => {
    const r = costruisciLocalita([risultato({ luoghiCitati: 'Atlantide' })], a, { Atlantide: { stato: 'verificato' } });
    expect(r.righe[0]).toMatchObject({ stato: 'verificato', lat: null, lon: null });
  });
  it('«cancella» esce dalle righe ed entra in cancellati con il numero di fascicoli', () => {
    const r = costruisciLocalita([risultato({ luoghiCitati: 'Atlantide' }, { luoghiCitati: 'Atlantide' })], a, { Atlantide: { stato: 'cancella' } });
    expect(r.righe).toEqual([]);
    expect(r.cancellati).toEqual([{ luogo: 'Atlantide', fascicoli: 2 }]);
  });
  it('la cella con tre luoghi separati da | dà tre luoghi; le parentesi non si spezzano', () => {
    const r = costruisciLocalita([risultato({ luoghiCitati: 'Liège|Antignano (Asti)|Atlantide' })], a, {});
    expect(r.righe.map((x) => x.luogo).sort()).toEqual(['Antignano (Asti)', 'Atlantide', 'Liège']);
    expect(trova(r.righe, 'Antignano (Asti)')?.stato).toBe('in anagrafe');
  });
  it('non usa il luogo di conservazione (è un ente)', () => {
    expect(costruisciLocalita([risultato({ luogoConservazione: 'Modena' })], a, {}).righe).toEqual([]);
  });
  it('ordine: più fascicoli prima, poi alfabetico', () => {
    const r = costruisciLocalita([risultato({ luoghiCitati: 'Bb|Aa' }, { luoghiCitati: 'Cc' }, { luoghiCitati: 'Cc' })], a, {});
    expect(r.righe.map((x) => x.luogo)).toEqual(['Cc', 'Aa', 'Bb']);
  });
});

describe('omonimi: vince il più vicino al luogo di produzione, e si segnala', () => {
  // «Mantova»: la città italiana è la principale; esiste un omonimo in Brasile
  const omo = caricaAnagrafe(JSON.stringify({ luoghi: [
    { forma: 'Mantova', varianti: [], paese: 'IT', lat: 45.156, lon: 10.791, fonte: 'wikidata:Q6247', descrizione: 'città italiana',
      omonimi: [{ paese: 'BR', lat: -20.0, lon: -45.0, fonte: 'wikidata:Q1', descrizione: 'comune brasiliano' }] },
    { forma: 'Belo Horizonte', varianti: [], paese: 'BR', lat: -19.9, lon: -43.9, fonte: 'wikidata:Q42800' },
    { forma: 'Venezia', varianti: [], paese: 'IT', lat: 45.44, lon: 12.32, fonte: 'wikidata:Q641' },
  ] }));
  it('senza luogo di produzione noto vince il più noto, ma resta «da verificare» con la nota', () => {
    const r = costruisciLocalita([risultato({ luoghiCitati: 'Mantova' })], omo, {});
    expect(r.righe[0]).toMatchObject({ stato: 'da verificare', lat: 45.156, lon: 10.791 });
    expect(r.righe[0]?.nota).toContain('il più noto');
    expect(r.righe[0]?.nota).toContain('comune brasiliano');
  });
  it('con un luogo di produzione vicino all\'omonimo vince l\'omonimo, con i chilometri in nota', () => {
    const r = costruisciLocalita([risultato({ luoghiCitati: 'Mantova', luogoProduzione: 'Belo Horizonte' })], omo, {});
    expect(r.righe.find((x) => x.luogo === 'Mantova')).toMatchObject({ stato: 'da verificare', lat: -20.0, lon: -45.0 });
    expect(r.righe.find((x) => x.luogo === 'Mantova')?.nota).toMatch(/più vicino al luogo di produzione \(\d+ km\)/);
  });
  it('se il più vicino è anche il più noto la scelta è ovvia: «in anagrafe», ma la nota resta', () => {
    const r = costruisciLocalita([risultato({ luoghiCitati: 'Mantova', luogoProduzione: 'Venezia' })], omo, {});
    expect(r.righe.find((x) => x.luogo === 'Mantova')).toMatchObject({ stato: 'in anagrafe', lat: 45.156, lon: 10.791 });
    expect(r.righe.find((x) => x.luogo === 'Mantova')?.nota).toContain('Omonimia');
  });
  it('se il curatore ha messo «verificato» la sua scelta non si tocca più', () => {
    const r = costruisciLocalita([risultato({ luoghiCitati: 'Mantova' })], omo, { Mantova: { stato: 'verificato', lat: 1, lon: 2 } });
    expect(r.righe[0]).toMatchObject({ stato: 'verificato', lat: 1, lon: 2, nota: null });
  });
});

describe('omonimi trascurabili', () => {
  const a2 = caricaAnagrafe(JSON.stringify({ luoghi: [
    { forma: 'Parigi', varianti: [], paese: 'FR', lat: 48.85, lon: 2.35, fonte: 'wikidata:Q90', collegamenti: 300,
      omonimi: [{ paese: 'IT', lat: 44.6, lon: 10.2, fonte: 'wikidata:Q18442925', descrizione: 'frazione di Felino', collegamenti: 3 }] },
    { forma: 'Modena', varianti: [], paese: 'IT', lat: 44.65, lon: 10.93, fonte: 'wikidata:Q279', collegamenti: 200 },
  ] }));
  it('una frazione vicina ma poco nota non batte la capitale: nessuna ambiguità, nessuna segnalazione', () => {
    const r = costruisciLocalita([risultato({ luoghiCitati: 'Parigi', luogoProduzione: 'Modena' })], a2, {});
    const p = r.righe.find((x) => x.luogo === 'Parigi');
    expect(p).toMatchObject({ stato: 'in anagrafe', lat: 48.85, lon: 2.35, nota: null });
  });
  it('un omonimo comparabile (almeno un quarto dei collegamenti) resta in gioco', () => {
    const a3 = caricaAnagrafe(JSON.stringify({ luoghi: [
      { forma: 'Mantova', varianti: [], paese: 'IT', lat: 45.15, lon: 10.79, fonte: 'wikidata:Q6247', collegamenti: 100,
        omonimi: [{ paese: 'BR', lat: -20, lon: -45, fonte: 'wikidata:Q1', collegamenti: 40 }] },
    ] }));
    const r = costruisciLocalita([risultato({ luoghiCitati: 'Mantova' })], a3, {});
    expect(r.righe[0]).toMatchObject({ stato: 'da verificare' });
  });
});

describe('luoghi a livello di comune', () => {
  const an = caricaAnagrafe(JSON.stringify({ luoghi: [
    { forma: 'Pazzano (Serramazzoni)', varianti: [], paese: 'IT', lat: 44.4, lon: 10.8, fonte: 'comune-di:wikidata:Q1' },
    { forma: 'Fiorano (Modena)', varianti: [], paese: 'IT', lat: 44.5, lon: 10.8, fonte: 'comune-incerto:Fiorano Modenese' },
  ] }));
  it('una frazione con le coordinate del comune è «in anagrafe»: per Arianna basta il comune', () => {
    const l = trova(costruisciLocalita([risultato({ luoghiCitati: 'Pazzano (Serramazzoni)' })], an, {}).righe, 'Pazzano (Serramazzoni)');
    expect(l).toMatchObject({ stato: 'in anagrafe', lat: 44.4, lon: 10.8 });
    expect(l?.nota).toMatch(/comune/);
  });
  it('se più comuni hanno quel nome e se ne è scelto uno, resta «da verificare»', () => {
    const l = trova(costruisciLocalita([risultato({ luoghiCitati: 'Fiorano (Modena)' })], an, {}).righe, 'Fiorano (Modena)');
    expect(l).toMatchObject({ stato: 'da verificare' });
  });
});

describe('localitaInCsv', () => {
  it('ha l\'intestazione, i numeri con il punto e protegge virgole e virgolette nei nomi', () => {
    const righe: RigaLocalita[] = [
      { luogo: 'Liège', fascicoli: 2, lat: 50.6326, lon: 5.5797, stato: 'in anagrafe', nota: null },
      { luogo: 'Castel "Nuovo", Napoli', fascicoli: 1, lat: null, lon: null, stato: 'da aggiungere', nota: null },
    ];
    const csv = localitaInCsv(righe);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv.replace('﻿', '').split('\r\n')).toEqual([
      'luogo,fascicoli,latitudine,longitudine,stato,nota',
      'Liège,2,50.6326,5.5797,in anagrafe,',
      '"Castel ""Nuovo"", Napoli",1,,,da aggiungere,',
      '',
    ]);
  });
});

describe('anagrafe reale: Venezia', () => {
  const vera = caricaAnagrafe(readFileSync(resolve(__dirname, '../anagrafe/luoghi.json'), 'utf8'));
  it('Venezia resta il comune, anche con un luogo di produzione vicino a una frazione omonima', () => {
    const r = costruisciLocalita([risultato({ luoghiCitati: 'Venezia', luogoProduzione: 'Bologna' })], vera, {});
    const v = r.righe.find((x) => x.luogo === 'Venezia');
    expect(v).toMatchObject({ stato: 'in anagrafe' });
    expect(v?.lat).toBeCloseTo(45.44, 1);
    expect(v?.nota).toBeFalsy();
  });
});

describe('omonimi che non sono città: fiumi, stazioni, province, e gli stati', () => {
  const a3 = caricaAnagrafe(JSON.stringify({ luoghi: [
    { forma: 'Sarno', varianti: [], paese: 'IT', lat: 40.81, lon: 14.62, fonte: 'wikidata:Q81658', descrizione: 'comune italiano', collegamenti: 54,
      omonimi: [{ paese: 'IT', lat: 40.7, lon: 14.55, fonte: 'wikidata:Q1084625', descrizione: 'fiume della Campania', collegamenti: 17 }] },
    { forma: 'Liège', varianti: [], paese: 'BE', lat: 50.63, lon: 5.58, fonte: 'wikidata:Q3992', descrizione: 'città del Belgio', collegamenti: 128,
      omonimi: [
        { paese: 'BE', lat: 50.5, lon: 5.7, fonte: 'wikidata:Q1127', descrizione: 'provincia del Belgio', collegamenti: 89 },
        { paese: 'FR', lat: 48.88, lon: 2.32, fonte: 'wikidata:Q1866688', descrizione: 'stazione della metropolitana di Parigi', collegamenti: 20 }] },
    { forma: 'Napoli', varianti: [], paese: 'IT', lat: 40.85, lon: 14.27, fonte: 'wikidata:Q2634' },
    { forma: 'Spagna', varianti: [], paese: 'IT', lat: 41.9, lon: 12.48, fonte: 'wikidata:Q1', descrizione: 'stazione della metropolitana di Roma', collegamenti: 19 },
  ] }));
  it('un fiume vicino al luogo di produzione non batte il comune con lo stesso nome', () => {
    const l = trova(costruisciLocalita([risultato({ luoghiCitati: 'Sarno', luogoProduzione: 'Napoli' })], a3, {}).righe, 'Sarno');
    expect(l).toMatchObject({ lat: 40.81, lon: 14.62 });
  });
  it('né una provincia né una stazione battono la città', () => {
    const l = trova(costruisciLocalita([risultato({ luoghiCitati: 'Liège', luogoProduzione: 'Napoli' })], a3, {}).righe, 'Liège');
    expect(l).toMatchObject({ lat: 50.63, lon: 5.58 });
  });
  it('il nome di uno stato prende il centro del paese, non la stazione o la frazione omonima', () => {
    const l = trova(costruisciLocalita([risultato({ luoghiCitati: 'Spagna' })], a3, {}).righe, 'Spagna');
    expect(l).toMatchObject({ stato: 'in anagrafe', lat: 40.2, lon: -3.7 });
    expect(l?.nota).toContain('Stato');
  });
});
