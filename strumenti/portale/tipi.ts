// Tipi della lettura del portale Arianna (solo Node). I valori restano come arrivano: nessun trim.

export interface EntitaCollegata {
  id: string;
  label: string;
  tipo: string;
  relazione: string;
  qualificazione: string | null;
}

export interface NodoPortale {
  id: string;
  label: string;
  /** `document_classification`, per esempio `a4.oc.ua.UA`. */
  classificazione: string;
  /** Etichette dei nodi sopra (archivio digitale, sezione, archivio, serie, busta…). */
  percorso: string[];
  /** Campi semplici (`key` → `value`). */
  campi: Record<string, string>;
  /** Gruppi di campi: nome del gruppo → una voce per ogni istanza non vuota. */
  gruppi: Record<string, Record<string, string>[]>;
  entita: EntitaCollegata[];
}

export interface NodoAlbero {
  id: string;
  label: string;
  classificazione: string;
  figli: NodoAlbero[];
}

export interface Manifest {
  versione: 1;
  data: string;
  completa: boolean;
  conteggi: { nodiAlbero: number; schede: number; nodi: number };
  errori: string[];
}
