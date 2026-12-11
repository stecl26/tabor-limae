// Casi dal corpus reale (valori rappresentativi). `atteso` = valore dopo controllaTesto.
import type { Campo } from '../../src/core/tipi';

export interface CasoReale {
  campo: Campo;
  input: string;
  atteso: string;
}

export const CASI_REALI: CasoReale[] = [
  { campo: 'soggettario', input: 'Sacramenti ', atteso: 'Sacramenti' },
  { campo: 'persone', input: 'Campana, Guglielmo\n', atteso: 'Campana, Guglielmo' },
  { campo: 'persone', input: 'Paj, Maurizio |Mossa, Giovanni', atteso: 'Paj, Maurizio|Mossa, Giovanni' },
  { campo: 'persone', input: 'Carli, Carlo; Carli Maurizio', atteso: 'Carli, Carlo|Carli Maurizio' },
  {
    campo: 'persone',
    input: 'Cavani, Maria (Vincenzi, Maria; Borghi, Maria)|Salvarani, Francesco',
    atteso: 'Cavani, Maria (Vincenzi, Maria; Borghi, Maria)|Salvarani, Francesco',
  },
  { campo: 'persone', input: 'Eugenio IV (Condulmer, Gabriele; papa)', atteso: 'Eugenio IV (Condulmer, Gabriele; papa)' },
  {
    campo: 'luoghiCitati',
    input: 'Solignano Vecchio (Solignano Nuovo|Castelvetro di Modena)',
    atteso: 'Solignano Vecchio (Solignano Nuovo; Castelvetro di Modena)',
  },
  { campo: 'persone', input: 'Narro , Giovanni|Narro, Oddone', atteso: 'Narro, Giovanni|Narro, Oddone' },
  { campo: 'soggettario', input: 'Eresia ; Magia', atteso: 'Eresia|Magia' },
  { campo: 'soggettario', input: 'Magia|Magia', atteso: 'Magia' },
  { campo: 'soggettario', input: 'A|B|', atteso: 'A|B' },
  { campo: 'lingua', input: 'Italiano|Latino', atteso: 'italiano; latino' },
  { campo: 'lingua', input: 'italiano; latino', atteso: 'italiano; latino' },
  {
    campo: 'manifestIIIF',
    input: 'https://w3id.org/vhmml/readingRoom/view/175857 ',
    atteso: 'https://w3id.org/vhmml/readingRoom/view/175857',
  },
  { campo: 'noteLibere', input: 'Vedi https://w3id.org/x', atteso: 'Vedi https://w3id.org/x' },
  {
    campo: 'regesto',
    input: 'Nome del luogo: Modena\nTipo di reato: Magia',
    atteso: 'Nome del luogo: Modena\nTipo di reato: Magia.',
  },
  { campo: 'regesto', input: 'Davvero?', atteso: 'Davvero?' },
  { campo: 'altezza', input: '297 mm', atteso: '297' },
  { campo: 'numerazione', input: '1r-141v', atteso: '1r-141v' },
  { campo: 'numerazione', input: '271-287; 9-155', atteso: '271-287; 9-155' },
  { campo: 'numerazione', input: '1-104|1-72', atteso: '1-104; 1-72' },
  { campo: 'numerazione', input: '1rv, 3v', atteso: '1rv; 3v' },
  { campo: 'numerazione', input: '1r-[51v]', atteso: '1r-[51v]' },
  { campo: 'luogoProduzione', input: 'Modena|Bologna', atteso: 'Modena|Bologna' },
];

/** Valori disordinati per la prova di idempotenza (oltre ai casi reali). */
export const VALORI_DISORDINATI: { campo: Campo; input: string }[] = [
  { campo: 'persone', input: '  Rossi ,  Mario ;; Bianchi, Luca | | Rossi , Mario \n' },
  { campo: 'persone', input: 'X (a | b ; c)|Y (d;e' },
  { campo: 'persone', input: 'Z (a (b|c); d) ; W' },
  { campo: 'soggettario', input: 'magia ; eresia|  censura\n|Magia' },
  { campo: 'lingua', input: 'Latino|Italiano ;Greco; ' },
  { campo: 'regesto', input: 'nome  del luogo :  Modena \n\n tipo .' },
  { campo: 'regesto', input: 'abc def ,  ghi' },
  { campo: 'noteLibere', input: 'vedi https://w3id.org/x ' },
  { campo: 'altezza', input: ' 297 mm ' },
  { campo: 'numerazione', input: ' 1-104 | 1-72 ,3v ' },
  { campo: 'titolo', input: '"citazione"' },
  { campo: 'tipologiaSupporto', input: 'Cartaceo ' },
  { campo: 'idImmagine', input: '  abc 123  ' },
  { campo: 'luogoProduzione', input: 'Modena ;Bologna |' },
];
