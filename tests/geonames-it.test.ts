import { describe, expect, it } from 'vitest';
import { comuneEsatto, leggiGeonamesIT, risolviFrazione } from '../strumenti/collaudo/geonames-it';

// id, nome, ascii, alternativi, lat, lon, classe, codice, paese, cc2, adm1, adm2, adm3, adm4, popolazione
const riga = (nome: string, alt: string, lat: number, lon: number, classe: string, codice: string, adm2: string, adm3: string, pop = 0) =>
  ['1', nome, nome, alt, lat, lon, classe, codice, 'IT', '', '05', adm2, adm3, '', pop].join('\t');
const dati = leggiGeonamesIT([
  riga('Fiorano Modenese', '', 44.53, 10.82, 'A', 'ADM3', 'MO', '036014', 17000),
  riga('Fiorano al Serio', '', 45.8, 9.8, 'A', 'ADM3', 'BG', '016109', 3000),
  riga('Modena', '', 44.65, 10.93, 'A', 'ADM3', 'MO', '036023', 180000),
  riga('Medolla', '', 44.84, 11.07, 'A', 'ADM3', 'MO', '036021', 6000),
  riga('Bastiglia', '', 44.72, 11.0, 'A', 'ADM3', 'MO', '036004', 4000),
  riga('Provincia di Modena', '', 44.5, 10.9, 'A', 'ADM2', 'MO', ''),
  riga('Spezzano', '', 44.5, 10.78, 'P', 'PPL', 'MO', '036014', 2000),
  riga('Spezzano', '', 42.3, 12.5, 'P', 'PPL', 'RM', '058000', 50),
  riga('Marzaglia', '', 44.65, 10.8, 'P', 'PPL', 'MO', '036023', 900),
].join('\n'));

describe('geonames IT', () => {
  it('«Spezzano (Fiorano)»: la frazione nel comune giusto, non l\'omonima del Lazio', () => {
    expect(risolviFrazione(dati, 'Spezzano', 'Fiorano')).toMatchObject({ livello: 'frazione', lat: 44.5, comune: 'Fiorano Modenese' });
  });
  it('«Marzaglia (Modena)»: Modena è comune e provincia', () => {
    expect(risolviFrazione(dati, 'Marzaglia', 'Modena')).toMatchObject({ livello: 'frazione', lat: 44.65, lon: 10.8 });
  });
  it('«Medolla (Modena)»: un comune della provincia', () => {
    expect(risolviFrazione(dati, 'Medolla', 'Modena')).toMatchObject({ livello: 'comune', nome: 'Medolla' });
  });
  it('frazione sconosciuta: coordinate del comune; se i comuni sono più di uno il più popoloso, da verificare', () => {
    expect(risolviFrazione(dati, 'Sconosciuta', 'Modena')).toMatchObject({ livello: 'comune', nome: 'Modena' });
    expect(risolviFrazione(dati, 'Sconosciuta', 'Fiorano')).toMatchObject({ nome: 'Fiorano Modenese', incerto: true });
  });
  it('un nome senza parentesi che è un comune solo', () => {
    expect(comuneEsatto(dati, 'Bastiglia')).toMatchObject({ lat: 44.72 });
    expect(comuneEsatto(dati, 'Fiorano')).toBeNull();
  });
});
