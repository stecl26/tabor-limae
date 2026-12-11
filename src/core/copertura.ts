// Copertura: per ogni campo, la norma della Guida, i controlli che la verificano e ciò che NON si verifica.
// Serve a non far leggere «zero rilievi» come «tutto a posto» (il foglio «Copertura» del file corretto).
import type { RisultatoElaborazione } from './motore';
import { CAMPI, type Campo } from './tipi';

interface VoceCopertura {
  /** La regola della Guida in una riga. */
  norma: string;
  /** Id di regola o famiglie con asterisco (`data.*`). Vuoto = nessun controllo. */
  controlli: string[];
  /** Ciò che non si verifica. */
  limiti: string[];
}

const T = 'testo.*';

export const COPERTURA: Record<Campo, VoceCopertura> = {
  segnatura: { norma: 'Segnatura con l’iniziale maiuscola e gli spazi in ordine; mai modificata nella sostanza.', controlli: [T], limiti: ['il formato per archivio non è verificato (solo avvisi su segnature ripetute e busta mancante)'] },
  altraSegnatura: { norma: 'Altre segnature separate da «|».', controlli: [T], limiti: ['il contenuto non è verificato'] },
  titolo: { norma: 'Titolo sempre compilato, iniziale maiuscola.', controlli: [T], limiti: ['fedeltà al titolo originale e virgolette del titolo', 'refusi nel testo'] },
  estremoRemoto: { norma: 'Date nelle forme della Guida; l’estremo remoto deve essere presente.', controlli: ['data.*', 'incrocio.*'], limiti: ['la data non è confrontata con il contenuto della scheda'] },
  estremoRecente: { norma: 'Date nelle forme della Guida; resta vuoto se non c’è una seconda data.', controlli: ['data.*', 'incrocio.*'], limiti: ['la data non è confrontata con il contenuto della scheda'] },
  tipologiaSupporto: { norma: 'Sostantivo della tipologia, minuscolo.', controlli: [T, 'vocabolario.*'], limiti: ['la concordanza si controlla solo per i sostantivi noti (registro, filza, carta, fascicolo, volume…)'] },
  supportoMateriale: { norma: 'Cartaceo, pergamenaceo, papiraceo o membranaceo, concordato in genere e numero con la tipologia.', controlli: [T, 'vocabolario.*', 'supporto.*'], limiti: ['sostantivo di tipologia sconosciuto: nessun giudizio sulla concordanza'] },
  altezza: { norma: 'Solo un numero, in millimetri.', controlli: [T, 'incrocio.*'], limiti: ['la misura non è confrontata con l’unità reale'] },
  larghezza: { norma: 'Solo un numero, in millimetri.', controlli: [T, 'incrocio.*'], limiti: ['la misura non è confrontata con l’unità reale'] },
  tipoNumerazione: { norma: '«per carte» o «per pagine».', controlli: [T, 'vocabolario.*', 'incrocio.*'], limiti: [] },
  numerazione: { norma: 'Intervalli di carte o pagine, separati da «; ».', controlli: [T, 'incrocio.*'], limiti: ['la numerazione non è confrontata con la consistenza reale'] },
  epocaNumerazione: { norma: '«originale» o «moderna», con eventuale indicazione degli intervalli.', controlli: [T, 'vocabolario.*', 'incrocio.*'], limiti: [] },
  consistenzaQuantita: { norma: 'Solo il numero della consistenza.', controlli: [T, 'incrocio.*'], limiti: [] },
  consistenzaUnita: { norma: '«per carte» o «per pagine».', controlli: [T, 'vocabolario.*', 'incrocio.*'], limiti: [] },
  tipologiaDocumentaria: { norma: 'Voci del vocabolario delle tipologie, iniziale maiuscola, separate da «; ».', controlli: [T, 'vocabolario.*'], limiti: ['«Editti» è ammessa come estensione dichiarata'] },
  regesto: { norma: 'Iniziale maiuscola, punto finale, virgolette apicali per titoli e citazioni.', controlli: [T], limiti: ['contenuto e refusi nel testo', 'corrispondenza con il documento'] },
  persone: { norma: 'Cognome, Nome; particelle posposte; voci separate da «|»; religiosi e sovrani con le loro eccezioni.', controlli: [T, 'persona.*', 'eccezione.*', 'variante.*'], limiti: ['titoli nobiliari obbligatori', 'nomi di religione', 'date di vita', 'identità reale delle persone'] },
  luogoConservazione: { norma: 'Solo il nome della città in cui è conservato il fondo.', controlli: [T, 'vocabolario.*', 'eccezione.*'], limiti: ['la città non è verificata'] },
  luogoProduzione: { norma: 'Luoghi di produzione nella lingua del paese, in ordine significativo.', controlli: [T, 'luogo.*', 'variante.*'], limiti: ['l’ordine non si tocca e non si verifica'] },
  luoghiCitati: { norma: 'Luoghi nella lingua del paese (estero: «Paris (Parigi)»), in ordine alfabetico.', controlli: [T, 'luogo.*', 'variante.*'], limiti: ['l’omonimia tra luoghi si segnala solo per i luoghi in anagrafe'] },
  soggettoProduttore: { norma: '«Inquisizione di …» o «Sant’Uffizio» (per Roma).', controlli: [T, 'vocabolario.*', 'eccezione.*', 'variante.*'], limiti: ['la sede non è confrontata con il luogo di produzione'] },
  soggettiCitati: { norma: 'Enti e sedi: Inquisizione, Diocesi, Arcidiocesi o Patriarcato di …', controlli: [T, 'vocabolario.*', 'eccezione.*', 'variante.*'], limiti: ['l’esistenza dell’ente non è verificata'] },
  soggettario: { norma: 'Termini del soggettario (21), iniziale maiuscola, in ordine alfabetico.', controlli: [T, 'vocabolario.*'], limiti: ['la materia non è verificata sul contenuto', '«Miracoli» e «Scienze» non hanno descrizione nella Guida'] },
  eventi: { norma: 'Solo se l’intitolazione originale cita un evento; iniziale maiuscola.', controlli: [T], limiti: ['presenza dell’evento nel titolo non verificata'] },
  noteLibere: { norma: 'Iniziale maiuscola e punto fermo finale.', controlli: [T], limiti: ['contenuto e refusi nel testo'] },
  lingua: { norma: 'Lingua del documento, iniziale minuscola, separate da «; ».', controlli: [T, 'vocabolario.*'], limiti: ['la lingua reale del documento non è verificata'] },
  manifestIIIF: { norma: 'URL del manifest IIIF.', controlli: [], limiti: ['solo ripulito, nessuna verifica dell’URL'] },
  idImmagine: { norma: 'Nome del file o della cartella di immagini.', controlli: [], limiti: ['solo ripulito, nessuna verifica'] },
};

if (Object.keys(COPERTURA).length !== CAMPI.length) throw new Error('COPERTURA deve avere una voce per ogni campo.');

/** Vero se l'id di regola è coperto da una delle voci (esatto o famiglia con asterisco). */
export function coperta(idRegola: string, controlli: readonly string[]): boolean {
  return controlli.some((c) => (c.endsWith('*') ? idRegola.startsWith(c.slice(0, -1)) : c === idRegola));
}

export interface RigaCopertura {
  campo: Campo;
  norma: string;
  controlli: string;
  limiti: string;
  celleControllate: number;
  rilievi: number;
}

export function campiSenzaControlli(): number {
  return CAMPI.filter((c) => COPERTURA[c].controlli.length === 0).length;
}

export function righeCopertura(risultati: RisultatoElaborazione[]): RigaCopertura[] {
  const celle = new Map<Campo, number>();
  const rilievi = new Map<Campo, number>();
  for (const r of risultati) {
    for (const riga of r.tabella.righe) {
      for (const c of CAMPI) if (String(riga[c] ?? '').trim() !== '') celle.set(c, (celle.get(c) ?? 0) + 1);
    }
    for (const e of [...r.applicati, ...r.daDecidere]) rilievi.set(e.campo, (rilievi.get(e.campo) ?? 0) + 1);
  }
  return CAMPI.map((campo) => ({
    campo,
    norma: COPERTURA[campo].norma,
    controlli: COPERTURA[campo].controlli.join(', ') || '(nessuno)',
    limiti: COPERTURA[campo].limiti.join('; '),
    celleControllate: COPERTURA[campo].controlli.length > 0 ? (celle.get(campo) ?? 0) : 0,
    rilievi: rilievi.get(campo) ?? 0,
  }));
}
