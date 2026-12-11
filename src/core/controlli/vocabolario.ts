import { èFormaDelSupporto } from './concordanza';
import type { Regole, RegolaCampo } from '../regole';
import type { Certezza, Esito, RisultatoControllo } from '../tipi';
import { dividiFuoriParentesi } from './testo';

/* ---------- confronto ---------- */

/** Chiave di confronto: senza maiuscole, accenti, spazi doppi e segni finali (`*`, `!`). */
function chiave(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\s*!]+$/, '');
}

/** Distanza di Levenshtein. */
function distanza(a: string, b: string): number {
  const A = [...a];
  const B = [...b];
  let prec = Array.from({ length: B.length + 1 }, (_, j) => j);
  for (let i = 1; i <= A.length; i++) {
    const corr = [i];
    for (let j = 1; j <= B.length; j++) {
      corr[j] = Math.min(
        (prec[j] as number) + 1,
        (corr[j - 1] as number) + 1,
        (prec[j - 1] as number) + (A[i - 1] === B[j - 1] ? 0 : 1),
      );
    }
    prec = corr;
  }
  return prec[B.length] as number;
}

/**
 * Distanza massima ammessa per una parola lunga `n`: al più 2 e al più il 15% della lunghezza.
 * Le parole brevi (fino a 6 lettere: Islam, Clero, Magia, Eresia…) non ammettono nessuna distanza,
 * così `Ebrei` non diventa `Eresia`.
 */
function soglia(n: number): number {
  return Math.min(2, Math.floor(0.15 * n));
}

type Confronto =
  | { tipo: 'esatta' }
  | { tipo: 'forma'; termine: string }
  | { tipo: 'vicina'; termine: string }
  | { tipo: 'ambigua' }
  | { tipo: 'nessuna' };

function confronta(voce: string, termini: readonly string[]): Confronto {
  if (termini.includes(voce)) return { tipo: 'esatta' };
  const k = chiave(voce);
  const stessa = termini.find((t) => chiave(t) === k);
  if (stessa !== undefined) return { tipo: 'forma', termine: stessa };
  const vicini = termini.filter((t) => {
    const kt = chiave(t);
    return distanza(k, kt) <= soglia(Math.max([...k].length, [...kt].length));
  });
  if (vicini.length === 1) return { tipo: 'vicina', termine: vicini[0] as string };
  return vicini.length > 1 ? { tipo: 'ambigua' } : { tipo: 'nessuna' };
}

/* ---------- motore per voci ---------- */

interface Contesto {
  regola: RegolaCampo;
  regole: Regole;
  archivio: string;
}

interface EsitoVoce {
  voce: string;
  esiti: Esito[];
}

type PerVoce = (voce: string, tutte: string[]) => EsitoVoce;

function crea(campo: RegolaCampo['campo'], regola: string, prima: string, dopo: string | null, certezza: Certezza, messaggio: string): Esito {
  return { campo, prima, dopo, regola, certezza, messaggio };
}

/**
 * Applica `perVoce` a ogni voce (divisione attenta alle parentesi), riunisce con `sep`.
 * Con `sep === null` il valore è una sola voce.
 */
function perOgniVoce(valore: string, campo: RegolaCampo['campo'], sep: string | null, perVoce: PerVoce): RisultatoControllo {
  const v = valore.trim();
  if (v === '') return { valore, esiti: [] };
  const voci = sep === null ? [v] : dividiFuoriParentesi(v).filter((x) => x !== '');
  const esiti: Esito[] = [];
  const grezza = sep === null ? v : voci.join(sep);
  if (sep !== null && grezza !== v) {
    esiti.push(crea(campo, 'vocabolario.separatore', v, grezza, 'sicura', 'Separatori e spazi tra le voci corretti.'));
  }
  const nuove: string[] = [];
  for (const voce of voci) {
    const r = perVoce(voce, voci);
    esiti.push(...r.esiti);
    if (!nuove.includes(r.voce)) nuove.push(r.voce);
    else esiti.push(crea(campo, 'vocabolario.duplicato', r.voce, null, 'sicura', 'Voce ripetuta tolta.'));
  }
  const finale = sep === null ? (nuove[0] as string) : nuove.join(sep);
  return { valore: finale, esiti };
}

interface Profilo {
  termini: readonly string[];
  fuoriElenco: string;
  /** Singolare → plurale proposto (chiavi minuscole). */
  plurali?: Record<string, string>;
  /** Sinonimo (chiave piegata) → termine dell'elenco. */
  sinonimi?: Record<string, string>;
}

function voceDaElenco(campo: RegolaCampo['campo'], p: Profilo, sep: string | null): PerVoce {
  return (voce) => {
    const c = confronta(voce, p.termini);
    switch (c.tipo) {
      case 'esatta':
        return { voce, esiti: [] };
      case 'forma':
        return {
          voce: c.termine,
          esiti: [crea(campo, 'vocabolario.forma', voce, c.termine, 'sicura', 'Maiuscole, accenti, spazi o segni finali corretti.')],
        };
      default: {
        // un separatore sbagliato (`Giurisdizione!Eresia`) tra voci altrimenti valide
        if (sep !== null && /!./.test(voce)) {
          const parti = voce.split('!').map((x) => x.trim());
          const risolte = parti.map((x) => {
            const r = confronta(x, p.termini);
            return r.tipo === 'esatta' ? x : r.tipo === 'forma' ? r.termine : null;
          });
          if (parti.length > 1 && risolte.every((x) => x !== null)) {
            const dopo = risolte.join(sep);
            return { voce, esiti: [crea(campo, 'vocabolario.separatore', voce, dopo, 'probabile', `«!» al posto del separatore: forse «${dopo}».`)] };
          }
        }
        const k = chiave(voce);
        const plurale = p.plurali !== undefined && Object.hasOwn(p.plurali, k) ? p.plurali[k] : undefined;
        if (plurale !== undefined && p.termini.includes(plurale)) {
          return { voce, esiti: [crea(campo, 'vocabolario.plurale', voce, plurale, 'probabile', `Forse «${plurale}» (plurale).`)] };
        }
        const sinonimo = p.sinonimi !== undefined && Object.hasOwn(p.sinonimi, k) ? p.sinonimi[k] : undefined;
        if (sinonimo !== undefined && p.termini.includes(sinonimo)) {
          return { voce, esiti: [crea(campo, 'vocabolario.sinonimo', voce, sinonimo, 'probabile', `Nel soggettario la Guida usa «${sinonimo}».`)] };
        }
        if (c.tipo === 'vicina') {
          return { voce, esiti: [crea(campo, 'vocabolario.refuso', voce, c.termine, 'probabile', `Forse un refuso per «${c.termine}».`)] };
        }
        const msg = c.tipo === 'ambigua' ? `${p.fuoriElenco} (vicina a più voci dell’elenco: nessuna proposta).` : p.fuoriElenco;
        return { voce, esiti: [crea(campo, 'vocabolario.fuori-elenco', voce, null, 'dubbia', msg)] };
      }
    }
  };
}

/* ---------- vocabolari propri dei campi ---------- */

const FUORI_STRETTO = 'Voce fuori elenco.';
const FUORI_LARGO = 'Voce non in elenco: ammessa con avviso.';
const FUORI_COLONNA = 'Valore fuori elenco: sembra un valore finito nella colonna sbagliata.';
const UNITA = ['per carte', 'per pagine'] as const;
const EPOCA = ['originale', 'moderna'] as const;
const PLURALI_TIPOLOGIE: Record<string, string> = { atto: 'Atti', lettera: 'Lettere' };

/** `epocaNumerazione`: «originale», «moderna», anche «originale per 1-103». */
function voceEpoca(campo: RegolaCampo['campo']): PerVoce {
  return (voce) => {
    const m = /^(.*?)(?:\s+per\s+(.*))?$/s.exec(voce) as RegExpExecArray;
    const testa = (m[1] ?? '').trim();
    const coda = m[2];
    const ricomponi = (t: string) => (coda === undefined ? t : `${t} per ${coda}`);
    const codaValida = coda === undefined || /^[\d[\]rvRV,\- ]+$/.test(coda);
    const c = confronta(testa, EPOCA);
    if (codaValida && c.tipo === 'esatta') return { voce, esiti: [] };
    if (codaValida && c.tipo === 'forma') {
      const dopo = ricomponi(c.termine);
      return { voce: dopo, esiti: [crea(campo, 'vocabolario.forma', voce, dopo, 'sicura', 'Maiuscole o spazi corretti.')] };
    }
    if (codaValida && c.tipo === 'vicina') {
      const dopo = ricomponi(c.termine);
      return { voce, esiti: [crea(campo, 'vocabolario.refuso', voce, dopo, 'probabile', `Forse un refuso per «${dopo}».`)] };
    }
    const lungo = voce.length > 40 || voce.split(/\s+/).length > 6;
    const msg = lungo
      ? 'Testo libero in un campo a elenco chiuso: spostare in Note libere.'
      : 'Valore fuori elenco (ammessi: originale, moderna, anche con «per» e un intervallo).';
    return { voce, esiti: [crea(campo, 'vocabolario.fuori-elenco', voce, null, 'dubbia', msg)] };
  };
}

const PLURALI_SUPPORTO: Record<string, string> = {
  volumi: 'volume',
  fascicoli: 'fascicolo',
  buste: 'busta',
  registri: 'registro',
  filze: 'filza',
  cartelle: 'cartella',
  faldoni: 'faldone',
  quaderni: 'quaderno',
};
/** Termini già frequenti nel corpus (Modena, Torino, Bologna, Mantova): servono solo a riconoscere i refusi. */
const TERMINI_SUPPORTO = ['fascicolo', 'volume', 'registro', 'cartella', 'faldone', 'sciolte', 'quaderno', 'filza', 'busta', 'carte', 'rotolo'];

function voceSupporto(campo: RegolaCampo['campo']): PerVoce {
  return (voce) => {
    const esiti: Esito[] = [];
    let v = voce;
    const ritocca = (nuovo: string, msg: string) => {
      if (nuovo !== v) {
        esiti.push(crea(campo, 'vocabolario.forma', v, nuovo, 'sicura', msg));
        v = nuovo;
      }
    };
    // la voce arriva già rifilata: qui cambia qualcosa solo se c'è un punto finale (e gli spazi prima del punto)
    ritocca(v.replace(/(?<!\.)\.$/, '').replace(/\s+$/, ''), 'Tolto il punto finale.');
    const [primo] = [...v];
    if (primo !== undefined) ritocca(primo.toLocaleLowerCase('it') + v.slice(primo.length), 'Iniziale minuscola.');
    const parole = v.split(/\s+/);
    const sing = parole.map((w) => (Object.hasOwn(PLURALI_SUPPORTO, w) ? (PLURALI_SUPPORTO[w] as string) : w));
    if (sing.some((w, i) => w !== parole[i])) {
      const dopo = sing.join(' ');
      esiti.push(crea(campo, 'vocabolario.plurale', v, dopo, 'probabile', `Forse «${dopo}» (singolare).`));
      return { voce: v, esiti };
    }
    const corr = parole.map((w) => {
      if (!/^\p{L}+$/u.test(w) || TERMINI_SUPPORTO.includes(w)) return w;
      const vicini = TERMINI_SUPPORTO.filter((t) => distanza(w, t) <= soglia(Math.max(w.length, t.length)));
      return vicini.length === 1 ? (vicini[0] as string) : w;
    });
    if (corr.some((w, i) => w !== parole[i])) {
      const dopo = corr.join(' ');
      esiti.push(crea(campo, 'vocabolario.refuso', v, dopo, 'probabile', `Forse un refuso per «${dopo}».`));
    }
    return { voce: v, esiti };
  };
}

/** Più soggetti produttori nella stessa cella: si segnala sulla prima voce. */
export const produttoreMultiplo = (voce: string) => crea('soggettoProduttore', 'vocabolario.produttore-multiplo', voce, null, 'dubbia', 'Più soggetti produttori: di norma ce n’è uno solo.');

function voceSoggetto(campo: RegolaCampo['campo'], prefissi: readonly string[]): PerVoce {
  const uffizio = (s: string) => s.replace(/[’‘]/g, "'").toLowerCase() === "sant'uffizio";
  return (voce, tutte) => {
    if (uffizio(voce)) {
      const altra = tutte.find((x) => /^inquisizione di /i.test(x) && chiave(x) !== 'inquisizione di roma');
      // nel soggetto produttore «Più produttori» segnala già la cella: il «Sant'Uffizio» scritto dal tool per «Inquisizione di Roma» non va segnalato una seconda volta
      if (altra !== undefined && campo !== 'soggettoProduttore') {
        return { voce, esiti: [crea(campo, 'vocabolario.soggetto', voce, null, 'dubbia', 'Sant’Uffizio vale solo per Roma.')] };
      }
      return { voce, esiti: [] };
    }
    // Per Roma la Guida prescrive «Sant'Uffizio», non «Inquisizione di Roma» (nel soggetto produttore).
    if (campo === 'soggettoProduttore' && chiave(voce) === 'inquisizione di roma') {
      return { voce, esiti: [crea(campo, 'vocabolario.soggetto', voce, "Sant'Uffizio", 'probabile', 'Per Roma la Guida prescrive «Sant’Uffizio», non «Inquisizione di Roma».')] };
    }
    // il produttore è l'Inquisizione (o il Sant'Uffizio): una diocesi lì è quasi sempre una sede da spostare tra i citati
    if (campo === 'soggettoProduttore' && prefissi.some((p) => !/^inquisizione di$/i.test(p) && voce.toLowerCase().startsWith(`${p.toLowerCase()} `) && voce.length > p.length + 1)) {
      return { voce, esiti: [crea(campo, 'vocabolario.produttore-non-inquisizione', voce, null, 'dubbia', 'Il produttore è l’Inquisizione o il Sant’Uffizio: la sede inquisitoriale va tra i soggetti citati.')] };
    }
    for (const p of prefissi) {
      if (voce.startsWith(`${p} `) && voce.length > p.length + 1) return { voce, esiti: [] };
    }
    for (const p of prefissi) {
      if (voce.toLowerCase().startsWith(`${p.toLowerCase()} `) && voce.length > p.length + 1) {
        const dopo = p + voce.slice(p.length);
        return { voce: dopo, esiti: [crea(campo, 'vocabolario.forma', voce, dopo, 'sicura', 'Maiuscole del prefisso corrette.')] };
      }
    }
    const curia = /^curia (arcivescovile )?di\s+(.+)$/i.exec(voce);
    if (curia) {
      const luogo = curia[2] as string;
      // la Curia romana non è la diocesi di Roma: nessuna proposta
      if (chiave(luogo) === 'roma') {
        return { voce, esiti: [crea(campo, 'vocabolario.soggetto', voce, null, 'dubbia', 'La Curia di Roma non è la Diocesi di Roma: nessuna proposta.')] };
      }
      const dopo = curia[1] ? `Arcidiocesi di ${luogo}` : `Diocesi di ${luogo}`;
      if (prefissi.includes(dopo.slice(0, dopo.indexOf(' di ') + 3))) {
        return { voce, esiti: [crea(campo, 'vocabolario.soggetto', voce, dopo, 'probabile', `Forse «${dopo}».`)] };
      }
    }
    return {
      voce,
      esiti: [crea(campo, 'vocabolario.soggetto', voce, null, 'dubbia', `Non comincia con un prefisso ammesso (${prefissi.join(', ')}).`)],
    };
  };
}

/** Prefissi istituzionali noti: si propone solo il resto (mai un taglio sull'ultimo « di »). */
const PREFISSI_ISTITUTO = [
  'Archivio di Stato di',
  'Archivio Storico Diocesano di',
  'Archivio Storico Comunale di',
  'Archivio Storico di',
  'Archivio Arcivescovile di',
  'Archivio Vescovile di',
  'Archivio Diocesano di',
  'Archivio Capitolare di',
  'Archivio Comunale di',
  'Biblioteca Comunale di',
  'Biblioteca Civica di',
  'Biblioteca Statale di',
  'Biblioteca Universitaria di',
  'Biblioteca Diocesana di',
  'Biblioteca Arcivescovile di',
].sort((a, b) => b.length - a.length);

function luogoConservazione(valore: string, ctx: Contesto): RisultatoControllo {
  const v = valore.trim();
  const eccezione = ctx.regole.eccezioni.some(
    (e) => e.campo === 'luogoConservazione' && e.valore === v && (e.archivio === undefined || ctx.archivio.includes(e.archivio)),
  );
  if (eccezione) return { valore, esiti: [] };
  const campo = ctx.regola.campo;
  // solo il nome della città: niente virgole né sigle di fondi/archivi dopo («Roma, ACDF»)
  if (v.includes(',')) {
    return { valore, esiti: [crea(campo, 'vocabolario.luogo-non-citta', v, null, 'dubbia', 'Il luogo di conservazione è solo la città: niente sigle o qualificazioni dopo il nome.')] };
  }
  const maiuscola = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  const istituto = /^(archivio|biblioteca)\b.* di (.+)$/i.test(v);
  if (/^\p{Ll}/u.test(v) && !istituto) {
    const dopo = maiuscola(v);
    return { valore, esiti: [crea(campo, 'vocabolario.luogo-maiuscola', v, dopo, 'probabile', `Il nome della città va con l'iniziale maiuscola: «${dopo}».`)] };
  }
  if (!istituto) return { valore, esiti: [] };
  // il prefisso si riconosce senza badare alle maiuscole («archivio di stato di modena»); la città riparte con l'iniziale maiuscola
  const prefisso = PREFISSI_ISTITUTO.find((p) => v.toLowerCase().startsWith(`${p.toLowerCase()} `) && v.length > p.length + 1);
  if (prefisso === undefined) {
    return {
      valore,
      esiti: [crea(campo, 'vocabolario.luogo', v, null, 'dubbia', 'Sembra un istituto con la città: prefisso non riconosciuto, nessuna proposta.')],
    };
  }
  const citta = maiuscola(v.slice(prefisso.length + 1).trim());
  return {
    valore,
    esiti: [crea(campo, 'vocabolario.luogo', v, citta, 'probabile', `Il luogo di conservazione è la città: forse «${citta}».`)],
  };
}

/* ---------- ingresso ---------- */

/**
 * Controlla il valore di un campo contro il suo vocabolario.
 * `valore` del risultato contiene solo le correzioni sicure; i refusi probabili hanno `dopo`
 * ma non vengono applicati, le voci fuori elenco hanno `dopo === null`.
 */
export function controllaVocabolario(valore: string, regola: RegolaCampo, regole: Regole, archivio: string): RisultatoControllo {
  const campo = regola.campo;
  const voc = (nome: string): string[] => regole.vocabolari[nome] ?? [];

  switch (campo) {
    case 'luogoConservazione':
      return luogoConservazione(valore, { regola, regole, archivio });
    case 'tipologiaSupporto':
      return perOgniVoce(valore, campo, null, voceSupporto(campo));
    case 'tipoNumerazione':
    case 'consistenzaUnita':
    {
      const base = voceDaElenco(campo, { termini: UNITA, fuoriElenco: FUORI_COLONNA }, null);
      const voceUnita: PerVoce = (voce, tutte) => {
        const k = voce.trim().toLowerCase();
        const forma = /^(?:carte|cc?\.?)$/.test(k) ? 'per carte' : /^(?:pagine|pp?\.?)$/.test(k) ? 'per pagine' : null;
        return forma ? { voce, esiti: [crea(campo, 'vocabolario.unita-forma', voce, forma, 'probabile', `Forma della Guida: «${forma}».`)] } : base(voce, tutte);
      };
      return perOgniVoce(valore, campo, null, voceUnita);
    }
    case 'epocaNumerazione':
      return perOgniVoce(valore, campo, regola.separatore ?? '; ', voceEpoca(campo));
    case 'supportoMateriale':
    {
      const sep = regola.separatore ?? '; ';
      const base = voceDaElenco(campo, { termini: voc(regola.vocabolario ?? 'supporti'), fuoriElenco: FUORI_STRETTO }, sep);
      // le forme flesse (cartacea, cartacee…) sono ammesse: la concordanza con la tipologia si controlla per riga
      const voceSupportoMateriale: PerVoce = (voce, tutte) => {
        if (!èFormaDelSupporto(voce)) return base(voce, tutte);
        const minuscola = voce.toLowerCase();
        return minuscola === voce ? { voce, esiti: [] } : { voce: minuscola, esiti: [crea(campo, 'vocabolario.forma', voce, minuscola, 'sicura', 'Maiuscole, accenti, spazi o segni finali corretti.')] };
      };
      return perOgniVoce(valore, campo, sep, voceSupportoMateriale);
    }
    case 'soggettoProduttore':
    case 'soggettiCitati':
    {
      const base = voceSoggetto(campo, voc(regola.vocabolario ?? 'soggetti'));
      const voceProduttore: PerVoce = (voce, tutte) => {
        const r = base(voce, tutte);
        if (campo === 'soggettoProduttore' && tutte.length > 1 && tutte[0] === voce) r.esiti.push(produttoreMultiplo(voce));
        return r;
      };
      return perOgniVoce(valore, campo, regola.separatore ?? '|', voceProduttore);
    }
    default:
  }

  if (regola.vocabolario !== undefined) {
    const sep = regola.separatore ?? null;
    const stretto = regola.vocabolario === 'soggettario';
    const profilo: Profilo = {
      termini: voc(regola.vocabolario),
      fuoriElenco: stretto ? FUORI_STRETTO : FUORI_LARGO,
      ...(regola.vocabolario === 'tipologie' ? { plurali: PLURALI_TIPOLOGIE } : {}),
      ...(regole.sinonimi[regola.vocabolario] !== undefined ? { sinonimi: regole.sinonimi[regola.vocabolario] as Record<string, string> } : {}),
    };
    return perOgniVoce(valore, campo, sep, voceDaElenco(campo, profilo, sep));
  }
  return { valore, esiti: [] };
}
