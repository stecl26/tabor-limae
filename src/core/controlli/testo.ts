import type { RegolaCampo } from '../regole';
import type { Certezza, Esito, RisultatoControllo } from '../tipi';

type Passo = (v: string, r: RegolaCampo) => string;

/* ---------- utilità ---------- */

/**
 * Divide `v` sui separatori `|` e `;` che stanno fuori dalle parentesi tonde.
 * Dentro le parentesi il separatore corretto è `; `: un `|` o un `;` diventa `; `.
 * Le parentesi non chiuse non fanno fallire nulla: il resto vale come "dentro".
 */
export function dividiFuoriParentesi(v: string): string[] {
  const voci: string[] = [];
  let corrente = '';
  let profondita = 0;
  let saltaSpazi = false;
  for (const c of v) {
    if (saltaSpazi && /\s/.test(c)) continue;
    saltaSpazi = false;
    if (c === '(') profondita++;
    else if (c === ')') profondita = Math.max(0, profondita - 1);
    if (profondita === 0 && (c === '|' || c === ';')) {
      voci.push(corrente.trim());
      corrente = '';
    } else if (profondita > 0 && (c === '|' || c === ';')) {
      corrente = corrente.replace(/\s+$/, '') + '; ';
      saltaSpazi = true;
    } else {
      corrente += c;
    }
  }
  voci.push(corrente.trim());
  return voci;
}

/** Parentesi tonde bilanciate (mai una `)` senza la sua `(`, nessuna `(` rimasta aperta). */
function parentesiBilanciate(v: string): boolean {
  let p = 0;
  for (const c of v) {
    if (c === '(') p++;
    else if (c === ')' && --p < 0) return false;
  }
  return p === 0;
}

function senzaVuoteEDuplicate(voci: string[]): string[] {
  const viste = new Set<string>();
  const out: string[] = [];
  for (const v of voci) {
    if (v === '' || viste.has(v)) continue;
    viste.add(v);
    out.push(v);
  }
  return out;
}

/* ---------- passi (una funzione per regola) ---------- */

/** 1. testo.spazi */
const spazi: Passo = (v, r) => {
  if (r.intatto) return v.trim();
  return v
    .replace(/ /g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    // dopo «;» lo spazio è del separatore («a; ,b»); lo spazio prima dei puntini di omissione (« ... ») resta
    .replace(/(?<!;)[ \t]+([,;]|\.(?!\.))/g, '$1')
    .trim();
};

/** 2. testo.separatore */
const separatore: Passo = (v, r) => {
  if (r.intatto || !r.separatore) return v;
  return senzaVuoteEDuplicate(dividiFuoriParentesi(v)).join(r.separatore);
};

function applicaIniziale(s: string, quale: 'maiuscola' | 'minuscola'): string {
  if (/^(?:\w+:\/\/|www\.)/i.test(s)) return s; // un URL non si tocca
  const primo = [...s][0];
  if (primo === undefined) return s;
  const cambiato = quale === 'maiuscola' ? primo.toLocaleUpperCase('it') : primo.toLocaleLowerCase('it');
  return [...cambiato].length === 1 ? cambiato + s.slice(primo.length) : s;
}

/** 3. testo.iniziale: su ogni voce se il campo ha un separatore. */
const iniziale: Passo = (v, r) => {
  if (r.intatto || !r.iniziale) return v;
  const quale = r.iniziale;
  if (!r.separatore) return applicaIniziale(v, quale);
  // l'iniziale può rendere uguali due voci prima diverse ("magia", "Magia"): si tolgono anche qui
  return senzaVuoteEDuplicate(dividiFuoriParentesi(v).map((voce) => applicaIniziale(voce, quale))).join(r.separatore);
};

/** 4. testo.punto */
const punto: Passo = (v, r) => {
  if (r.intatto || !r.puntoFinale || v === '') return v;
  if (/[.?!…",;:)\]»”’]$/.test(v)) return v;
  const ultimoToken = v.split(/\s/).pop() ?? '';
  if (/^(?:\w+:\/\/|www\.)\S+$/i.test(ultimoToken) || /^\S+@\S+\.\S+$/.test(ultimoToken)) return v;
  return v + '.';
};

/** 5. testo.numerico (parte sicura: toglie `mm` e spazi). */
const NUMERO = /^\d+(?:[.,]\d+)?$/;
const numerico: Passo = (v, r) => {
  if (!r.soloNumeri || v === '') return v;
  const m = /^(\d+(?:[.,]\d+)?)\s*mm$/i.exec(v);
  return m ? (m[1] as string) : v;
};

/* ---------- numerazione ---------- */

const CARTA = String.raw`(?:\[\d+(?:rv|r|v)?\]|\d+(?:rv|r|v)?)`;
const ELEMENTO = `${CARTA}(?:-${CARTA})?`;
const NUMERAZIONE_VALIDA = new RegExp(`^${ELEMENTO}(?:; ${ELEMENTO})*$`);
const DATA_EXCEL = /^(\d{4})-(\d{2})-(\d{2})(?:[ T]00:00:00(?:\.0+)?)?$/;

type EsitoNumerazione =
  | { tipo: 'valida' }
  | { tipo: 'riscritta'; valore: string }
  | { tipo: 'data'; proposta: string }
  | { tipo: 'dubbia' };

function esaminaNumerazione(v: string): EsitoNumerazione {
  if (NUMERAZIONE_VALIDA.test(v)) return { tipo: 'valida' };
  const data = DATA_EXCEL.exec(v);
  if (data) return { tipo: 'data', proposta: `${Number(data[3])}-${Number(data[2])}` };
  if (/[|,;]/.test(v)) {
    const pezzi = v.split(/\s*[|,;]\s*/).map((p) => p.trim()).filter((p) => p !== '');
    if (pezzi.length > 0 && pezzi.every((p) => new RegExp(`^${ELEMENTO}$`).test(p))) {
      return { tipo: 'riscritta', valore: pezzi.join('; ') };
    }
  }
  return { tipo: 'dubbia' };
}

/* ---------- motore ---------- */

const ZERO = /^0(?:\.0)?$/;

export function controllaTesto(valore: string, regola: RegolaCampo): RisultatoControllo {
  const esiti: Esito[] = [];
  const segnala = (id: string, prima: string, dopo: string | null, certezza: Certezza, messaggio: string) =>
    esiti.push({ campo: regola.campo, prima, dopo, regola: id, certezza, messaggio });

  let v = valore;
  const passo = (id: string, f: Passo, messaggio: string) => {
    if (v === '') return;
    const nuovo = f(v, regola);
    if (nuovo !== v) {
      segnala(id, v, nuovo, 'sicura', messaggio);
      v = nuovo;
    }
  };

  passo('testo.spazi', spazi, 'Spazi corretti.');
  if (v === '' || regola.intatto) return { valore: v, esiti };

  if (regola.separatore && !parentesiBilanciate(v)) {
    // input incerto: nessuna riscrittura strutturale, solo la prima lettera del valore
    segnala('testo.separatore', v, null, 'dubbia', 'Parentesi non bilanciate: separatori non toccati.');
    if (regola.iniziale) {
      const nuovo = applicaIniziale(v, regola.iniziale);
      if (nuovo !== v) {
        segnala('testo.iniziale', v, nuovo, 'sicura', `Iniziale ${regola.iniziale} applicata.`);
        v = nuovo;
      }
    }
  } else {
    // spazi e separatori si influenzano ("; ," → ";,"): si ripetono fino a stabilità
    for (let giro = 0; giro < 6; giro++) {
      const prima = v;
      passo('testo.separatore', separatore, 'Separatori, voci vuote o duplicate corretti.');
      passo('testo.spazi', spazi, 'Spazi corretti.');
      if (v === prima) break;
    }
    passo('testo.iniziale', iniziale, `Iniziale ${regola.iniziale ?? ''} applicata.`);
  }

  if ((regola.campo === 'noteLibere' || regola.campo === 'regesto') && ZERO.test(v)) {
    segnala('testo.zero', v, null, 'dubbia', 'Valore 0 probabilmente spurio.');
    return { valore: v, esiti };
  }

  passo('testo.punto', punto, 'Aggiunto il punto finale.');

  // virgolette dritte → apicali (la Guida le prescrive per titoli e citazioni): proposta, applicata solo in «Correggi».
  // Dopo il punto finale, così la proposta lo conserva. Si propone solo se tutte le virgolette sono dritte, a coppie e
  // senza apostrofi accanto: negli altri casi (dispari, miste con «“”», accanto a un apostrofo) si segnala senza proposta.
  if (regola.campo === 'regesto' && v.includes('"')) {
    const n = (v.match(/"/g) ?? []).length;
    if (n % 2 === 1) {
      segnala('testo.virgolette', v, null, 'dubbia', 'Virgolette dritte in numero dispari: nessuna proposta.');
    } else if (/[“”«»]|['’]"|"['’]/.test(v)) {
      segnala('testo.virgolette', v, null, 'dubbia', 'Virgolette dritte mescolate ad altre forme o accanto a un apostrofo: nessuna proposta.');
    } else {
      let aperta = false;
      const dopo = v.replace(/"/g, () => ((aperta = !aperta) ? '“' : '”'));
      segnala('testo.virgolette', v, dopo, 'probabile', 'Virgolette dritte: la Guida vuole quelle apicali «“…”».');
    }
    return { valore: v, esiti };
  }

  if (regola.campo === 'numerazione') {
    // «1 - 141», «1–141» → «1-141»: il trattino della Guida è quello semplice, senza spazi
    const senzaSpazi = v.replace(/\s*[–—-]\s*/g, '-');
    if (senzaSpazi !== v && NUMERAZIONE_VALIDA.test(senzaSpazi)) {
      segnala('testo.numerazione-trattino', v, senzaSpazi, 'sicura', 'Trattino semplice senza spazi negli intervalli.');
      v = senzaSpazi;
    }
    // «cc. 1-141», «pp. 3-9»: la sigla non fa parte della numerazione (si propone, non si applica da sola)
    const sigla = /^(?:cc?|pp?)\.?\s*(.+)$/i.exec(v);
    if (sigla && NUMERAZIONE_VALIDA.test((sigla[1] as string).replace(/\s*[–—-]\s*/g, '-'))) {
      const dopo = (sigla[1] as string).replace(/\s*[–—-]\s*/g, '-');
      segnala('testo.numerazione-sigla', v, dopo, 'probabile', 'Sigla («cc.», «pp.») davanti alla numerazione: la Guida vuole solo i numeri.');
      return { valore: v, esiti };
    }
    const e = esaminaNumerazione(v);
    if (e.tipo === 'riscritta') {
      segnala('testo.numerazione', v, e.valore, 'sicura', 'Più intervalli separati con «; ».');
      v = e.valore;
    } else if (e.tipo === 'data') {
      segnala('testo.numerazione', v, e.proposta, 'probabile', `Excel ha convertito in data: forse era «${e.proposta}».`);
    } else if (e.tipo === 'dubbia') {
      segnala('testo.numerazione', v, null, 'dubbia', 'Numerazione in forma non riconosciuta.');
    }
  }

  // «128 cc.» nella quantità: il numero è la quantità, l'unità va nella colonna accanto (proposta, non applicata da sola)
  if (regola.campo === 'consistenzaQuantita') {
    const q = /^(\d+)\s*(?:cc?\.?|carte|pp?\.?|pagine)$/i.exec(v);
    if (q) {
      segnala('testo.quantita-unita', v, q[1] as string, 'probabile', 'Nella quantità va solo il numero: l’unità («per carte», «per pagine») sta nella colonna accanto.');
      return { valore: v, esiti };
    }
  }

  // dimensioni in millimetri: «30 cm» o «30,5» (probabilmente centimetri) → proposta ×10, mai applicata da sola
  if ((regola.campo === 'altezza' || regola.campo === 'larghezza') && v !== '') {
    const cm = /^(\d+(?:[.,]\d+)?)\s*cm$/i.exec(v);
    // «1.200»: il punto è il separatore delle migliaia, non un decimale
    const migliaia = /^\d{1,3}(?:\.\d{3})+$/.test(v);
    if (migliaia) {
      segnala('testo.dimensione-cm', v, v.replace(/\./g, ''), 'dubbia', `La Guida vuole un numero senza separatori: forse «${v.replace(/\./g, '')}».`);
      return { valore: v, esiti };
    }
    const intero = /^\d+$/.test(v);
    const decimale = /^(\d+)[.,](\d+)$/.exec(v);
    const cifre = cm ? Number((cm[1] as string).replace(',', '.')) : decimale || intero ? Number(v.replace(',', '.')) : NaN;
    if (!Number.isNaN(cifre) && cifre > 0 && (cm !== null || cifre < 100)) {
      const dopo = String(Math.round(cifre * 10));
      segnala('testo.dimensione-cm', v, dopo, 'dubbia', `La Guida vuole i millimetri: forse «${dopo}».`);
      return { valore: v, esiti };
    }
  }

  passo('testo.numerico', numerico, 'Tolta l’unità di misura.');
  if (regola.soloNumeri && v !== '' && !NUMERO.test(v)) {
    segnala('testo.numerico', v, null, 'dubbia', 'Il valore dovrebbe essere solo un numero.');
  }

  return { valore: v, esiti };
}

/* ---------- ordinamento (chiamato dal motore come ultimo passo) ---------- */

const collatore = new Intl.Collator('it', { sensitivity: 'base', ignorePunctuation: false });

function confronta(a: string, b: string): number {
  const c = collatore.compare(a, b);
  if (c !== 0) return c;
  return a < b ? -1 : a > b ? 1 : 0; // spareggio deterministico (maiuscole/accenti)
}

/**
 * Presuppone voci già ripulite da `controllaTesto` (le voci vuote non vengono scartate).
 * Collator italiano, sensibilità base, punteggiatura NON ignorata: gli apostrofi contano nel confronto.
 * Con parentesi sbilanciate non fa nulla.
 */
export function ordinaVoci(valore: string, regola: RegolaCampo): RisultatoControllo {
  if (regola.ordine !== 'alfabetico' || !regola.separatore || valore === '' || !parentesiBilanciate(valore)) {
    return { valore, esiti: [] };
  }
  const voci = dividiFuoriParentesi(valore);
  const ordinato = [...voci].sort(confronta).join(regola.separatore);
  if (ordinato === valore) return { valore, esiti: [] };
  return {
    valore: ordinato,
    esiti: [
      {
        campo: regola.campo,
        prima: valore,
        dopo: ordinato,
        regola: 'testo.ordine',
        certezza: 'sicura',
        messaggio: 'Voci in ordine alfabetico.',
      },
    ],
  };
}
