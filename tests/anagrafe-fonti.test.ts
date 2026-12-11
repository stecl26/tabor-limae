import { describe, expect, it } from 'vitest';
import { simile, daGeonames, daNominatim, indiceGeonames, leggiGeonames } from '../strumenti/collaudo/anagrafe-fonti';

const riga = (id: string, nome: string, alt: string, lat: number, lon: number, paese: string, pop: number) =>
  [id, nome, nome, alt, lat, lon, 'P', 'PPL', paese, '', '', '', '', '', pop, '', '', '', '', ''].join('\t');

describe('GeoNames', () => {
  const testo = [
    riga('1', 'Liège', 'Liege,Luik,Lüttich', 50.63, 5.57, 'BE', 190000),
    riga('2', 'Lüttich', '', 51, 7, 'DE', 500),
    'riga rotta',
  ].join('\n');
  const indice = indiceGeonames(leggiGeonames(testo));

  it('salta le righe rotte e trova per nome alternativo senza badare ad accenti', () => {
    expect(leggiGeonames(testo)).toHaveLength(2);
    const l = daGeonames(indice, 'Liege');
    expect(l).toMatchObject({ forma: 'Liege', paese: 'BE', lat: 50.63, lon: 5.57, fonte: 'geonames:1' });
    expect(l?.varianti).toEqual(['Liège']); // niente nomi alternativi: sono rumore
  });
  it('con più luoghi dello stesso nome vince il più popoloso', () => {
    expect(daGeonames(indice, 'Lüttich')?.fonte).toBe('geonames:1');
  });
  it('luogo sconosciuto: null', () => {
    expect(daGeonames(indice, 'Atlantide')).toBeNull();
  });
});

describe('Nominatim', () => {
  it('prende il primo risultato con un nome uguale, scarta i soli simili', () => {
    const l = daNominatim(
      [
        { osm_type: 'node', osm_id: 9, lat: '1', lon: '2', name: 'Roma Nord', address: { country_code: 'it' } },
        { osm_type: 'relation', osm_id: 41485, lat: '41.9', lon: '12.5', name: 'Roma', namedetails: { name: 'Roma', 'name:en': 'Rome' }, address: { country_code: 'it' } },
      ],
      'Rome',
    );
    expect(l).toMatchObject({ forma: 'Rome', paese: 'IT', lat: 41.9, lon: 12.5, fonte: 'osm:relation/41485' });
  });
  it('nessun nome uguale o coordinate illeggibili: null', () => {
    expect(daNominatim([{ lat: 'x', lon: 'y', name: 'Roma' }], 'Roma')).toBeNull();
    expect(daNominatim([{ lat: '1', lon: '2', name: 'Altro' }], 'Roma')).toBeNull();
  });
});

describe('simile', () => {
  it('stesse parole senza preposizioni, una parola in più, o due lettere di differenza', () => {
    expect(simile('Castelnuovo Garfagnana', 'Castelnuovo di Garfagnana')).toBe(true);
    expect(simile('Fiorano', 'Fiorano Modenese')).toBe(true);
    expect(simile('Basel', 'Basilea')).toBe(false);
    expect(simile('Gerusalemme', 'Gerusalemm')).toBe(true);
  });
  it('nomi diversi o troppo lontani non sono simili', () => {
    expect(simile('Fiorano', 'Fiorano al Serio Lombardo Alto')).toBe(false);
    expect(simile('Roma', 'Rimini')).toBe(false);
    expect(simile('Padova', 'Pavia')).toBe(false);
  });
});
