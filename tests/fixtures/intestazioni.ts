// Intestazioni copiate (solo la prima riga) dai file reali; nessun dato.
import type { Campo } from '../../src/core/tipi';

export const INTESTAZIONI_NUOVO: string[] = [
  'Segnatura', 'Altra segnatura', 'Titolo', 'Estremo remoto', 'Estremo recente',
  'definizione.tipologia', 'Supporto (materiale)', 'dimensioni/altezza', 'dimensioni/larghezza',
  'tipo di numerazione', 'Numerazione', 'epoca numerazione', 'consistenza.quantità',
  'consistenza.unitàMisura', 'Tipologia documentaria', 'Regesto o descrizione sintetica ',
  'Persone citate o indicizzate', 'Luogo di conservazione', 'Luogo di produzione (data topica)',
  'Luoghi citati o indicizzati', 'Soggetto produttore', 'Soggetti citati o indicizzati',
  'Soggettario', 'Eventi', 'Note libere', 'Lingua', 'Manifest IIIF',
  'Identificativo immagine o cartella',
];

/** Come nei file recenti: 28 colonne + 4 senza nome. */
export const INTESTAZIONI_NUOVO_32: (string | null)[] = [...INTESTAZIONI_NUOVO, null, null, null, null];

/** Campo atteso per ciascuna delle 28 intestazioni sopra, nello stesso ordine. */
export const CAMPI_NUOVO: Campo[] = [
  'segnatura', 'altraSegnatura', 'titolo', 'estremoRemoto', 'estremoRecente',
  'tipologiaSupporto', 'supportoMateriale', 'altezza', 'larghezza',
  'tipoNumerazione', 'numerazione', 'epocaNumerazione', 'consistenzaQuantita',
  'consistenzaUnita', 'tipologiaDocumentaria', 'regesto',
  'persone', 'luogoConservazione', 'luogoProduzione',
  'luoghiCitati', 'soggettoProduttore', 'soggettiCitati',
  'soggettario', 'eventi', 'noteLibere', 'lingua', 'manifestIIIF', 'idImmagine',
];

export const INTESTAZIONI_TORINO: (string | null)[] = [
  'Segnatura', 'Altra segnatura', 'Titolo', 'Estremo remoto', 'Estremo recente',
  'definizione.tipologia', 'Supporto (materiale)', 'dimensioni/altezza', 'dimensioni/larghezza',
  'tipo di numerazione', 'Numerazione', 'epoca numerazione', 'Tipologia documentaria',
  'Regesto o descrizione sintetica ', 'Persone citate', 'Personaggi indicizzati',
  'Luogo di conservazione', 'Luogo di produzione (data topica ove presente)', 'Luoghi citati',
  'Soggetto produttore', 'Soggetto conservatore', 'Altro soggetto (citato o indicizzato)',
  'Soggettario', 'Eventi', 'Note libere', 'Lingua', null, null, null, null, null, null,
];

export const INTESTAZIONI_VECCHIO_MODENA: (string | null)[] = [
  "Archivio di Stato di Modena, Tribunale dell'Inquisizione di Modena, Processi, b. 226, fasc. 16-bis ",
  'Segnatura', 'Vecchia segnatura', 'Titolo', 'Titolo originale', 'Estremo remoto', 'Estremo recente',
  'Supporto (tipologia)', 'Supporto (materiale)', 'Altezza', 'Larghezza', 'Profondità',
  'Consistenza (quantità)', 'Consistenza (unità di misura)', 'Legatura (tipologia)',
  'Legatura (epoca)', 'Tipologia documentaria', 'Trascrizione', 'Autore (persona)',
  'Autore (organizzazione)', 'Destinatario (persona)', 'Regesto o descrizione sintetica del documento',
  'Destinatario (organizzazione)', 'Persone citate', 'Organizzazioni citate', 'Data topica',
  'Luoghi citati', 'Possessore (persona)', 'Donatore (persona)', 'Soggetto conservatore (ente)',
  'Soggetto conservatore precedente (ente)', 'Soggettario', 'Note libere', 'Lingua',
  null, null, null, null, null, null, null,
];
