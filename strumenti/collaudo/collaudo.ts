/**
 * Collaudo su Modena (solo Node, non fa parte della pagina):
 * confronta ciò che lo strumento fa sul grezzo `Tab ASMo.xlsx` con ciò che hanno fatto i curatori in `ASMo Normalizzato.xlsx`.
 *
 *   npm run collaudo -- <cartella Digital Inquisition>
 *
 * Scrive `reports/collaudo-report.md` e la sezione «modena» di `reports/rapporto-dati.json` (cartella esclusa da git:
 * contiene dati del corpus).
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { elabora, type RisultatoElaborazione } from '../../src/core/motore';
import type { RegolaCampo, Regole } from '../../src/core/regole';
import { caricaRegoleDaCartella } from '../../src/core/regole-node';
import { dividiFuoriParentesi, ordinaVoci } from '../../src/core/controlli/testo';
import { CAMPI, type Campo, type EsitoRiga, type Riga, type Tabella } from '../../src/core/tipi';
import { leggiTabella } from '../../src/io/xlsx';
import { aggiornaDati, cercaFile, tabellaMd } from './comune';

/* ---------- tipi (consumati dal Task 13) ---------- */

type CampoOrdine = 'persone' | 'luoghiCitati' | 'soggettario';

interface ConteggioCampo {
  cambiateDaUmano: number;
  ritrovate: number;
  discordanti: number;
  mancate: number;
}

interface ConfrontoModena {
  righeAbbinate: number;
  righeNonAbbinate: number;
  perCampo: Record<string, ConteggioCampo>;
  falsiPositiviSicure: { campo: string; regola: string; prima: string; dopo: string; riga: number }[];
  ordine: Record<CampoOrdine, { celleConPiuVoci: number; giaOrdinate: number }>;
}

/** Una cella confrontata: valori nei tre stati e regole sicure che l'hanno toccata. */
export interface Cella {
  riga: number;
  campo: Campo;
  grezzo: string;
  umano: string;
  strumento: string;
  regole: string[];
}

interface RigaNonAbbinata {
  lato: 'grezzo' | 'normalizzato';
  riga: number;
  segnatura: string;
  titolo: string;
}

export type ConteggiEsiti = Record<string, Record<string, number>>;

interface DettaglioConfronto extends ConfrontoModena {
  nonAbbinate: RigaNonAbbinata[];
  /** Righe del grezzo la cui segnatura è già comparsa prima (stessa chiave). */
  ripetute: number;
  righeGrezzo: number;
  righeNormalizzato: number;
  discordanti: Cella[];
  mancate: Cella[];
  ritrovate: Cella[];
  /** Esiti dello strumento sul grezzo, per regola e certezza. */
  esitiGrezzo: ConteggiEsiti;
  /** Esiti dello strumento sul normalizzato (controllo), per regola e certezza. */
  esitiNormalizzato: ConteggiEsiti;
  /** Esiti sicuri sul normalizzato: ogni cella va letta. */
  sicureSulNormalizzato: EsitoRiga[];
  /** Per regola sicura: celle che cambia davvero e come si confrontano con la scelta dei curatori. */
  perRegola: Record<string, { celle: number; ritrovate: number; discordanti: number; falsiPositivi: number }>;
}

/* ---------- allineamento ---------- */

/**
 * Chiave di confronto della segnatura: forma Unicode NFKD senza segni diacritici, minuscole,
 * ogni sequenza di caratteri che non sono lettere o cifre diventa uno spazio (così «b. 2, fasc. 11» ≠ «b. 21, fasc. 1»
 * e «16-bis» = «16 bis»).
 */
export function chiaveSegnatura(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

interface Allineamento {
  /** [indice nel grezzo, indice nel normalizzato], nell'ordine del grezzo. */
  coppie: [number, number][];
  soloGrezzo: number[];
  soloNormalizzato: number[];
  ripetute: number;
}

/**
 * Abbina le righe per chiave di segnatura. Una segnatura vuota non si abbina. Con segnature ripetute (stessa chiave):
 * prima si abbinano le righe che hanno anche lo stesso titolo (a meno di spazi agli estremi), poi le restanti nell'ordine
 * del foglio (k-esima con k-esima); le eccedenti restano non abbinate. Il risultato non dipende da nient'altro.
 */
export function allinea(grezze: Riga[], normalizzate: Riga[]): Allineamento {
  const code = new Map<string, number[]>();
  normalizzate.forEach((r, j) => {
    const k = chiaveSegnatura(r.segnatura);
    if (k === '') return;
    code.set(k, [...(code.get(k) ?? []), j]);
  });
  const chiavi = grezze.map((r) => chiaveSegnatura(r.segnatura));
  const abbinata = new Map<number, number>();
  const prendi = (i: number, scelta: (j: number) => boolean) => {
    const coda = code.get(chiavi[i] as string);
    const pos = coda?.findIndex(scelta) ?? -1;
    if (!coda || pos < 0) return;
    abbinata.set(i, coda[pos] as number);
    coda.splice(pos, 1);
  };
  // 1. stessa segnatura e stesso titolo
  grezze.forEach((r, i) => {
    if (chiavi[i] === '') return;
    prendi(i, (j) => confrontabile(normalizzate[j]?.titolo ?? '') === confrontabile(r.titolo));
  });
  // 2. stessa segnatura, nell'ordine
  grezze.forEach((_, i) => {
    if (chiavi[i] === '' || abbinata.has(i)) return;
    prendi(i, () => true);
  });
  const coppie: [number, number][] = [...abbinata].sort((p, q) => p[0] - q[0]);
  const soloGrezzo = grezze.map((_, i) => i).filter((i) => !abbinata.has(i));
  const usate = new Set(abbinata.values());
  const soloNormalizzato = normalizzate.map((_, j) => j).filter((j) => !usate.has(j));
  const ripetute = chiavi.length - new Set(chiavi.filter((k) => k !== '')).size - chiavi.filter((k) => k === '').length;
  return { coppie, soloGrezzo, soloNormalizzato, ripetute };
}

/* ---------- confronto ---------- */

/**
 * Le sole normalizzazioni applicate prima di confrontare due celle: forma Unicode NFC, a capo `\r\n`/`\r` → `\n`,
 * spazio non separabile → spazio, spazi e a capo agli estremi tolti. Nient'altro (spazi doppi interni, maiuscole e
 * punteggiatura contano).
 */
export function confrontabile(s: string): string {
  return s.normalize('NFC').replace(/\r\n?/g, '\n').replace(/ /g, ' ').trim();
}

/** Regola riportata per una cella cambiata dallo strumento senza nessun esito che lo spieghi. */
const NESSUNA_REGOLA = '(nessuna regola)';

const CAMPI_ORDINE: CampoOrdine[] = ['persone', 'luoghiCitati', 'soggettario'];

export function statisticheOrdine(righe: Riga[], regole: Regole): ConfrontoModena['ordine'] {
  const out = {} as ConfrontoModena['ordine'];
  for (const campo of CAMPI_ORDINE) {
    const regola: RegolaCampo = { ...regole.campi[campo], ordine: 'alfabetico', separatore: regole.campi[campo].separatore ?? '|' };
    let celleConPiuVoci = 0;
    let giaOrdinate = 0;
    for (const r of righe) {
      const voci = dividiFuoriParentesi(confrontabile(r[campo])).filter((v) => v !== '');
      if (voci.length < 2) continue;
      celleConPiuVoci++;
      if (ordinaVoci(voci.join(regola.separatore), regola).esiti.length === 0) giaOrdinate++;
    }
    out[campo] = { celleConPiuVoci, giaOrdinate };
  }
  return out;
}

function contaEsiti(esiti: EsitoRiga[]): ConteggiEsiti {
  const out: ConteggiEsiti = {};
  for (const e of esiti) {
    const c = (out[e.regola] ??= {});
    c[e.certezza] = (c[e.certezza] ?? 0) + 1;
  }
  return out;
}

/** Confronta grezzo (già adattato alle 28 colonne) e normalizzato; lo strumento gira in «correggi» sul grezzo. */
export function confrontaTabelle(
  grezza: Tabella,
  normalizzata: Tabella,
  regole: Regole,
  /** Per i test: sostituisce l'elaborazione del grezzo. */
  elaboraGrezzo: (t: Tabella) => RisultatoElaborazione = (t) => elabora(t, regole, 'correggi'),
): DettaglioConfronto {
  const a = allinea(grezza.righe, normalizzata.righe);
  const strumento = elaboraGrezzo(grezza);
  const controllo = elabora(normalizzata, regole, 'correggi');

  // esiti sicuri per riga del foglio e campo
  const sicure = new Map<string, EsitoRiga[]>();
  for (const e of strumento.applicati) {
    const k = `${e.riga}\u0000${e.campo}`;
    sicure.set(k, [...(sicure.get(k) ?? []), e]);
  }

  const perCampo: Record<string, ConteggioCampo> = {};
  for (const c of CAMPI) perCampo[c] = { cambiateDaUmano: 0, ritrovate: 0, discordanti: 0, mancate: 0 };
  const falsiPositiviSicure: ConfrontoModena['falsiPositiviSicure'] = [];
  const discordanti: Cella[] = [];
  const mancate: Cella[] = [];
  const ritrovate: Cella[] = [];
  const perRegola: DettaglioConfronto['perRegola'] = {};
  const conta = (regole: string[], quale: 'ritrovate' | 'discordanti' | 'falsiPositivi') => {
    for (const r of regole) {
      const p = (perRegola[r] ??= { celle: 0, ritrovate: 0, discordanti: 0, falsiPositivi: 0 });
      p.celle++;
      p[quale]++;
    }
  };

  for (const [i, j] of a.coppie) {
    const numero = grezza.numeriRiga[i] ?? i + 2;
    const g = grezza.righe[i] as Riga;
    const u = normalizzata.righe[j] as Riga;
    const s = strumento.tabella.righe[i] as Riga;
    for (const campo of CAMPI) {
      const [cg, cu, cs] = [confrontabile(g[campo]), confrontabile(u[campo]), confrontabile(s[campo])];
      const esiti = (sicure.get(`${numero}\u0000${campo}`) ?? []).filter(
        (e) => e.dopo !== null && confrontabile(e.prima) !== confrontabile(e.dopo),
      );
      const cella: Cella = { riga: numero, campo, grezzo: g[campo], umano: u[campo], strumento: s[campo], regole: [...new Set(esiti.map((e) => e.regola))] };
      const umanoCambia = cu !== cg;
      const strumentoCambia = cs !== cg;
      if (umanoCambia) {
        const p = perCampo[campo] as ConteggioCampo;
        p.cambiateDaUmano++;
        if (!strumentoCambia) {
          p.mancate++;
          mancate.push(cella);
        } else if (cs === cu) {
          p.ritrovate++;
          ritrovate.push(cella);
          conta(cella.regole, 'ritrovate');
        } else {
          p.discordanti++;
          discordanti.push(cella);
          conta(cella.regole, 'discordanti');
        }
      } else if (strumentoCambia) {
        conta(cella.regole.length ? cella.regole : [NESSUNA_REGOLA], 'falsiPositivi');
        for (const e of esiti) {
          falsiPositiviSicure.push({ campo, regola: e.regola, prima: e.prima, dopo: e.dopo as string, riga: numero });
        }
        // cella cambiata senza un esito che lo spieghi: falso positivo comunque, mai nascosto
        if (esiti.length === 0) falsiPositiviSicure.push({ campo, regola: NESSUNA_REGOLA, prima: g[campo], dopo: s[campo], riga: numero });
      }
    }
  }

  const nonAbbinate: RigaNonAbbinata[] = [
    ...a.soloGrezzo.map((i) => ({
      lato: 'grezzo' as const,
      riga: grezza.numeriRiga[i] ?? i + 2,
      segnatura: grezza.righe[i]?.segnatura ?? '',
      titolo: grezza.righe[i]?.titolo ?? '',
    })),
    ...a.soloNormalizzato.map((j) => ({
      lato: 'normalizzato' as const,
      riga: normalizzata.numeriRiga[j] ?? j + 2,
      segnatura: normalizzata.righe[j]?.segnatura ?? '',
      titolo: normalizzata.righe[j]?.titolo ?? '',
    })),
  ];

  return {
    righeAbbinate: a.coppie.length,
    righeNonAbbinate: nonAbbinate.length,
    perCampo,
    falsiPositiviSicure,
    ordine: statisticheOrdine(normalizzata.righe, regole),
    nonAbbinate,
    ripetute: a.ripetute,
    righeGrezzo: grezza.righe.length,
    righeNormalizzato: normalizzata.righe.length,
    discordanti,
    mancate,
    ritrovate,
    esitiGrezzo: contaEsiti([...strumento.applicati, ...strumento.daDecidere]),
    esitiNormalizzato: contaEsiti([...controllo.applicati, ...controllo.daDecidere]),
    sicureSulNormalizzato: controllo.applicati,
    perRegola,
  };
}

/* ---------- lettura dei file ---------- */

export const FILE_GREZZO = 'Tab ASMo.xlsx';
export const FILE_NORMALIZZATO = 'ASMo Normalizzato.xlsx';

async function primaTabella(percorso: string, nome: string): Promise<Tabella> {
  const [t] = await leggiTabella(await readFile(percorso), nome);
  if (!t) throw new Error(`Nessun foglio Tab in «${percorso}».`);
  return t;
}

/** Confronto completo a partire dalla cartella del corpus (o da una sua sottocartella che contiene i due file). */
export async function confrontaModenaDettaglio(cartella: string, regole?: Regole): Promise<DettaglioConfronto> {
  const grezzo = await cercaFile(cartella, FILE_GREZZO);
  const normalizzato = await cercaFile(cartella, FILE_NORMALIZZATO);
  const r = regole ?? (await caricaRegoleDaCartella(resolve('regole')));
  return confrontaTabelle(await primaTabella(grezzo, FILE_GREZZO), await primaTabella(normalizzato, FILE_NORMALIZZATO), r);
}

export async function confrontaModena(cartella: string): Promise<ConfrontoModena> {
  return confrontaModenaDettaglio(cartella);
}

/* ---------- report ---------- */

const corto = (s: string, n = 160) => {
  const t = s.replace(/\n/g, '⏎');
  return t.length > n ? `${t.slice(0, n)}…` : t;
};

function raggruppa<T>(xs: T[], chiave: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of xs) m.set(chiave(x), [...(m.get(chiave(x)) ?? []), x]);
  return new Map([...m].sort((p, q) => q[1].length - p[1].length || p[0].localeCompare(q[0])));
}

function reportCollaudo(d: DettaglioConfronto, secondi: number): string {
  const L: string[] = [];
  L.push('# Collaudo su Modena', '');
  L.push(`Grezzo: \`${FILE_GREZZO}\` (${d.righeGrezzo} righe reali, adattato dal modello «vecchio Modena» alle 28 colonne). Normalizzato: \`${FILE_NORMALIZZATO}\` (${d.righeNormalizzato} righe reali). Tempo: ${secondi.toFixed(1)} s.`, '');
  L.push('Confronto per cella, dopo queste sole normalizzazioni su entrambi i lati: forma Unicode NFC, a capo `\\r\\n` → `\\n`, spazio non separabile → spazio, spazi agli estremi tolti.', '');

  L.push('## 1. Allineamento', '');
  L.push(`Chiave: segnatura senza maiuscole, accenti e punteggiatura (ogni sequenza di caratteri non alfanumerici vale uno spazio). Segnature ripetute: k-esima comparsa con k-esima comparsa.`, '');
  L.push(`- Righe abbinate: **${d.righeAbbinate}**`);
  L.push(`- Non abbinate: **${d.righeNonAbbinate}** (grezzo ${d.nonAbbinate.filter((n) => n.lato === 'grezzo').length}, normalizzato ${d.nonAbbinate.filter((n) => n.lato === 'normalizzato').length})`);
  L.push(`- Segnature ripetute nel grezzo: ${d.ripetute}`, '');
  if (d.nonAbbinate.length) {
    L.push('### Righe non abbinate', '');
    L.push(tabellaMd(['lato', 'riga', 'segnatura', 'titolo'], d.nonAbbinate.map((n) => [n.lato, String(n.riga), n.segnatura, corto(n.titolo, 80)])), '');
  }

  L.push('## 2. Celle cambiate dai curatori', '');
  L.push(
    tabellaMd(
      ['campo', 'cambiate dall’uomo', 'ritrovate', 'discordanti', 'mancate'],
      Object.entries(d.perCampo)
        .filter(([, p]) => p.cambiateDaUmano > 0)
        .map(([c, p]) => [c, String(p.cambiateDaUmano), String(p.ritrovate), String(p.discordanti), String(p.mancate)]),
    ),
    '',
  );
  L.push('### Discordanti per campo e regola (fino a 5 esempi)', '');
  for (const [k, celle] of raggruppa(d.discordanti, (c) => `${c.campo} · ${c.regole.join(', ') || '(nessuna regola sicura)'}`)) {
    L.push(`**${k}** — ${celle.length}`, '');
    L.push(tabellaMd(['riga', 'grezzo', 'curatori', 'strumento'], celle.slice(0, 5).map((c) => [String(c.riga), corto(c.grezzo), corto(c.umano), corto(c.strumento)])), '');
  }
  L.push('### Mancate per campo (fino a 5 esempi)', '');
  for (const [k, celle] of raggruppa(d.mancate, (c) => c.campo)) {
    L.push(`**${k}** — ${celle.length}`, '');
    L.push(tabellaMd(['riga', 'grezzo', 'curatori'], celle.slice(0, 5).map((c) => [String(c.riga), corto(c.grezzo), corto(c.umano)])), '');
  }

  L.push('## 3. Falsi positivi delle regole sicure', '');
  L.push('Celle che i curatori hanno lasciato com’erano e che lo strumento cambierebbe con una correzione `sicura` (fino a 20 esempi per regola).', '');
  if (d.falsiPositiviSicure.length === 0) L.push('**Nessuno.**', '');
  for (const [k, fp] of raggruppa(d.falsiPositiviSicure, (f) => `${f.regola} · ${f.campo}`)) {
    L.push(`**${k}** — ${fp.length}`, '');
    L.push(tabellaMd(['riga', 'prima', 'dopo'], fp.slice(0, 20).map((f) => [String(f.riga), corto(f.prima), corto(f.dopo)])), '');
  }

  L.push('### Regole sicure a confronto con i curatori', '');
  L.push('Celle cambiate davvero da ciascuna regola sicura (una cella toccata da più regole conta per ognuna).', '');
  L.push(
    tabellaMd(
      ['regola', 'celle', 'ritrovate', 'discordanti', 'falsi positivi'],
      Object.entries(d.perRegola)
        .sort((p, q) => q[1].celle - p[1].celle)
        .map(([r, p]) => [r, String(p.celle), String(p.ritrovate), String(p.discordanti), String(p.falsiPositivi)]),
    ),
    '',
  );

  L.push('## 3b. Ordine alfabetico nel normalizzato', '');
  L.push(
    tabellaMd(
      ['campo', 'celle con più voci', 'già in ordine', 'da riordinare'],
      Object.entries(d.ordine).map(([c, o]) => [c, String(o.celleConPiuVoci), String(o.giaOrdinate), String(o.celleConPiuVoci - o.giaOrdinate)]),
    ),
    '',
  );

  L.push('## 4. Esiti per regola: grezzo e normalizzato (controllo)', '');
  const regole = [...new Set([...Object.keys(d.esitiGrezzo), ...Object.keys(d.esitiNormalizzato)])].sort();
  const n = (c: ConteggiEsiti, r: string, k: string) => String(c[r]?.[k] ?? 0);
  L.push(
    tabellaMd(
      ['regola', 'grezzo sicura', 'grezzo probabile', 'grezzo dubbia', 'normalizzato sicura', 'normalizzato probabile', 'normalizzato dubbia'],
      regole.map((r) => [r, n(d.esitiGrezzo, r, 'sicura'), n(d.esitiGrezzo, r, 'probabile'), n(d.esitiGrezzo, r, 'dubbia'), n(d.esitiNormalizzato, r, 'sicura'), n(d.esitiNormalizzato, r, 'probabile'), n(d.esitiNormalizzato, r, 'dubbia')]),
    ),
    '',
  );
  L.push('### Correzioni sicure sul normalizzato (controllo negativo, fino a 10 esempi per regola)', '');
  if (d.sicureSulNormalizzato.length === 0) L.push('**Nessuna.**', '');
  for (const [k, es] of raggruppa(d.sicureSulNormalizzato, (e) => `${e.regola} · ${e.campo}`)) {
    L.push(`**${k}** — ${es.length}`, '');
    L.push(tabellaMd(['riga', 'prima', 'dopo'], es.slice(0, 10).map((e) => [String(e.riga), corto(e.prima), corto(e.dopo ?? '')])), '');
  }
  return L.join('\n');
}

/** Riassunto per `rapporto-dati.json`. */
function datiCollaudo(d: DettaglioConfronto, secondi: number): Record<string, unknown> {
  const fpPerRegola: Record<string, number> = {};
  for (const f of d.falsiPositiviSicure) fpPerRegola[f.regola] = (fpPerRegola[f.regola] ?? 0) + 1;
  const sicureNorm: Record<string, number> = {};
  for (const e of d.sicureSulNormalizzato) sicureNorm[e.regola] = (sicureNorm[e.regola] ?? 0) + 1;
  return {
    secondi: Number(secondi.toFixed(2)),
    righeGrezzo: d.righeGrezzo,
    righeNormalizzato: d.righeNormalizzato,
    righeAbbinate: d.righeAbbinate,
    righeNonAbbinate: d.righeNonAbbinate,
    nonAbbinate: d.nonAbbinate.map((n) => ({ lato: n.lato, riga: n.riga })),
    ripetute: d.ripetute,
    perCampo: d.perCampo,
    falsiPositiviSicure: { totale: d.falsiPositiviSicure.length, perRegola: fpPerRegola },
    ordine: d.ordine,
    esitiGrezzo: d.esitiGrezzo,
    esitiNormalizzato: d.esitiNormalizzato,
    sicureSulNormalizzato: { totale: d.sicureSulNormalizzato.length, perRegola: sicureNorm },
    regoleSicureControCuratori: d.perRegola,
  };
}

export async function main(argomenti: string[]): Promise<number> {
  const [cartella] = argomenti;
  if (!cartella) {
    console.error('Uso: npm run collaudo -- <cartella Digital Inquisition>');
    return 2;
  }
  const t0 = performance.now();
  const d = await confrontaModenaDettaglio(cartella);
  const secondi = (performance.now() - t0) / 1000;
  await mkdir(resolve('reports'), { recursive: true });
  const percorso = join(resolve('reports'), 'collaudo-report.md');
  await writeFile(percorso, reportCollaudo(d, secondi));
  await aggiornaDati('modena', datiCollaudo(d, secondi));
  console.log(`Righe abbinate ${d.righeAbbinate}, non abbinate ${d.righeNonAbbinate}.`);
  for (const [c, p] of Object.entries(d.perCampo)) {
    if (p.cambiateDaUmano > 0) console.log(`  ${c}: cambiate ${p.cambiateDaUmano}, ritrovate ${p.ritrovate}, discordanti ${p.discordanti}, mancate ${p.mancate}`);
  }
  console.log(`Falsi positivi delle regole sicure: ${d.falsiPositiviSicure.length}.`);
  console.log(`Report: ${percorso}`);
  return 0;
}
