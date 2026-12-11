import type { Posizione } from './tipi';

/** Regole di un archivio per riconoscere la busta (da `regole/archivi.yaml`). */
export interface ArchivioRegola {
  /** Frammento del nome del file, senza maiuscole né accenti. */
  archivio: string;
  /** Sigle in più che indicano una busta (per esempio «m» per «m.1»). */
  buste: string[];
  /** La segnatura di questo archivio non contiene la busta: nessun avviso se non si riconosce. */
  senzaBuste: boolean;
  /** Nome dell'archivio nel portale (primo livello dell'albero), per riconoscere le schede già presenti. */
  portale?: string;
}

interface OpzioniSegnatura {
  buste?: string[];
}

/** Senza maiuscole e accenti, per confrontare il nome dell'archivio con il nome del file. */
export const piega = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Le regole che valgono per un file: sigle di tutte le voci il cui archivio compare nel nome. */
export function regoleArchivio(nomeFile: string, archivi: ArchivioRegola[] | undefined): { buste: string[]; senzaBuste: boolean } {
  const n = piega(nomeFile);
  const voci = (archivi ?? []).filter((a) => n.includes(piega(a.archivio)));
  return { buste: voci.flatMap((a) => a.buste), senzaBuste: voci.some((a) => a.senzaBuste) };
}

const escapa = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Contenitori che indicano una busta senza ambiguità. */
const BUSTA = /^(?:b|bb|bs|busta|cart|cartella|mazzo|filza|scatola)(?:\.\s*|\s+)\S/i;
/** Sigle che valgono come busta solo se dopo c'è altro («m.» da sola può essere un manoscritto). */
const BUSTA_SE_SEGUE_ALTRO = /^(?:m|mz|fz|aa)\.?\s*\d/i;

/** Divide sulle virgole fuori da parentesi tonde e quadre. */
function parti(s: string): string[] {
  const out: string[] = [];
  let profondita = 0;
  let corrente = '';
  for (const c of s) {
    if (c === '(' || c === '[') profondita++;
    else if ((c === ')' || c === ']') && profondita > 0) profondita--;
    if (c === ',' && profondita === 0) {
      out.push(corrente);
      corrente = '';
    } else corrente += c;
  }
  out.push(corrente);
  return out.map((x) => x.replace(/\s+/g, ' ').trim()).filter((x) => x !== '');
}

/**
 * Ricava busta e fascicolo dalla segnatura di una riga. Ogni foglio è un archivio a sé:
 * si cerca la prima parte che indica una busta, quello che segue è il fascicolo.
 * Senza una busta riconoscibile (manoscritti, collocazioni, formati sconosciuti) la
 * busta resta `null`: la segnatura intera accompagna comunque ogni modifica.
 * Il fascicolo è sempre la riga; qui è solo la sua etichetta dentro la busta.
 */
export function posizioneDaSegnatura(segnatura: string, opzioni: OpzioniSegnatura = {}): Posizione {
  const p = parti(segnatura);
  const intera = p.join(', ');
  const extra = (opzioni.buste ?? []).filter((x) => x.trim() !== '');
  const BUSTA_EXTRA = extra.length > 0 ? new RegExp(`^(?:${extra.map((x) => escapa(x.trim())).join('|')})(?:\\.\\s*|\\s+)\\S`, 'i') : null;
  const i = p.findIndex((x, k) => BUSTA.test(x) || (BUSTA_EXTRA?.test(x) ?? false) || (BUSTA_SE_SEGUE_ALTRO.test(x) && k < p.length - 1));
  if (i < 0) return { segnatura: intera, busta: null, fascicolo: null };
  const resto = p.slice(i + 1).join(', ');
  return { segnatura: intera, busta: p[i] as string, fascicolo: resto === '' ? null : resto };
}

/** Righe che hanno la stessa segnatura: la forma è quella della prima riga del gruppo. */
export interface GruppoDuplicato {
  segnatura: string;
  /** Righe del foglio, 1-based, intestazione = riga 1. */
  righe: number[];
}

const normalizza = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * Segnature che compaiono più volte nel foglio (ogni foglio è un archivio a sé: non si confrontano fogli diversi).
 * Spazi e maiuscole non contano; le segnature vuote sì ignorate. I gruppi seguono l'ordine della prima comparsa.
 */
export function trovaSegnatureRipetute(righe: { segnatura: string }[], numeriRiga: number[]): GruppoDuplicato[] {
  const gruppi = new Map<string, GruppoDuplicato>();
  righe.forEach((r, i) => {
    const k = normalizza(r.segnatura);
    if (k === '') return;
    const numero = numeriRiga[i] ?? i + 2;
    const g = gruppi.get(k);
    if (g) g.righe.push(numero);
    else gruppi.set(k, { segnatura: r.segnatura.replace(/\s+/g, ' ').trim(), righe: [numero] });
  });
  return [...gruppi.values()].filter((g) => g.righe.length > 1);
}

function elencoRighe(righe: number[]): string {
  if (righe.length <= 3) return righe.length === 1 ? String(righe[0]) : `${righe.slice(0, -1).join(', ')} e ${righe[righe.length - 1]}`;
  return righe.length === 4 ? `${righe.slice(0, 3).join(', ')} e un’altra` : `${righe.slice(0, 3).join(', ')} e altre ${righe.length - 3}`;
}

/** Il messaggio per lo schedatore: che cosa succede, che cosa fare, e che la segnatura non viene toccata. */
export function messaggioDuplicate(gruppi: GruppoDuplicato[], fascicoliTotali: number): string {
  const coinvolti = gruppi.reduce((s, g) => s + g.righe.length, 0);
  const esempio = gruppi[0] as GruppoDuplicato;
  return (
    `${coinvolti} fascicoli su ${fascicoliTotali} hanno una segnatura che compare più volte nel foglio ` +
    `(per esempio «${esempio.segnatura}»: righe ${elencoRighe(esempio.righe)}). ` +
    'Verificare se la segnatura è completa. Arianna accetta segnature ripetute (nel portale convivono già schede con la stessa segnatura), ' +
    'ma è meglio che ogni fascicolo sia riconoscibile: se la segnatura non si può completare, segnalarlo all’invio del file. Lo strumento non modifica mai la segnatura.'
  );
}

/** Riconosce l'avviso scritto da `messaggioDuplicate`, per non accumularlo se il foglio viene rielaborato. */
export const èAvvisoDuplicate = (a: string): boolean => a.includes('hanno una segnatura che compare più volte nel foglio');

/** L'avviso per chi schedatore: alcune segnature non indicano una busta riconoscibile. */
export function messaggioBustaNonRiconosciuta(senzaBusta: { segnatura: string; riga: number }[], fascicoliTotali: number): string {
  const e = senzaBusta[0] as { segnatura: string; riga: number };
  const altre = senzaBusta.length === 1 ? '' : senzaBusta.length === 2 ? ' e un’altra' : ` e altre ${senzaBusta.length - 1}`;
  return (
    (senzaBusta.length === 1
      ? `1 fascicolo su ${fascicoliTotali} non ha una busta riconoscibile nella segnatura `
      : `${senzaBusta.length} fascicoli su ${fascicoliTotali} non hanno una busta riconoscibile nella segnatura `) +
    `(per esempio «${e.segnatura}», riga ${e.riga}${altre}). ` +
    'Se la segnatura dovrebbe indicarla, segnalarlo a chi cura lo strumento, indicando l’archivio e un esempio: ' +
    'le regole per archivio sono in regole/archivi.yaml. Lo strumento non modifica mai la segnatura.'
  );
}

export const èAvvisoBusta = (a: string): boolean => /non (?:hanno|ha) una busta riconoscibile nella segnatura/.test(a);

/** Nome dell'archivio nel portale per un file, dalla prima voce che combacia e ne ha uno; altrimenti `null`. */
export function archivioPortale(nomeFile: string, archivi: ArchivioRegola[] | undefined): string | null {
  const n = piega(nomeFile);
  return (archivi ?? []).find((a) => a.portale !== undefined && n.includes(piega(a.archivio)))?.portale ?? null;
}

const soloAlfanumerici = (s: string) => piega(s).replace(/[^a-z0-9]/g, '');

/**
 * Chiave di abbinamento tra file e portale: ultimo numero della busta + fascicolo (senza etichette come «fasc.», «aa.», «b.»).
 * Senza busta e fascicolo riconoscibili, la segnatura intera ridotta ad alfanumerici («s:…»).
 */
export function chiaveSegnatura(segnatura: string): string {
  const p = posizioneDaSegnatura(segnatura);
  if (p.fascicolo === null) return `s:${soloAlfanumerici(segnatura)}`;
  const numeroBusta = p.busta === null ? '' : (p.busta.match(/\d+(?:-[A-Za-z]+)?/g) ?? []).pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') ?? '';
  const fascicolo = p.fascicolo
    .split(';')
    .map((f) => {
      // Il prefisso prima dell'ultima parte («inv.», «non inv.») distingue serie con la stessa numerazione.
      const parti = f.split(',');
      const ultimo = soloAlfanumerici(parti.pop() ?? '').replace(/^[a-z]+(?=\d)/, '');
      return soloAlfanumerici(parti.join(',')) + ultimo;
    })
    .join(';');
  return `${numeroBusta}|${fascicolo}`;
}
