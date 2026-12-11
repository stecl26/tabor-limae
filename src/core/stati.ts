// Gli stati citati come luogo (Francia, Spagna…): l'anagrafe li confonde con frazioni e stazioni omonime
// (la «Spagna» di Wikidata è una fermata della metropolitana di Roma), quindi le coordinate sono il centro del paese.
export const STATI: Readonly<Record<string, { lat: number; lon: number }>> = {
  Francia: { lat: 46.6, lon: 2.4 }, Spagna: { lat: 40.2, lon: -3.7 }, Portogallo: { lat: 39.6, lon: -8.0 },
  Germania: { lat: 51.2, lon: 10.4 }, Inghilterra: { lat: 52.6, lon: -1.5 }, Scozia: { lat: 56.8, lon: -4.2 },
  Irlanda: { lat: 53.2, lon: -8.0 }, Svizzera: { lat: 46.8, lon: 8.2 }, Austria: { lat: 47.6, lon: 14.1 },
  Belgio: { lat: 50.6, lon: 4.7 }, Olanda: { lat: 52.2, lon: 5.5 }, Lussemburgo: { lat: 49.8, lon: 6.1 },
  Grecia: { lat: 39.1, lon: 22.9 }, Polonia: { lat: 52.1, lon: 19.4 }, Ungheria: { lat: 47.2, lon: 19.5 },
  Croazia: { lat: 45.1, lon: 15.2 }, Slovenia: { lat: 46.1, lon: 14.8 }, Svezia: { lat: 62.0, lon: 15.0 },
  Turchia: { lat: 39.0, lon: 35.2 }, Boemia: { lat: 49.8, lon: 15.5 }, Fiandre: { lat: 51.0, lon: 3.7 },
  Egitto: { lat: 26.8, lon: 30.8 }, Tunisia: { lat: 34.0, lon: 9.0 },
};
