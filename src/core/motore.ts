import type { Eccezione, EccezioneOrdine, RegolaCampo, Regole } from './regole';
import { CAMPI, type Campo, type Esito, type EsitoRiga, type Riga, type RisultatoControllo, type Tabella } from './tipi';
import { controllaTesto, dividiFuoriParentesi, ordinaVoci } from './controlli/testo';
import { controllaVocabolario, produttoreMultiplo } from './controlli/vocabolario';
import { controllaData, distribuisciArco } from './controlli/data';
import { controllaIncrociati } from './controlli/incrociati';
import { trovaVarianti } from './controlli/varianti';
import { controllaPersone, trovaVariantiPersona } from './controlli/persona';
import { controllaLuoghi } from './controlli/luogo';
import { applicabile } from './applicabili';
import { èAvvisoBusta, èAvvisoDuplicate, messaggioBustaNonRiconosciuta, messaggioDuplicate, piega, posizioneDaSegnatura, regoleArchivio, trovaSegnatureRipetute, type GruppoDuplicato } from './segnatura';
import { SCELTE_VUOTE, decisioniDiFascicoli, unisciDecisioni, type ScelteFoglio } from './decisioni';

export type Modalita = 'correggi' | 'verifica';

/** Nel piano si chiama `Risultato`: il nome è già usato altrove. */
export interface RisultatoElaborazione {
  tabella: Tabella;
  /** Esiti `sicura`: applicati in «correggi», solo elencati in «verifica». */
  applicati: EsitoRiga[];
  /** Esiti `probabile` e `dubbia` (eccezioni e varianti di persona comprese). */
  daDecidere: EsitoRiga[];
  /** Conteggio per `regola` di tutti gli esiti. */
  riepilogo: Record<string, number>;
  /** Segnature che compaiono più volte nel foglio: da segnalare all'invio del file. */
  duplicate: GruppoDuplicato[];
}

/* ---------- utilità ---------- */

function bilanciate(v: string): boolean {
  let p = 0;
  for (const c of v) {
    if (c === '(') p++;
    else if (c === ')' && --p < 0) return false;
  }
  return p === 0;
}

/** Segue le decisioni a catena (a → b → c) fino alla forma finale, con protezione dai cicli. */
function risolvi(v: string, decisioni: Record<string, string>): string {
  let f = v;
  const viste = new Set<string>();
  while (Object.hasOwn(decisioni, f) && !viste.has(f)) {
    viste.add(f);
    f = decisioni[f] as string;
  }
  return f;
}

/**
 * Stesso esito da due controlli (stessi campo, prima, dopo, certezza e famiglia di regola): se ne tiene uno.
 * Le parentesi sbilanciate non arrivano qui due volte: con quelle il controllo specifico non gira.
 */
function chiaveDoppione(e: Esito): string {
  const famiglia = e.regola === 'vocabolario.separatore' ? 'testo.separatore' : e.regola;
  return [e.campo, e.prima, e.dopo ?? '\u0001', famiglia, e.certezza].join('\u0000');
}

/** Esportata per i test. */
export function senzaDoppioni(esiti: Esito[]): Esito[] {
  const viste = new Set<string>();
  return esiti.filter((e) => {
    const k = chiaveDoppione(e);
    if (viste.has(k)) return false;
    viste.add(k);
    return true;
  });
}

/* ---------- un campo ---------- */

interface Contesto {
  regole: Regole;
  nomeFile: string;
  /** Eccezioni valide per questo file, per campo. */
  eccezioni: Map<Campo, Eccezione[]>;
  /** Campi in cui, per questo file, l'ordine alfabetico non si applica. */
  senzaOrdine: Set<Campo>;
  /** In «correggi» le proposte probabili si applicano; in «verifica» restano proposte. */
  applicaProbabili: boolean;
}

/** Eccezioni d'ordine valide per un file (archivio come frammento del nome, senza maiuscole né accenti). */
export function eccezioniOrdineAttive(nomeFile: string, regole: Regole): EccezioneOrdine[] {
  const n = piega(nomeFile);
  return (regole.eccezioniOrdine ?? []).filter((e) => n.includes(piega(e.archivio)));
}

/** Il controllo proprio del campo, sul valore già pulito da `controllaTesto`. */
function controlloSpecifico(campo: Campo, v: string, regola: RegolaCampo, ctx: Contesto): RisultatoControllo {
  switch (campo) {
    case 'estremoRemoto':
      return controllaData(v, campo);
    case 'estremoRecente': {
      const r = controllaData(v, campo);
      // per intervalli e date doppie `controllaData` propone l'estremo remoto: nel campo recente va l'altro estremo
      return { valore: r.valore, esiti: r.esiti.map((e) => propostaRecente(e)) };
    }
    case 'persone':
      return controllaPersone(v, campo, ctx.regole.luoghi, {
        nomeLuogo: ctx.regole.politiche?.nomeLuogo,
        ...(ctx.regole.politiche?.luoghiReligiosi ? { luoghiReligiosi: new Set(ctx.regole.politiche.luoghiReligiosi) } : {}),
      });
    case 'luoghiCitati':
    case 'luogoProduzione':
      return controllaLuoghi(v, ctx.regole, campo);
    default:
      return controllaVocabolario(v, regola, ctx.regole, ctx.nomeFile);
  }
}

function propostaRecente(e: Esito): Esito {
  if (e.certezza !== 'probabile' || e.dopo === null) return e;
  const p = e.prima.trim();
  if (e.regola === 'data.intervallo') {
    const m = /^(\d{4})-(\d{4})$/.exec(p);
    return m ? { ...e, dopo: m[2] as string } : e;
  }
  if (e.regola === 'data.doppia') {
    const parti = p.split('|').map((x) => x.trim()).sort();
    return parti.length === 2 ? { ...e, dopo: parti[1] as string } : e;
  }
  return e;
}

const NON_CONTROLLATE = 'Le voci del campo non sono state controllate (persone, luoghi, vocabolario): sistemare le parentesi e rielaborare.';

const esitoDecisione = (campo: Campo, prima: string, dopo: string): Esito => ({
  campo,
  prima,
  dopo,
  regola: 'decisione',
  certezza: 'sicura',
  messaggio: 'Decisione già presa: forma scelta applicata.',
});

/** Sostituisce nel valore le forme proposte: l'intero valore o una voce alla volta. */
function applicaProposte(valore: string, proposte: Esito[], regola: RegolaCampo): string {
  const intero = proposte.find((e) => e.prima === valore);
  if (intero) return intero.dopo as string;
  if (!regola.separatore || !bilanciate(valore)) return valore;
  return dividiFuoriParentesi(valore)
    .map((voce) => proposte.find((e) => e.prima === voce)?.dopo ?? voce)
    .join(regola.separatore);
}

/**
 * In «correggi» le proposte probabili entrano nel valore (restano comunque elencate, con la forma di prima).
 * Dopo l'applicazione il valore ripassa dai controlli, così ordine e pulizia restano coerenti; le proposte
 * nuove di quel secondo passaggio non si applicano (un solo giro).
 */
function elaboraCampo(campo: Campo, valore: string, regola: RegolaCampo, ctx: Contesto): RisultatoControllo {
  const r = elaboraCampoBase(campo, valore, regola, ctx);
  if (!ctx.applicaProbabili) return r;
  const proposte = r.esiti.filter(applicabile);
  if (proposte.length === 0) return r;
  const applicato = applicaProposte(r.valore, proposte, regola);
  if (applicato === r.valore) return r;
  const dopo = elaboraCampoBase(campo, applicato, regola, ctx);
  return { valore: dopo.valore, esiti: senzaDoppioni([...r.esiti, ...dopo.esiti.filter((e) => e.certezza === 'sicura')]) };
}

function elaboraCampoBase(campo: Campo, valore: string, regola: RegolaCampo, ctx: Contesto): RisultatoControllo {
  const decisioni = Object.hasOwn(ctx.regole.decisioni, campo) ? (ctx.regole.decisioni[campo] as Record<string, string>) : {};
  const decise = new Set(Object.values(decisioni));

  // 1. decisione sul valore intero, prima e dopo la pulizia del testo; una forma decisa non si tocca più
  const deciso = risolvi(valore, decisioni);
  if (deciso !== valore) return { valore: deciso, esiti: [esitoDecisione(campo, valore, deciso)] };
  if (decise.has(valore)) return { valore, esiti: [] };

  const testo = controllaTesto(valore, regola);
  let v = testo.valore;
  let esiti = [...testo.esiti];
  const decisoPulito = risolvi(v, decisioni);
  if (decisoPulito !== v) return { valore: decisoPulito, esiti: [esitoDecisione(campo, valore, decisoPulito)] };
  // la forma pulita è già decisa: restano le pulizie sicure, le proposte da decidere non tornano
  if (decise.has(v)) return { valore: v, esiti: esiti.filter((e) => e.certezza === 'sicura') };

  // 2. decisioni per singola voce
  const pulito = v;
  if (regola.separatore && v !== '' && bilanciate(v)) {
    const voci = dividiFuoriParentesi(v);
    const nuove = voci.map((voce) => {
      const d = risolvi(voce, decisioni);
      if (d !== voce) esiti.push(esitoDecisione(campo, voce, d));
      return d;
    });
    if (nuove.some((x, i) => x !== voci[i])) v = nuove.join(regola.separatore);
  }

  // 3. controllo specifico, solo sulle voci non decise: una forma decisa non si tocca né si segnala.
  //    Con parentesi sbilanciate in un campo a voci `controllaTesto` ha già segnalato e non ha diviso nulla:
  //    nessun altro controllo divide o ricompone le voci (non sarebbe stabile tra un passaggio e l'altro).
  if (regola.separatore && !bilanciate(v)) {
    esiti = esiti.map((e) =>
      e.regola === 'testo.separatore' && e.dopo === null ? { ...e, messaggio: `${e.messaggio} ${NON_CONTROLLATE}` } : e,
    );
  } else if (regola.separatore && v !== '') {
    const voci = dividiFuoriParentesi(v);
    const libere = voci.filter((voce) => !decise.has(voce));
    if (libere.length === voci.length) {
      const spec = controlloSpecifico(campo, v, regola, ctx);
      v = spec.valore;
      esiti.push(...spec.esiti);
    } else if (libere.length > 0) {
      const spec = controlloSpecifico(campo, libere.join(regola.separatore), regola, ctx);
      esiti.push(...spec.esiti);
      // le voci già decise non contano per il controllo, ma la cella ha sempre più produttori: si segnala come prima delle decisioni
      const prima = voci[0] as string;
      if (campo === 'soggettoProduttore' && libere.includes(prima) && !spec.esiti.some((e) => e.regola === 'vocabolario.produttore-multiplo')) esiti.push(produttoreMultiplo(prima));
      // ricompone nell'ordine originale: le voci decise restano al loro posto, le altre prendono i valori controllati
      const controllate = dividiFuoriParentesi(spec.valore);
      const nuove: string[] = [];
      for (const voce of voci) {
        if (decise.has(voce)) nuove.push(voce);
        else if (controllate.length > 0) nuove.push(controllate.shift() as string);
      }
      nuove.push(...controllate);
      v = nuove.join(regola.separatore);
    }
  } else {
    const spec = controlloSpecifico(campo, v, regola, ctx);
    v = spec.valore;
    esiti.push(...spec.esiti);
  }

  // 4. ordine alfabetico, sempre per ultimo; mai per il luogo di produzione
  if (regola.ordine === 'alfabetico' && campo !== 'luogoProduzione' && !ctx.senzaOrdine.has(campo)) {
    const o = ordinaVoci(v, regola);
    v = o.valore;
    esiti.push(...o.esiti);
  }

  // 5. eccezioni: confronto con il valore pulito dal testo (prima del controllo specifico) o con una sua voce
  const eccezioni = ctx.eccezioni.get(campo);
  if (eccezioni) {
    const voci = regola.separatore ? dividiFuoriParentesi(pulito) : [];
    for (const ecc of eccezioni) {
      if (ecc.valore !== pulito && !voci.includes(ecc.valore)) continue;
      esiti = esiti.filter((e) => e.certezza === 'sicura' || e.prima.trim() !== ecc.valore);
      esiti.push({ campo, prima: ecc.valore, dopo: null, regola: `eccezione.${ecc.id}`, certezza: 'dubbia', messaggio: ecc.nota });
    }
  }

  return { valore: v, esiti: senzaDoppioni(esiti) };
}

/* ---------- la tabella ---------- */

const CAMPI_VARIANTI: readonly Campo[] = ['persone', 'luoghiCitati', 'luogoProduzione', 'soggettoProduttore', 'soggettiCitati'];

const AVVISO_ORDINE = 'Ordine alfabetico non applicato al campo';

export function elabora(tabella: Tabella, regole: Regole, modalita: Modalita, scelte: ScelteFoglio = SCELTE_VUOTE): RisultatoElaborazione {
  // le decisioni del progetto, poi quelle del foglio; quelle di un fascicolo si aggiungono riga per riga
  if (Object.keys(scelte.valori).length > 0) regole = { ...regole, decisioni: unisciDecisioni(regole.decisioni, scelte.valori) };
  const scelteRiga = new Map<number, ScelteFoglio['fascicoli']>();
  for (const f of scelte.fascicoli) scelteRiga.set(f.riga, [...(scelteRiga.get(f.riga) ?? []), f]);
  const nomeFile = piega(tabella.nomeFile);
  const eccezioni = new Map<Campo, Eccezione[]>();
  for (const e of regole.eccezioni) {
    if (e.archivio !== undefined && !nomeFile.includes(piega(e.archivio))) continue;
    eccezioni.set(e.campo, [...(eccezioni.get(e.campo) ?? []), e]);
  }
  const ordineSpento = eccezioniOrdineAttive(tabella.nomeFile, regole);
  const ctx: Contesto = { regole, nomeFile: tabella.nomeFile, eccezioni, senzaOrdine: new Set(ordineSpento.map((e) => e.campo)), applicaProbabili: modalita === 'correggi' };

  const applicati: EsitoRiga[] = [];
  const daDecidere: EsitoRiga[] = [];
  const dellArchivio = regoleArchivio(tabella.nomeFile, regole.archivi);
  const posizioni = new Map(tabella.righe.map((r, i) => [tabella.numeriRiga[i] ?? i + 2, posizioneDaSegnatura(r.segnatura, dellArchivio)] as const));
  const registra = (e: Esito, riga: number) =>
    (e.certezza === 'sicura' ? applicati : daDecidere).push({ ...e, riga, ...(posizioni.get(riga) ?? posizioneDaSegnatura('')) });
  /** Voci di persona nell'ordine di comparsa, con la riga in cui compaiono la prima volta. */
  const persone: string[] = [];
  /** Voci elaborate dei campi in cui si cercano le varianti quasi identiche, con la riga di ogni occorrenza. */
  const perVarianti = new Map<Campo, { voce: string; riga: number }[]>(CAMPI_VARIANTI.map((c) => [c, []]));
  const primaRiga = new Map<string, number>();

  const righe = tabella.righe.map((originale, i) => {
    const numero = tabella.numeriRiga[i] ?? i + 2;
    const nuova: Riga = { ...originale };
    // due estremi chiari in «Estremo remoto» con il recente vuoto: si distribuiscono (salvo decisione sul valore)
    let sorgente: Riga = originale;
    const arco = distribuisciArco(originale.estremoRemoto, originale.estremoRecente);
    if (arco) {
      const decisioniRemoto = {
        ...(regole.decisioni.estremoRemoto ?? {}),
        ...decisioniDiFascicoli((scelteRiga.get(numero) ?? []).filter((f) => f.campo === 'estremoRemoto')).estremoRemoto,
      };
      const decisoRemoto = decisioniRemoto[originale.estremoRemoto] ?? decisioniRemoto[originale.estremoRemoto.trim()];
      // una decisione diversa dalla proposta vince; una decisione uguale alla proposta («accetta») la lascia valere,
      // ma l'estremo recente va comunque distribuito (altrimenti il secondo estremo andrebbe perso)
      if (decisoRemoto === undefined || decisoRemoto.trim() === arco.remoto) {
        sorgente = { ...originale, estremoRemoto: arco.remoto, estremoRecente: arco.recente };
        // già deciso dal curatore (bozza ripresa): niente caso da decidere una seconda volta
        if (decisoRemoto === undefined) {
          registra({ campo: 'estremoRemoto', prima: originale.estremoRemoto, dopo: arco.remoto, regola: 'data.arco', certezza: 'probabile',
            messaggio: `Intervallo in un solo campo: estremo remoto ${arco.remoto}, estremo recente ${arco.recente}.` }, numero);
          registra({ campo: 'estremoRecente', prima: '', dopo: arco.recente, regola: 'data.arco', certezza: 'probabile',
            messaggio: `Estremo recente ricavato dall'intervallo «${originale.estremoRemoto}»: ${arco.recente}.` }, numero);
        }
      }
    }
    const elaborata: Riga = { ...sorgente };
    for (const campo of CAMPI) {
      const valore: unknown = sorgente[campo];
      const regola = regole.campi[campo] as RegolaCampo | undefined;
      if (typeof valore !== 'string' || regola === undefined) continue;
      const dellaRiga = scelteRiga.get(numero)?.filter((f) => f.campo === campo);
      const ctxCampo: Contesto = dellaRiga?.length
        ? { ...ctx, regole: { ...regole, decisioni: unisciDecisioni(regole.decisioni, decisioniDiFascicoli(dellaRiga)) } }
        : ctx;
      const r = elaboraCampo(campo, valore, regola, ctxCampo);
      for (const e of r.esiti) registra(e, numero);
      elaborata[campo] = r.valore;
      if (modalita === 'correggi') nuova[campo] = r.valore;
      if (campo === 'persone') {
        for (const voce of dividiFuoriParentesi(r.valore)) {
          if (voce === '') continue;
          persone.push(voce);
          if (!primaRiga.has(voce)) primaRiga.set(voce, numero);
        }
      }
    }
    for (const [campo, elenco] of perVarianti) {
      const testo: unknown = elaborata[campo];
      if (typeof testo !== 'string') continue;
      for (const voce of dividiFuoriParentesi(testo)) if (voce !== '') elenco.push({ voce, riga: numero });
    }
    // controlli tra campi della riga, sui valori già elaborati (in entrambe le modalità)
    const decisioniDi = (campo: Campo) => ({
      ...(regole.decisioni[campo] ?? {}),
      ...decisioniDiFascicoli((scelteRiga.get(numero) ?? []).filter((f) => f.campo === campo))[campo],
    });
    const incrociati = controllaIncrociati(elaborata, originale, { supportoMateriale: decisioniDi('supportoMateriale'), consistenzaQuantita: decisioniDi('consistenzaQuantita') });
    for (const e of incrociati.esiti) registra(e, numero);
    if (modalita === 'correggi') Object.assign(nuova, incrociati.valori);
    return nuova;
  });

  // voci quasi identiche nello stesso foglio (una rara e una comune): solo segnalate, mai applicate
  const gruppiPersona = trovaVariantiPersona(persone);
  for (const [campo, elenco] of perVarianti) {
    const conteggi = new Map<string, number>();
    for (const { voce } of elenco) conteggi.set(voce, (conteggi.get(voce) ?? 0) + 1);
    for (const coppia of trovaVarianti(conteggi)) {
      // se la voce rara è una forma canonica dei luoghi e quella comune no («Nürnberg» contro «Nurnberg»), il sospetto va sulla comune
      const canonica = (v: string) => regole.luoghi[v] === v;
      const { rara, comune } = canonica(coppia.rara) && !canonica(coppia.comune) ? { rara: coppia.comune, comune: coppia.rara } : coppia;
      if (campo === 'persone' && gruppiPersona.some((g) => g.forme.includes(rara) && g.forme.includes(comune))) continue;
      const messaggio = `Forse un refuso: «${rara}» (${conteggi.get(rara)}) contro «${comune}» (${conteggi.get(comune)}) nello stesso foglio.`;
      for (const riga of new Set(elenco.filter((x) => x.voce === rara).map((x) => x.riga))) {
        registra({ campo, prima: rara, dopo: comune, regola: 'variante.refuso', certezza: 'dubbia', messaggio }, riga);
      }
    }
  }

  // varianti della stessa persona tra righe diverse: si propone di unirle in una sola forma (un solo id nel portale).
  // Solo proposta («dubbia» con `dopo`): non si applica mai da sola, la si accetta dalle decisioni o dalla revisione.
  const vociPersone = perVarianti.get('persone') ?? [];
  const frequenza = new Map<string, number>();
  for (const { voce } of vociPersone) frequenza.set(voce.trim(), (frequenza.get(voce.trim()) ?? 0) + 1);
  for (const g of trovaVariantiPersona(persone)) {
    // forma proposta: quella già «Cognome, Nome» (con la virgola), poi la più usata, poi la prima comparsa
    const ordinate = [...g.forme].sort(
      (x, y) =>
        Number(y.includes(',') && !y.startsWith(',')) - Number(x.includes(',') && !x.startsWith(',')) ||
        (frequenza.get(y) ?? 0) - (frequenza.get(x) ?? 0) ||
        (primaRiga.get(x) ?? Infinity) - (primaRiga.get(y) ?? Infinity),
    );
    const scelta = ordinate[0] as string;
    // senza nessuna forma «Cognome, Nome» non si propone una forma fuori Guida: solo segnalazione
    const conVirgola = scelta.includes(',') && !scelta.startsWith(',');
    const elencoForme = g.forme.map((f) => `«${f}»`).join(', ');
    const messaggio = conVirgola
      ? `Forse la stessa persona scritta in modi diversi: ${elencoForme}. Proposta: unirle in «${scelta}».`
      : `Forse la stessa persona scritta in modi diversi: ${elencoForme}.`;
    const decise = regole.decisioni.persone ?? {};
    if (!conVirgola) {
      const riga = Math.min(...g.forme.map((f) => primaRiga.get(f) ?? Infinity));
      const prima = g.forme.find((f) => primaRiga.get(f) === riga) ?? (g.forme[0] as string);
      registra({ campo: 'persone', prima, dopo: null, regola: 'persona.varianti', certezza: 'dubbia', messaggio }, Number.isFinite(riga) ? riga : 0);
      continue;
    }
    for (const altra of g.forme.filter((f) => f !== scelta)) {
      if (Object.hasOwn(decise, altra)) continue; // una decisione già presa («mantieni» compreso) spegne la proposta
      const righeAltra = new Set(vociPersone.filter((x) => x.voce.trim() === altra).map((x) => x.riga));
      for (const riga of righeAltra.size > 0 ? righeAltra : [primaRiga.get(altra) ?? 0]) {
        registra({ campo: 'persone', prima: altra, dopo: scelta, regola: 'persona.varianti', certezza: 'dubbia', messaggio }, riga);
      }
    }
  }

  // gli avvisi sulle segnature guardano la tabella già corretta, così un secondo passaggio dà lo stesso testo
  const duplicate = trovaSegnatureRipetute(righe, tabella.numeriRiga);
  const senzaBusta = righe
    .map((r, i) => ({ riga: tabella.numeriRiga[i] ?? i + 2, ...posizioneDaSegnatura(r.segnatura, dellArchivio) }))
    .filter((p) => p.busta === null && p.segnatura !== '')
    .map((p) => ({ riga: p.riga, segnatura: p.segnatura }));
  const riepilogo: Record<string, number> = {};
  for (const e of [...applicati, ...daDecidere]) riepilogo[e.regola] = (riepilogo[e.regola] ?? 0) + 1;

  return {
    tabella: {
      ...tabella,
      righe,
      numeriRiga: [...tabella.numeriRiga],
      extra: tabella.extra.map((x) => ({ ...x, valori: [...x.valori] })),
      avvisi: [
        ...tabella.avvisi.filter((a) => !a.startsWith(AVVISO_ORDINE) && !èAvvisoDuplicate(a) && !èAvvisoBusta(a)),
        ...ordineSpento.map((e) => `${AVVISO_ORDINE} «${e.campo}» (eccezione.${e.id}): ${e.motivo}`),
        ...(duplicate.length > 0 ? [messaggioDuplicate(duplicate, righe.length)] : []),
        ...(senzaBusta.length > 0 && !dellArchivio.senzaBuste ? [messaggioBustaNonRiconosciuta(senzaBusta, righe.length)] : []),
      ],
    },
    applicati,
    daDecidere,
    riepilogo,
    duplicate,
  };
}
