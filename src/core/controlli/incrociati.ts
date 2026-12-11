// Controlli tra campi della stessa riga (Guida: remoto presente, numerazione e tipo insieme, consistenza, dimensioni).
import type { Campo, Esito, Riga } from '../tipi';
import { controllaConcordanza } from './concordanza';
import { periodoData } from './data';

const pieno = (v: string): boolean => v.trim() !== '';

function dubbia(campo: Campo, regola: string, messaggio: string): Esito {
  return { campo, prima: '', dopo: null, regola, certezza: 'dubbia', messaggio };
}

/** L'unità indicata in coda a una quantità («128 cc.» → «per carte»), se c'è. */
function unitaInQuantita(quantita: string): string | null {
  const m = /^\d+\s*(cc?\.?|carte|pp?\.?|pagine)$/i.exec(quantita.trim());
  if (!m) return null;
  return /^c/i.test(m[1] as string) ? 'per carte' : 'per pagine';
}

/**
 * Controlla una riga già elaborata campo per campo. `valori` contiene solo i campi riscritti da proposte
 * probabili (concordanza del supporto, unità ricavata dalla quantità); gli altri esiti sono dubbi, senza proposta.
 */
export function controllaIncrociati(
  elaborata: Riga,
  originale: Riga,
  /** Decisioni del curatore (per foglio e per fascicolo), per campo: una cella già decisa non viene riscritta da qui. */
  decisioni: Partial<Record<Campo, Record<string, string>>> = {},
): { valori: Partial<Riga>; esiti: Esito[] } {
  const decisa = (campo: Campo, valore: string, voci = false) => {
    const d = decisioni[campo];
    if (!d) return false;
    const chiavi = voci ? [valore, ...valore.split(';')] : [valore];
    return chiavi.some((k) => Object.hasOwn(d, k) || Object.hasOwn(d, k.trim()));
  };
  const esiti: Esito[] = [];
  const valori: Partial<Riga> = {};
  const r = elaborata;

  // il remoto deve essere presente; remoto posteriore alla fine del recente = inversione chiara
  if (pieno(r.segnatura) && !pieno(r.estremoRemoto)) {
    esiti.push(dubbia('estremoRemoto', 'incrocio.remoto-assente', pieno(r.estremoRecente)
      ? 'Estremo recente senza estremo remoto: il remoto deve essere presente.'
      : 'Estremo remoto assente: la Guida lo vuole sempre compilato.'));
  }
  const da = periodoData(r.estremoRemoto);
  const a = periodoData(r.estremoRecente);
  if (da && a && da.da > a.a) {
    esiti.push(dubbia('estremoRecente', 'incrocio.date-invertite', 'L’estremo remoto è posteriore all’estremo recente: forse sono invertiti.'));
  }

  // numerazione e suo tipo
  if (pieno(r.numerazione) && !pieno(r.tipoNumerazione)) {
    esiti.push(dubbia('tipoNumerazione', 'incrocio.numerazione-senza-tipo', 'Numerazione presente senza tipo di numerazione («per carte» o «per pagine»).'));
  }
  if (!pieno(r.numerazione) && (pieno(r.tipoNumerazione) || pieno(r.epocaNumerazione))) {
    esiti.push(dubbia('numerazione', 'incrocio.numerazione-assente', 'Tipo o epoca di numerazione senza la numerazione.'));
  }

  // consistenza: quantità e unità vanno insieme, e non insieme alla numerazione
  const quantita = pieno(r.consistenzaQuantita);
  const unita = pieno(r.consistenzaUnita);
  if (quantita !== unita) {
    const trovata = !unita && !decisa('consistenzaQuantita', originale.consistenzaQuantita) ? unitaInQuantita(originale.consistenzaQuantita) : null;
    if (trovata !== null) {
      valori.consistenzaUnita = trovata;
      esiti.push({ campo: 'consistenzaUnita', prima: '', dopo: trovata, regola: 'incrocio.consistenza-incompleta', certezza: 'probabile',
        messaggio: `L’unità era scritta nella quantità: forse «${trovata}».` });
    } else {
      esiti.push(dubbia(quantita ? 'consistenzaUnita' : 'consistenzaQuantita', 'incrocio.consistenza-incompleta',
        quantita ? 'Quantità senza unità di misura della consistenza.' : 'Unità della consistenza senza quantità.'));
    }
  }
  if ((quantita || unita) && pieno(r.numerazione)) {
    esiti.push(dubbia('consistenzaQuantita', 'incrocio.consistenza-con-numerazione', 'Consistenza e numerazione insieme: di norma la consistenza si indica quando manca la numerazione.'));
  }

  // dimensioni
  if (pieno(r.altezza) !== pieno(r.larghezza)) {
    esiti.push(dubbia(pieno(r.altezza) ? 'larghezza' : 'altezza', 'incrocio.dimensioni-incomplete', 'Altezza e larghezza vanno indicate insieme: ne manca una.'));
  }

  // titolo
  if (pieno(r.segnatura) && !pieno(r.titolo)) {
    esiti.push(dubbia('titolo', 'testo.titolo-vuoto', 'Titolo vuoto: la Guida dice che va sempre compilato.'));
  }

  // supporto concordato con la tipologia
  const c = decisa('supportoMateriale', originale.supportoMateriale, true) ? { valore: r.supportoMateriale, esiti: [] } : controllaConcordanza(r.tipologiaSupporto, r.supportoMateriale);
  if (c.esiti.length > 0) {
    valori.supportoMateriale = c.valore;
    esiti.push(...c.esiti);
  }
  return { valori, esiti };
}
