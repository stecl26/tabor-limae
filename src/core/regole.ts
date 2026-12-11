import { isScalar, LineCounter, parseDocument, visit } from 'yaml';
import type { Anagrafe } from './anagrafe';
import type { ArchivioRegola } from './segnatura';
import { CAMPI, type Campo } from './tipi';

export interface RegolaCampo {
  campo: Campo;
  id: string;
  descrizione: string;
  iniziale?: 'maiuscola' | 'minuscola';
  separatore?: '|' | '; ';
  puntoFinale?: boolean;
  vocabolario?: string;
  soloNumeri?: boolean;
  ordine?: 'alfabetico' | 'nessuno';
  /** Solo `trim`, per URL e identificativi. */
  intatto?: boolean;
}

export interface Eccezione {
  id: string;
  campo: Campo;
  valore: string;
  /** Frammento del nome file. */
  archivio?: string;
  nota: string;
}

/** Eccezione per archivio che spegne l'ordine alfabetico di un campo (le voci hanno un ordine proprio). */
export interface EccezioneOrdine {
  id: string;
  /** Frammento del nome file (obbligatorio). */
  archivio: string;
  campo: Campo;
  ordine: 'nessuno';
  motivo: string;
}

/** Interruttori di comportamento (`politiche.yaml`): scelte editoriali del progetto. Ogni chiave è facoltativa. */
interface Politiche {
  /** «Nome + particella + luogo»: riscrittura sicura (da sola) o solo proposta. */
  nomeLuogo: 'sicura' | 'proposta';
  /** Se presente, sostituisce l'elenco dei «luoghi» che sono attributi di un nome di religione. */
  luoghiReligiosi?: string[];
  /** Id delle eccezioni d'ordine (`eccezioni.yaml`) da non applicare. */
  eccezioniOrdineSpente: string[];
  /** Risposte registrate che il motore non applica ancora (id decisione → risposta). */
  registrate: Record<string, string>;
}

const POLITICHE_DI_BASE: Politiche = { nomeLuogo: 'sicura', eccezioniOrdineSpente: [], registrate: {} };

function politiche(nome: string, dati: unknown): Politiche {
  const o = oggetto(nome, dati);
  const errore = (m: string) => new Error(`File di regole «${nome}»: ${m}`);
  for (const k of Object.keys(o)) {
    if (!['nomeLuogo', 'luoghiReligiosi', 'eccezioniOrdineSpente', 'registrate'].includes(k)) {
      throw errore(`chiave sconosciuta «${k}». Ammesse: nomeLuogo, luoghiReligiosi, eccezioniOrdineSpente, registrate.`);
    }
  }
  const p: Politiche = { ...POLITICHE_DI_BASE };
  if (o['nomeLuogo'] !== undefined) {
    if (o['nomeLuogo'] !== 'sicura' && o['nomeLuogo'] !== 'proposta') throw errore('«nomeLuogo» deve essere «sicura» o «proposta».');
    p.nomeLuogo = o['nomeLuogo'];
  }
  const elenco = (chiave: string): string[] | undefined => {
    const v = o[chiave];
    if (v === undefined) return undefined;
    if (!Array.isArray(v)) throw errore(`«${chiave}» deve essere un elenco.`);
    return v.map((x, i) => scalare(nome, `${chiave} n. ${i + 1}`, x));
  };
  const rel = elenco('luoghiReligiosi');
  if (rel !== undefined) p.luoghiReligiosi = rel;
  p.eccezioniOrdineSpente = elenco('eccezioniOrdineSpente') ?? [];
  if (o['registrate'] !== undefined) {
    p.registrate = Object.fromEntries(Object.entries(oggetto(nome, o['registrate'])).map(([k, v]) => [k, scalare(nome, `registrate/${k}`, v)]));
  }
  return p;
}

export type { ArchivioRegola } from './segnatura';

export type LivelloAttendibilita = 'verificata' | 'plausibile' | 'non-verificata';
export interface VoceAttendibilita {
  livello: LivelloAttendibilita;
  nota: string;
}

export interface Regole {
  campi: Record<Campo, RegolaCampo>;
  vocabolari: Record<string, string[]>;
  /** Sinonimi per vocabolario: voce (senza maiuscole né accenti) → termine (`vocabolari/<nome>-sinonimi.yaml`). */
  sinonimi: Record<string, Record<string, string>>;
  eccezioni: Eccezione[];
  eccezioniOrdine: EccezioneOrdine[];
  luoghi: Record<string, string>;
  /** Toponimi esteri nella lingua del paese (`luoghi-esteri.yaml`): già fusi in `luoghi`, ma la loro correzione è solo «probabile». */
  luoghiEsteri: Record<string, string>;
  /** Toponimi italiani che sono anche esteri (`luoghi-esteri-ambigui.yaml`): la forma straniera è solo proposta, dubbia. */
  luoghiEsteriAmbigui: Record<string, string>;
  decisioni: Record<string, Record<string, string>>;
  /** Interruttori di comportamento (`politiche.yaml`). */
  politiche: Politiche;
  /** Come si riconosce la busta, archivio per archivio (`archivi.yaml`). */
  archivi: ArchivioRegola[];
  /** Quanto credere alla previsione, per colonna (`attendibilita.yaml`); un campo assente vale `non-verificata`. */
  attendibilita: Partial<Record<Campo, VoceAttendibilita>>;
}

function scalare(nome: string, chiave: string, v: unknown): string {
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  throw new Error(`File di regole «${nome}», voce «${chiave}»: atteso un valore semplice (testo o numero).`);
}

const base = (nome: string) => nome.split('/').pop() ?? nome;

/**
 * Legge un file YAML di regole. Il controllo delle chiavi ripetute della libreria confronta le chiavi a coppie
 * (tempo quadratico): su `luoghi.yaml`, con più di 11.000 voci, costava circa due secondi a ogni analisi su un
 * Mac veloce, molto di più su un PC lento. Qui si disattiva e lo si rifà con un insieme, in tempo lineare:
 * una chiave ripetuta nella stessa mappa è sempre un errore, con il numero di riga.
 */
function leggiYaml(nome: string, testo: string): unknown {
  try {
    const righe = new LineCounter();
    const doc = parseDocument(testo, { uniqueKeys: false, lineCounter: righe });
    if (doc.errors.length > 0) throw doc.errors[0];
    visit(doc, {
      Map(_, mappa) {
        const viste = new Set<string>();
        for (const voce of mappa.items) {
          if (!isScalar(voce.key)) continue;
          const chiave = `${typeof voce.key.value}:${String(voce.key.value)}`;
          if (viste.has(chiave)) {
            const riga = voce.key.range ? righe.linePos(voce.key.range[0]).line : null;
            throw new Error(`la chiave «${String(voce.key.value)}» è ripetuta${riga === null ? '' : ` (riga ${riga})`}: ogni chiave deve comparire una volta sola nella sua mappa`);
          }
          viste.add(chiave);
        }
      },
    });
    return doc.toJS() ?? null;
  } catch (e) {
    throw new Error(`File di regole «${nome}» non valido: ${(e as Error).message}`);
  }
}

function oggetto(nome: string, v: unknown): Record<string, unknown> {
  if (v === null) return {};
  if (typeof v !== 'object' || Array.isArray(v)) {
    throw new Error(`File di regole «${nome}»: atteso un elenco di chiavi e valori.`);
  }
  return v as Record<string, unknown>;
}

function campoRegola(nome: string, campo: Campo, v: unknown): RegolaCampo {
  const o = oggetto(nome, v);
  const errore = (m: string) => new Error(`${nome}, campo «${campo}»: ${m}`);
  if (typeof o['descrizione'] !== 'string') throw errore('manca la descrizione.');
  const PROPRIETA = ['id', 'descrizione', 'iniziale', 'separatore', 'puntoFinale', 'vocabolario', 'soloNumeri', 'ordine', 'intatto'];
  for (const k of Object.keys(o)) {
    if (!PROPRIETA.includes(k)) {
      throw errore(`proprietà sconosciuta «${k}». Ammesse: ${PROPRIETA.join(', ')}.`);
    }
  }
  const r: RegolaCampo = { campo, id: campo, descrizione: o['descrizione'] };
  const ammessi = (chiave: string, valori: unknown[]) => {
    if (o[chiave] === undefined) return false;
    if (!valori.includes(o[chiave])) {
      throw errore(`«${chiave}» ha un valore non ammesso (${JSON.stringify(o[chiave])}).`);
    }
    return true;
  };
  if (ammessi('iniziale', ['maiuscola', 'minuscola'])) r.iniziale = o['iniziale'] as RegolaCampo['iniziale'];
  if (ammessi('separatore', ['|', '; '])) r.separatore = o['separatore'] as RegolaCampo['separatore'];
  if (ammessi('ordine', ['alfabetico', 'nessuno'])) r.ordine = o['ordine'] as RegolaCampo['ordine'];
  for (const k of ['puntoFinale', 'soloNumeri', 'intatto'] as const) {
    if (ammessi(k, [true, false])) r[k] = o[k] as boolean;
  }
  if (o['vocabolario'] !== undefined) {
    if (typeof o['vocabolario'] !== 'string') throw errore('«vocabolario» deve essere un nome.');
    r.vocabolario = o['vocabolario'];
  }
  return r;
}

/** Voce di `eccezioni.yaml` con `ordine`: tutte le chiavi obbligatorie, nessuna in più. */
function eccezioneOrdine(nome: string, n: number, e: Record<string, unknown>): EccezioneOrdine & { file: string; n: number } {
  const errore = (m: string) => new Error(`File di regole «${nome}», eccezione n. ${n}: ${m}`);
  const AMMESSE = ['id', 'archivio', 'campo', 'ordine', 'motivo'];
  for (const k of Object.keys(e)) {
    if (!AMMESSE.includes(k)) throw errore(`chiave «${k}» non ammessa in un'eccezione d'ordine. Ammesse: ${AMMESSE.join(', ')}.`);
  }
  if (e['ordine'] !== 'nessuno') throw errore('«ordine» può valere solo «nessuno».');
  for (const k of ['id', 'archivio', 'motivo']) {
    if (typeof e[k] !== 'string' || (e[k] as string).trim() === '') throw errore(`manca «${k}» (testo).`);
  }
  if (!(CAMPI as readonly unknown[]).includes(e['campo'])) throw errore(`«campo» deve essere uno di: ${CAMPI.join(', ')}.`);
  return { id: e['id'] as string, archivio: e['archivio'] as string, campo: e['campo'] as Campo, ordine: 'nessuno', motivo: e['motivo'] as string, file: nome, n };
}

/** Riceve il testo YAML per nome file (browser: import `?raw`; Node: lettura da disco). */
export function caricaRegole(sorgenti: Record<string, string>, anagrafe?: Pick<Anagrafe, 'luoghi'>): Regole {
  let luoghiEsteri: Record<string, string> = {};
  let nonCanonici = new Set<string>();
  const regole: Regole = {
    campi: {} as Record<Campo, RegolaCampo>,
    vocabolari: {},
    sinonimi: {},
    eccezioni: [],
    eccezioniOrdine: [],
    luoghi: {},
    luoghiEsteri: {},
    luoghiEsteriAmbigui: {},
    decisioni: {},
    politiche: POLITICHE_DI_BASE,
    archivi: [],
    attendibilita: {},
  };
  let campiGrezzi: { nome: string; dati: Record<string, unknown> } | undefined;

  for (const [nome, testo] of Object.entries(sorgenti)) {
    const dati = leggiYaml(nome, testo);
    const file = base(nome);
    if (file === 'campi.yaml') {
      campiGrezzi = { nome, dati: oggetto(nome, dati) };
    } else if (file === 'eccezioni.yaml') {
      if (dati !== null && !Array.isArray(dati)) throw new Error(`File di regole «${nome}»: atteso un elenco.`);
      for (const [i, el] of ((dati ?? []) as unknown[]).entries()) {
        if (typeof el !== 'object' || el === null || Array.isArray(el)) {
          throw new Error(`File di regole «${nome}», eccezione n. ${i + 1}: atteso un oggetto con id, campo, valore, nota.`);
        }
        const e = el as Record<string, unknown>;
        if (e['ordine'] !== undefined) {
          regole.eccezioniOrdine.push(eccezioneOrdine(nome, i + 1, e));
          continue;
        }
        if (e['archivio'] !== undefined && typeof e['archivio'] !== 'string') {
          throw new Error(`File di regole «${nome}», eccezione n. ${i + 1}: «archivio» deve essere un testo.`);
        }
        const campo = e['campo'];
        if (
          typeof e['id'] !== 'string' ||
          typeof e['valore'] !== 'string' ||
          typeof e['nota'] !== 'string' ||
          !(CAMPI as readonly unknown[]).includes(campo)
        ) {
          throw new Error(`File di regole «${nome}»: eccezione incompleta (servono id, campo, valore, nota).`);
        }
        const ecc: Eccezione = { id: e['id'], campo: campo as Campo, valore: e['valore'], nota: e['nota'] };
        if (typeof e['archivio'] === 'string') ecc.archivio = e['archivio'];
        regole.eccezioni.push(ecc);
      }
    } else if (file === 'luoghi-esteri.yaml') {
      luoghiEsteri = Object.fromEntries(Object.entries(oggetto(nome, dati)).map(([k, v]) => [k, scalare(nome, k, v)]));
    } else if (file === 'luoghi-non-canonici.yaml') {
      if (!Array.isArray(dati)) throw new Error(`File di regole «${nome}»: atteso un elenco di forme.`);
      nonCanonici = new Set(dati.map((v, i) => scalare(nome, `n. ${i + 1}`, v)));
    } else if (file === 'luoghi-esteri-ambigui.yaml') {
      regole.luoghiEsteriAmbigui = Object.fromEntries(Object.entries(oggetto(nome, dati)).map(([k, v]) => [k, scalare(nome, k, v)]));
    } else if (file === 'luoghi.yaml') {
      regole.luoghi = Object.fromEntries(
        Object.entries(oggetto(nome, dati)).map(([k, v]) => [k, scalare(nome, k, v)]),
      );
    } else if (file === 'archivi.yaml') {
      regole.archivi = Object.entries(oggetto(nome, dati)).map(([archivio, v]) => {
        const o = oggetto(nome, v);
        const errore = (m: string) => new Error(`File di regole «${nome}», archivio «${archivio}»: ${m}`);
        for (const k of Object.keys(o)) if (k !== 'buste' && k !== 'senza_buste' && k !== 'portale') throw errore(`voce sconosciuta «${k}». Ammesse: buste, senza_buste, portale.`);
        const buste = o['buste'] ?? [];
        if (!Array.isArray(buste)) throw errore('«buste» deve essere un elenco di sigle.');
        const senza = o['senza_buste'] ?? false;
        if (typeof senza !== 'boolean') throw errore('«senza_buste» deve essere vero o falso.');
        const portale = o['portale'];
        if (portale !== undefined && (typeof portale !== 'string' || portale.trim() === '')) throw errore('«portale» deve essere il nome dell\'archivio nel portale (testo non vuoto).');
        return {
          archivio,
          buste: buste.map((b, i) => scalare(nome, `${archivio}/buste n. ${i + 1}`, b)),
          senzaBuste: senza,
          ...(portale === undefined ? {} : { portale }),
        };
      });
    } else if (file === 'attendibilita.yaml') {
      for (const [campo, v] of Object.entries(oggetto(nome, dati))) {
        const errore = (m: string) => new Error(`File di regole «${nome}», voce «${campo}»: ${m}`);
        if (!(CAMPI as readonly string[]).includes(campo)) throw errore(`non è un campo del Tab. Ammessi: ${CAMPI.join(', ')}.`);
        const o = oggetto(nome, v);
        for (const k of Object.keys(o)) if (k !== 'livello' && k !== 'nota') throw errore(`chiave sconosciuta «${k}». Ammesse: livello, nota.`);
        const livello = o['livello'];
        if (livello !== 'verificata' && livello !== 'plausibile' && livello !== 'non-verificata') {
          throw errore('«livello» deve essere verificata, plausibile o non-verificata.');
        }
        const nota = o['nota'];
        if (typeof nota !== 'string' || nota.trim() === '') throw errore('manca la «nota» (testo): dice da dove viene il livello.');
        regole.attendibilita[campo as Campo] = { livello, nota };
      }
    } else if (file === 'politiche.yaml') {
      regole.politiche = politiche(nome, dati);
    } else if (file === 'decisioni.yaml') {
      for (const [campo, voci] of Object.entries(oggetto(nome, dati))) {
        regole.decisioni[campo] = Object.fromEntries(
          Object.entries(oggetto(nome, voci)).map(([k, v]) => [k, scalare(nome, `${campo}/${k}`, v)]),
        );
      }
    } else if ((nome.includes('vocabolari/') || nome.includes('vocabolari\\')) && /-sinonimi\.ya?ml$/.test(file)) {
      regole.sinonimi[file.replace(/-sinonimi\.ya?ml$/, '')] = Object.fromEntries(
        Object.entries(oggetto(nome, dati)).map(([k, v]) => [k, scalare(nome, k, v)]),
      );
    } else if (nome.includes('vocabolari/') || nome.includes('vocabolari\\')) {
      if (!Array.isArray(dati)) throw new Error(`Vocabolario «${nome}»: atteso un elenco di voci.`);
      regole.vocabolari[file.replace(/\.ya?ml$/, '')] = dati.map((v, i) => scalare(nome, `n. ${i + 1}`, v));
    } else {
      throw new Error(
        `File di regole «${nome}» in posizione non riconosciuta. Ammessi: campi.yaml, eccezioni.yaml, luoghi.yaml, luoghi-non-canonici.yaml, luoghi-esteri.yaml, luoghi-esteri-ambigui.yaml, archivi.yaml, decisioni.yaml, politiche.yaml e vocabolari/*.yaml.`,
      );
    }
  }

  // i toponimi esteri nella lingua del paese vincono sulla lista generata
  // le forme dell'anagrafe sono canoniche, tranne quelle elencate in `luoghi-non-canonici.yaml`;
  // le voci di `luoghi.yaml` (correzioni e forme senza coordinate) e i toponimi esteri vincono
  const daAnagrafe: Record<string, string> = {};
  for (const l of anagrafe?.luoghi ?? []) if (!nonCanonici.has(l.forma)) daAnagrafe[l.forma] = l.forma;
  regole.luoghi = { ...daAnagrafe, ...regole.luoghi, ...luoghiEsteri };
  regole.luoghiEsteri = luoghiEsteri;

  if (!campiGrezzi) throw new Error('Manca il file «campi.yaml» con le regole per campo.');
  for (const k of Object.keys(campiGrezzi.dati)) {
    if (!(CAMPI as readonly string[]).includes(k)) {
      throw new Error(`${campiGrezzi.nome}: chiave sconosciuta «${k}». Chiavi ammesse: ${CAMPI.join(', ')}.`);
    }
  }
  for (const campo of CAMPI) {
    if (!(campo in campiGrezzi.dati)) {
      throw new Error(`${campiGrezzi.nome}: manca il campo «${campo}».`);
    }
    regole.campi[campo] = campoRegola(campiGrezzi.nome, campo, campiGrezzi.dati[campo]);
  }
  // un'eccezione d'ordine ha senso solo per un campo con ordine alfabetico (mai luogoProduzione)
  const eccezioniOrdineIds = new Set(regole.eccezioniOrdine.map((e) => e.id));
  regole.eccezioniOrdine = regole.eccezioniOrdine.map((e) => {
    const { file, n, ...ecc } = e as EccezioneOrdine & { file: string; n: number };
    if (ecc.campo === 'luogoProduzione' || regole.campi[ecc.campo].ordine !== 'alfabetico') {
      throw new Error(
        `File di regole «${file}», eccezione n. ${n}: il campo «${ecc.campo}» non ha l'ordine alfabetico in campi.yaml (o è luogoProduzione, che non si ordina mai): l'eccezione d'ordine non serve.`,
      );
    }
    return ecc;
  }).filter((e) => !regole.politiche.eccezioniOrdineSpente.includes(e.id));
  for (const id of regole.politiche.eccezioniOrdineSpente) {
    if (!regole.eccezioniOrdine.some((e) => e.id === id) && !eccezioniOrdineIds.has(id)) throw new Error(`politiche.yaml: «eccezioniOrdineSpente» cita «${id}», che non è un'eccezione d'ordine.`);
  }
  for (const r of Object.values(regole.campi)) {
    if (r.vocabolario !== undefined && !(r.vocabolario in regole.vocabolari)) {
      throw new Error(`Il campo «${r.campo}» cita il vocabolario «${r.vocabolario}», che non esiste.`);
    }
  }
  return regole;
}
