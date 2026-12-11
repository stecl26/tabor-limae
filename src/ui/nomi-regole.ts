// I nomi delle regole come li leggono le persone: «Spazi doppi o ai bordi» invece di «testo.spazi».
// Il codice resta nel file scaricato (e come suggerimento al passaggio del mouse): serve a chi cura lo strumento.
import { Testo, t } from '../i18n/testo';

const NOMI: Record<string, Testo> = {
  decisione: t('Scelta già presa'),
  'data.arco': t('Intervallo di anni'),
  'data.doppia': t('Data doppia'),
  'data.forma-estesa': t('Data in forma estesa'),
  'data.formato': t('Formato della data'),
  'data.fuori-intervallo': t('Data fuori intervallo'),
  'data.gg-mm-aaaa': t('Data scritta gg/mm/aaaa'),
  'data.impossibile': t('Data impossibile'),
  'data.intervallo': t('Intervallo di date'),
  'data.iso-incompleta': t('Data ISO incompleta'),
  'data.mese-minuscolo': t('Mese in minuscolo'),
  'data.mese-numerico': t('Mese in numero'),
  'data.mese-o-anno': t('Solo mese o anno'),
  'data.non-disponibile': t('Data non disponibile'),
  'data.secolo-forma': t('Forma del secolo'),
  'data.secolo-inverso': t('Secolo scritto al contrario'),
  'data.senza-anno': t('Data senza anno'),
  'luogo.estero': t('Luogo estero'),
  'luogo.estero-ambiguo': t('Luogo che può essere estero'),
  'luogo.istituzione': t('Istituzione al posto della città'),
  'luogo.lista': t('Elenco di luoghi'),
  'luogo.molti': t('Più luoghi nello stesso campo'),
  'luogo.parentesi': t('Parentesi nel luogo'),
  'luogo.santo': t('«S.» da sciogliere in «San»'),
  'luogo.sconosciuto': t('Luogo non riconosciuto'),
  'persona.forma': t('Nome senza cognome'),
  'persona.nome-luogo': t('Nome di persona con luogo'),
  'persona.parentesi': t('Parentesi nel nome'),
  'persona.particella': t('Particelle nel nome (di, de…)'),
  'persona.varianti': t('Varianti della stessa persona'),
  'persona.virgola': t('Virgola nel nome'),
  'persona.virgole': t('Virgole nel nome'),
  'testo.dimensione-cm': t('Dimensioni in cm'),
  'testo.iniziale': t('Iniziale maiuscola o minuscola'),
  'testo.numerazione': t('Numerazione'),
  'testo.numerazione-sigla': t('Sigla davanti alla numerazione'),
  'testo.numerazione-trattino': t('Trattino nella numerazione'),
  'testo.numerico': t('Valore che dovrebbe essere un numero'),
  'testo.ordine': t('Voci in ordine alfabetico'),
  'testo.punto': t('Punto finale'),
  'testo.quantita-unita': t('Unità accanto alla quantità'),
  'testo.separatore': t('Separatori tra le voci'),
  'testo.spazi': t('Spazi doppi o ai bordi'),
  'testo.titolo-vuoto': t('Titolo vuoto'),
  'testo.virgolette': t('Virgolette'),
  'testo.zero': t('Valore 0 sospetto'),
  'vocabolario.duplicato': t('Voce ripetuta'),
  'vocabolario.forma': t('Maiuscole e accenti di una voce'),
  'vocabolario.fuori-elenco': t('Voce fuori elenco'),
  'vocabolario.luogo': t('Luogo di conservazione'),
  'vocabolario.luogo-maiuscola': t('Maiuscole del luogo di conservazione'),
  'vocabolario.luogo-non-citta': t('Luogo di conservazione che non è una città'),
  'vocabolario.plurale': t('Voce al plurale'),
  'vocabolario.produttore-multiplo': t('Più produttori'),
  'vocabolario.produttore-non-inquisizione': t('Produttore che non è un’inquisizione'),
  'vocabolario.refuso': t('Refuso in una voce'),
  'vocabolario.separatore': t('Separatore tra le voci'),
  'vocabolario.sinonimo': t('Sinonimo al posto della voce'),
  'vocabolario.soggetto': t('Soggetto produttore'),
  'vocabolario.unita-forma': t('Forma dell’unità'),
};

const CATEGORIE: Record<string, Testo> = {
  data: t('Date'),
  luogo: t('Luoghi'),
  persona: t('Persone'),
  testo: t('Testo'),
  vocabolario: t('Vocabolario controllato'),
  eccezione: t('Eccezioni note'),
};

/** Il nome leggibile di una regola; se manca, la categoria seguita dal codice. */
export function nomeRegola(codice: string): Testo {
  const nome = NOMI[codice];
  if (nome) return nome;
  // il codice di un'eccezione è un identificativo interno: a chi legge basta il nome della categoria
  if (codice.startsWith('eccezione.')) return t('Eccezione nota');
  const categoria = CATEGORIE[codice.split('.')[0] ?? ''];
  return categoria ? t('{0}: {1}', categoria, codice) : new Testo(codice);
}
