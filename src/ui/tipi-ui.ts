import type { Previsione } from '../core/previsione';
// Tipi condivisi tra pagina e Web Worker (solo dati semplici, clonabili con postMessage).
import { SCELTE_ARCHIVIO_VUOTE, type Correzione, type ScelteArchivio, type Segnalibro } from '../core/decisioni';
import type { Caso } from '../core/casi';
import type { SicurePerBusta, SicureRegola } from './sicure';
import type { LuogoDecisoManuale } from '../core/localita';
import type { Modalita } from '../core/motore';

export type { Modalita };

/** Testi YAML delle regole, per nome file (come li vuole `caricaRegole`). */
export type SorgentiRegole = Record<string, string>;

/** Ciò che l'analisi sa oltre alle regole: le scelte sui luoghi e le sostituzioni fatte dall'anagrafe. Dati semplici, per il Worker. */
export interface ExtraElaborazione {
  manuali: Record<string, LuogoDecisoManuale>;
  corrette: Correzione[];
  /** Le scelte del curatore lette dal foglio «Decisioni»: per tutti i fogli, per foglio, per fascicolo. */
  scelte: ScelteArchivio;
  /** L'ultimo fascicolo revisionato, letto dal file o inserito dalla pagina. */
  segnalibro?: Segnalibro | null;
  /** Quali file costruire: la costruzione è la parte lenta, e di norma ne serve uno solo. Assente = tutti; i non richiesti restano vuoti. */
  produci?: readonly ('rapporto' | 'pulito' | 'evidenziato')[];
}

export const EXTRA_VUOTO: ExtraElaborazione = { manuali: {}, corrette: [], scelte: SCELTE_ARCHIVIO_VUOTE, segnalibro: null };

/** I numeri che la pagina mostra su ciò che c'è da decidere e sui luoghi. */
interface SintesiDecisioni {
  /** Proposte probabili già nel file (in «correggi»). */
  casiApplicati: number;
  /** Casi in «Decisioni» che aspettano una scelta. */
  casiDaDecidere: number;
  /** Di quelli da decidere, quanti non hanno una proposta (il curatore scrive la forma). */
  casiSenzaProposta: number;
  luoghi: number;
  luoghiDaAggiungere: number;
  /** Luoghi con omonimi: il tool ha scelto il più vicino al luogo di produzione e chiede una verifica. */
  luoghiDaVerificare: number;
}

export interface VoceRiepilogo {
  regola: string;
  conteggio: number;
  /** Quanti esiti per certezza (sicura, probabile, dubbia). */
  certezze: Record<string, number>;
}

export interface EsitoFoglio {
  nomeFoglio: string;
  generazione: string;
  righe: number;
  /** Campi del modello (sempre tutti) più le colonne non mappate trovate nel foglio. */
  colonneModello: number;
  colonneNonMappate: number;
  /** I nomi delle colonne fuori modello: non entrano nel file pulito, restano nel rapporto. */
  nomiNonMappate: string[];
  avvisi: string[];
  /** Segnature che compaiono più volte nel foglio: gruppi e fascicoli coinvolti. */
  segnatureRipetute: { gruppi: number; fascicoli: number };
  applicati: number;
  daDecidere: number;
  riepilogo: VoceRiepilogo[];
}

/** Una busta del foglio con il numero di fascicoli che contiene (`busta` nulla: fascicoli senza busta riconoscibile). */
interface BustaRevisione {
  busta: string | null;
  fascicoli: number;
}

interface FoglioRevisione {
  nomeFoglio: string;
  fascicoli: number;
  /** Nell'ordine di comparsa nel foglio. */
  buste: BustaRevisione[];
}

/** Tutto ciò che serve alla pagina di revisione: i casi da decidere, per fascicolo e per busta. */
export interface Revisione {
  /** Casi come li applicherebbe «correggi»: `applicata` dice se la proposta è già nel file. */
  casi: Caso[];
  fogli: FoglioRevisione[];
  segnalibro: (Segnalibro & { busta: string | null }) | null;
  /** Le correzioni sicure già nel file, per regola (con le coppie prima → dopo) e per busta. */
  sicure: SicureRegola[];
  sicurePerBusta: SicurePerBusta[];
}

export interface EsitoElaborazione {
  nomeFile: string;
  modalita: Modalita;
  fogli: EsitoFoglio[];
  applicati: number;
  daDecidere: number;
  riepilogo: VoceRiepilogo[];
  /** Il rapporto: tutti i fogli (Report, Decisioni, Località…); è anche la bozza da cui riprendere. */
  xlsx: ArrayBuffer;
  /** Il file pronto per Arianna: un solo foglio Tab, pulito. */
  xlsxPulito: ArrayBuffer;
  /** Lo stesso file con le celle corrette in giallo e la nota del valore di prima (a richiesta). */
  xlsxEvidenziato: ArrayBuffer;
  /** I luoghi con le coordinate, come CSV (UTF-8 con BOM). */
  localitaCsv: string;
  sintesi: SintesiDecisioni;
  revisione: Revisione;
  /** `<originale>.corretto.xlsx` oppure `<originale>.verifica.xlsx`. */
  nomeSuggerito: string;
  /** `<originale>.rapporto.xlsx`. */
  nomeRapporto: string;
  /** `<originale>.localita.csv`. */
  nomeLocalita: string;
  /** Una previsione d'impatto per foglio; `null` se il riferimento del portale non c'è o non si legge. */
  previsione: PrevisioneFoglio[] | null;
  previsioneNonDisponibile: { motivo: 'assente' | 'errore'; dettaglio: string } | null;
}

interface PrevisioneFoglio {
  nomeFoglio: string;
  previsione: Previsione;
}

export type Progresso = (fatto: number, totale: number) => void;

export type Elaboratore = (
  file: File,
  modalita: Modalita,
  progresso?: Progresso,
  /** Regole da usare al posto di quelle incorporate (ad esempio con le decisioni caricate). */
  sorgenti?: SorgentiRegole,
  extra?: ExtraElaborazione,
) => Promise<EsitoElaborazione>;

/** Messaggi pagina -> worker. */
export type RichiestaLavoratore =
  | {
      tipo: 'elabora';
      dati: ArrayBuffer;
      nomeFile: string;
      modalita: Modalita;
      sorgenti: SorgentiRegole;
      extra: ExtraElaborazione;
    }
  | { tipo: 'allinea'; scelte: ScelteArchivio };

/** Messaggi worker -> pagina. */
export type RispostaLavoratore =
  | { tipo: 'avanzamento'; fatto: number; totale: number }
  | { tipo: 'fine'; esito: EsitoElaborazione }
  | { tipo: 'allineate'; scelte: ScelteArchivio; corrette: Correzione[] }
  | { tipo: 'errore'; messaggio: string };

/** Porta le scelte di una bozza alle forme dell'anagrafe. L'anagrafe sta nel worker, non nella pagina. */
export type AllineaScelte = (scelte: ScelteArchivio) => Promise<{ scelte: ScelteArchivio; corrette: Correzione[] }>;

/** Errore con messaggio già pronto per l'utente, in italiano. */
export class ErroreUtente extends Error {}
