/**
 * Misure del corpus per il rapporto finale (solo Node, non fa parte della pagina).
 *
 *   npm run misure -- <cartella Digital Inquisition>
 *
 * Elabora in modalità «correggi» gli stessi file di `npm run corpus` (cartelle `CARTELLE_CORPUS`) e conta gli esiti;
 * prende falsi positivi e concordanza dal confronto su Modena del collaudo (`confrontaModenaDettaglio`), così le cifre
 * coincidono con quelle di `npm run collaudo`. Scrive la sezione «misure» di `reports/rapporto-dati.json` lasciando
 * le altre sezioni come sono.
 *
 * Definizioni:
 * - un esito è una correzione (`sicura`), una proposta (`probabile`) o una segnalazione (`dubbia`) su una cella;
 *   una cella può averne più d'uno;
 * - `celleControllate`: celle non vuote dei 28 campi (quelle che i controlli esaminano davvero);
 * - `celle`: celle distinte (riga e campo) con almeno un esito di quel livello;
 * - `quote`: percentuale di ciascun livello sul totale degli esiti, con un decimale;
 * - `senzaControlli`: gli stessi conteggi senza le copie di «ASMo Normalizzato», che sono già normalizzate a mano
 *   e servono da controllo, non sono dati da correggere.
 */
import { readFile } from 'node:fs/promises';
import { basename, relative, resolve } from 'node:path';
import { elabora } from '../../src/core/motore';
import type { Regole } from '../../src/core/regole';
import { caricaRegoleDaCartella } from '../../src/core/regole-node';
import { CAMPI, type Campo, type Certezza, type EsitoRiga } from '../../src/core/tipi';
import { leggiTabella } from '../../src/io/xlsx';
import { confrontaModenaDettaglio } from './collaudo';
import { aggiornaDati } from './comune';
import { copiaNormalizzata, fileDelCorpus } from './corpus';

interface Sintesi {
  file: number;
  righe: number;
  celleControllate: number;
  sicure: number;
  probabili: number;
  dubbie: number;
  celle: { conSicure: number; conProbabili: number; conDubbie: number };
  quote: { sicure: number; probabili: number; dubbie: number };
  perRegola: PerRegola;
}

type PerRegola = Record<string, { sicura: number; probabile: number; dubbia: number }>;

export interface Misure {
  file: number;
  fogli: number;
  righe: number;
  celleControllate: number;
  sicure: number;
  probabili: number;
  dubbie: number;
  perRegola: PerRegola;
  perCampo: Record<Campo, number>;
  perFile: { nome: string; righe: number; sicure: number; probabili: number; dubbie: number }[];
  falsiPositiviSicure: number;
  concordanzaModena: { ritrovate: number; discordanti: number; mancate: number };
  /** Celle distinte con almeno un esito di quel livello. */
  celle: { conSicure: number; conProbabili: number; conDubbie: number };
  /** Percentuale di ciascun livello sul totale degli esiti (un decimale). */
  quote: { sicure: number; probabili: number; dubbie: number };
  /** Gli stessi conteggi senza le copie di «ASMo Normalizzato» (controlli). */
  senzaControlli: Sintesi;
  /** Dimensioni delle regole in uso (campi del modello, termini del soggettario, forme dei luoghi, eccezioni, decisioni). */
  riferimenti: { campi: number; terminiSoggettario: number; formeLuoghi: number; eccezioni: number; eccezioniOrdine: number; decisioni: number };
  secondi: number;
}

const percento = (n: number, totale: number) => (totale === 0 ? 0 : Math.round((n / totale) * 1000) / 10);

interface PerFile {
  nome: string;
  righe: number;
  celleControllate: number;
  conta: Record<Certezza, number>;
  celle: Record<Certezza, number>;
  perRegola: PerRegola;
}

/** Celle distinte (riga e campo) per livello di certezza. */
function celleDistinte(esiti: EsitoRiga[]): Record<Certezza, number> {
  const insiemi: Record<Certezza, Set<string>> = { sicura: new Set(), probabile: new Set(), dubbia: new Set() };
  for (const e of esiti) insiemi[e.certezza].add(`${e.riga}\u0000${e.campo}`);
  return { sicura: insiemi.sicura.size, probabile: insiemi.probabile.size, dubbia: insiemi.dubbia.size };
}

function sintesi(fs: PerFile[]): Sintesi {
  const s = (f: (x: PerFile) => number) => fs.reduce((n, x) => n + f(x), 0);
  const [sicure, probabili, dubbie] = [s((x) => x.conta.sicura), s((x) => x.conta.probabile), s((x) => x.conta.dubbia)];
  const totale = sicure + probabili + dubbie;
  return {
    file: fs.length,
    righe: s((x) => x.righe),
    celleControllate: s((x) => x.celleControllate),
    sicure,
    probabili,
    dubbie,
    celle: { conSicure: s((x) => x.celle.sicura), conProbabili: s((x) => x.celle.probabile), conDubbie: s((x) => x.celle.dubbia) },
    quote: { sicure: percento(sicure, totale), probabili: percento(probabili, totale), dubbie: percento(dubbie, totale) },
    perRegola: sommaRegole(fs.map((x) => x.perRegola)),
  };
}

/** Somma dei conteggi per regola, in ordine alfabetico della regola. */
function sommaRegole(parti: PerRegola[]): PerRegola {
  const out: PerRegola = {};
  for (const p of parti) {
    for (const [regola, c] of Object.entries(p)) {
      const d = (out[regola] ??= { sicura: 0, probabile: 0, dubbia: 0 });
      d.sicura += c.sicura;
      d.probabile += c.probabile;
      d.dubbia += c.dubbia;
    }
  }
  return Object.fromEntries(Object.entries(out).sort((a, b) => a[0].localeCompare(b[0])));
}

export async function misura(percorsoCorpus: string, regole?: Regole): Promise<Misure> {
  const t0 = performance.now();
  const r = regole ?? (await caricaRegoleDaCartella(resolve('regole')));
  const radice = resolve(percorsoCorpus);
  let fogli = 0;
  const perCampo = Object.fromEntries(CAMPI.map((c) => [c, 0])) as Record<Campo, number>;
  const perFile: PerFile[] = [];

  for (const percorso of await fileDelCorpus(radice)) {
    const tabelle = await leggiTabella(await readFile(percorso), basename(percorso));
    const f: PerFile = { nome: relative(radice, percorso), righe: 0, celleControllate: 0, conta: { sicura: 0, probabile: 0, dubbia: 0 }, celle: { sicura: 0, probabile: 0, dubbia: 0 }, perRegola: {} };
    for (const t of tabelle) {
      fogli++;
      f.righe += t.righe.length;
      for (const riga of t.righe) f.celleControllate += CAMPI.filter((c) => riga[c].trim() !== '').length;
      const ris = elabora(t, r, 'correggi');
      const esiti = [...ris.applicati, ...ris.daDecidere];
      for (const e of esiti) {
        f.conta[e.certezza]++;
        perCampo[e.campo]++;
        (f.perRegola[e.regola] ??= { sicura: 0, probabile: 0, dubbia: 0 })[e.certezza]++;
      }
      const c = celleDistinte(esiti);
      for (const k of ['sicura', 'probabile', 'dubbia'] as const) f.celle[k] += c[k];
    }
    perFile.push(f);
  }

  const modena = await confrontaModenaDettaglio(radice, r);
  const concordanzaModena = { ritrovate: 0, discordanti: 0, mancate: 0 };
  for (const p of Object.values(modena.perCampo)) {
    concordanzaModena.ritrovate += p.ritrovate;
    concordanzaModena.discordanti += p.discordanti;
    concordanzaModena.mancate += p.mancate;
  }

  const tutto = sintesi(perFile);
  return {
    file: tutto.file,
    fogli,
    righe: tutto.righe,
    celleControllate: tutto.celleControllate,
    sicure: tutto.sicure,
    probabili: tutto.probabili,
    dubbie: tutto.dubbie,
    perRegola: tutto.perRegola,
    perCampo,
    perFile: perFile.map((f) => ({ nome: f.nome, righe: f.righe, sicure: f.conta.sicura, probabili: f.conta.probabile, dubbie: f.conta.dubbia })),
    falsiPositiviSicure: modena.falsiPositiviSicure.length,
    concordanzaModena,
    celle: tutto.celle,
    quote: tutto.quote,
    senzaControlli: sintesi(perFile.filter((f) => !copiaNormalizzata(f.nome))),
    riferimenti: {
      campi: CAMPI.length,
      terminiSoggettario: r.vocabolari['soggettario']?.length ?? 0,
      formeLuoghi: Object.keys(r.luoghi).length,
      eccezioni: r.eccezioni.length,
      eccezioniOrdine: r.eccezioniOrdine.length,
      decisioni: Object.values(r.decisioni).reduce((n, d) => n + Object.keys(d).length, 0),
    },
    secondi: Number(((performance.now() - t0) / 1000).toFixed(2)),
  };
}

export async function main(argomenti: string[]): Promise<number> {
  const [radice] = argomenti;
  if (!radice) {
    console.error('Uso: npm run misure -- <cartella Digital Inquisition>');
    return 2;
  }
  const m = await misura(radice);
  await aggiornaDati('misure', m);
  console.log(`${m.file} file, ${m.fogli} fogli, ${m.righe} righe, ${m.celleControllate} celle controllate.`);
  console.log(`Esiti: ${m.sicure} sicure, ${m.probabili} probabili, ${m.dubbie} dubbie (${m.secondi} s).`);
  console.log(`Modena: ritrovate ${m.concordanzaModena.ritrovate}, discordanti ${m.concordanzaModena.discordanti}, mancate ${m.concordanzaModena.mancate}; falsi positivi ${m.falsiPositiviSicure}.`);
  console.log('Scritto: reports/rapporto-dati.json (sezione «misure»).');
  return 0;
}
