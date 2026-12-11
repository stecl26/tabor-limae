export const CAMPI = [
  'segnatura',
  'altraSegnatura',
  'titolo',
  'estremoRemoto',
  'estremoRecente',
  'tipologiaSupporto',
  'supportoMateriale',
  'altezza',
  'larghezza',
  'tipoNumerazione',
  'numerazione',
  'epocaNumerazione',
  'consistenzaQuantita',
  'consistenzaUnita',
  'tipologiaDocumentaria',
  'regesto',
  'persone',
  'luogoConservazione',
  'luogoProduzione',
  'luoghiCitati',
  'soggettoProduttore',
  'soggettiCitati',
  'soggettario',
  'eventi',
  'noteLibere',
  'lingua',
  'manifestIIIF',
  'idImmagine',
] as const;

export type Campo = (typeof CAMPI)[number];

export type Riga = Record<Campo, string>;

export type Certezza = 'sicura' | 'probabile' | 'dubbia';

export interface Esito {
  campo: Campo;
  prima: string;
  /** `null` per le segnalazioni senza proposta. */
  dopo: string | null;
  regola: string;
  certezza: Certezza;
  messaggio: string;
}

export interface Tabella {
  nomeFile: string;
  generazione: 'vecchio-modena' | 'torino-bologna' | 'nuovo' | 'sconosciuta';
  nomeFoglio: string;
  righe: Riga[];
  numeriRiga: number[];
  extra: { intestazione: string; valori: string[] }[];
  avvisi: string[];
}

/** Dove sta una riga nell'archivio: la segnatura intera e, se riconoscibili, busta e fascicolo. */
export interface Posizione {
  segnatura: string;
  /** Contenitore indicato nella segnatura, come scritto («b. 2»); `null` se non riconoscibile. */
  busta: string | null;
  /** Etichetta del fascicolo dentro la busta («fasc. 1»); `null` se la segnatura non la indica. */
  fascicolo: string | null;
}

export interface EsitoRiga extends Esito, Posizione {
  /** Riga 1-based sul foglio, intestazione = riga 1. */
  riga: number;
}

/** Esito di un controllo su un singolo valore: il valore dopo le correzioni sicure e gli esiti prodotti. */
export interface RisultatoControllo {
  valore: string;
  esiti: Esito[];
}
