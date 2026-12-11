/**
 * Collaudo sull'intero corpus (solo Node, non fa parte della pagina).
 *
 *   npm run corpus -- <cartella Digital Inquisition>
 *
 * Elabora ogni .xlsx sotto `Tab Completi/` e `Tribunali locali/`, in modalità «correggi», e verifica:
 * nessuna eccezione, nessun foglio Tab che perde righe o colonne (rilettura dello xlsx scritto), idempotenza
 * (secondo passaggio = zero correzioni, sia sulla tabella corretta sia sullo xlsx riletto), tempo totale sotto i 60 s.
 * `ASMo Normalizzato.xlsx` fa da controllo negativo: ogni correzione sicura lì va letta.
 * Scrive `reports/corpus-report.md` e la sezione «corpus» di `reports/rapporto-dati.json`. Codice di uscita 1 se una
 * verifica fallisce.
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join, relative, resolve } from 'node:path';
import ExcelJS from 'exceljs';
import { eccezioniOrdineAttive, elabora, type RisultatoElaborazione } from '../../src/core/motore';
import { ordinaVoci } from '../../src/core/controlli/testo';
import type { Regole } from '../../src/core/regole';
import { caricaRegoleDaCartella } from '../../src/core/regole-node';
import { prevedi } from '../../src/core/previsione';
import { creaIndice } from '../../src/core/riconciliazione';
import { caricaRiferimento, type Riferimento } from '../../src/core/riferimento';
import { archivioPortale } from '../../src/core/segnatura';
import { CAMPI, type EsitoRiga } from '../../src/core/tipi';
import { leggiTabella, scriviRisultato } from '../../src/io/xlsx';
import { aggiornaDati, elencaFile, tabellaMd } from './comune';
import { FILE_NORMALIZZATO } from './collaudo';

export const CARTELLE_CORPUS = ['Tab Completi', 'Tribunali locali'];
const LIMITE_SECONDI = 60;

export type ConteggiEsiti = Record<string, Record<string, number>>;

interface EsitoFoglioCorpus {
  foglio: string;
  generazione: string;
  righe: number;
  colonneNonMappate: string[];
  avvisi: string[];
  esiti: ConteggiEsiti;
  sicure: EsitoRiga[];
  /** Per eccezione d'ordine (`eccezione.<id>`): celle lasciate nell'ordine originale che l'ordine alfabetico avrebbe cambiato. */
  ordineSaltato: Record<string, number>;
  /** Voci (di tutti i tipi) previste come `nuove` rispetto al portale; `null` senza riferimento. */
  nuove: number | null;
}

interface EsitoFileCorpus {
  percorso: string;
  gruppo: string;
  millisecondi: number;
  fogli: EsitoFoglioCorpus[];
  /** Verifiche fallite (vuoto = tutto in ordine). */
  problemi: string[];
  /** Note che non sono errori (es. nessun foglio Tab). */
  note: string[];
}

function conta(esiti: EsitoRiga[]): ConteggiEsiti {
  const out: ConteggiEsiti = {};
  for (const e of esiti) {
    const c = (out[e.regola] ??= {});
    c[e.certezza] = (c[e.certezza] ?? 0) + 1;
  }
  return out;
}

const testo = (v: ExcelJS.CellValue): string => (v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v));

/** Coppie (colonna, numero di valori) del foglio «Colonne non mappate» dello xlsx scritto, per foglio. */
async function leggiNonMappate(xlsx: ArrayBuffer, multi: boolean): Promise<Map<string, number>> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(xlsx);
  const ws = wb.getWorksheet('Colonne non mappate');
  const out = new Map<string, number>();
  if (!ws) return out;
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const off = multi ? 1 : 0;
    const foglio = multi ? testo(row.getCell(1).value) : '';
    const colonna = testo(row.getCell(2 + off).value);
    if (colonna === 'avviso') return;
    const k = `${foglio}\u0000${colonna}`;
    out.set(k, (out.get(k) ?? 0) + 1);
  });
  return out;
}

/** Elabora un file e fa tutte le verifiche; non lancia mai: le eccezioni finiscono in `problemi`. */
export async function collaudaFile(percorso: string, radice: string, regole: Regole, riferimento: Riferimento | null = null): Promise<EsitoFileCorpus> {
  const t0 = performance.now();
  const rel = relative(radice, percorso);
  const esito: EsitoFileCorpus = { percorso: rel, gruppo: rel.split(/[/\\]/)[0] ?? '', millisecondi: 0, fogli: [], problemi: [], note: [] };
  try {
    const dati = await readFile(percorso);
    const nome = basename(percorso);
    const tabelle = await leggiTabella(dati, nome);
    if (tabelle.length === 0) esito.note.push('Nessun foglio Tab (nessuna colonna «Segnatura» nella prima riga): non elaborato.');
    const risultati: RisultatoElaborazione[] = tabelle.map((t) => elabora(t, regole, 'correggi'));
    const indice = riferimento ? creaIndice(riferimento) : null;
    for (const r of risultati) {
      const nuove = riferimento && indice
        ? prevedi(r.tabella.righe, { indice, riferimento, archivio: archivioPortale(nome, regole.archivi), attendibilita: regole.attendibilita }).entita.reduce((n, e) => n + e.classi.nuovo, 0)
        : null;
      esito.fogli.push({
        nuove,
        foglio: r.tabella.nomeFoglio,
        generazione: r.tabella.generazione,
        righe: r.tabella.righe.length,
        colonneNonMappate: r.tabella.extra.map((x) => x.intestazione),
        avvisi: r.tabella.avvisi,
        esiti: conta([...r.applicati, ...r.daDecidere]),
        sicure: r.applicati,
        ordineSaltato: Object.fromEntries(
          eccezioniOrdineAttive(nome, regole).map((e) => {
            const regola = { ...regole.campi[e.campo], ordine: 'alfabetico' as const };
            const n = r.tabella.righe.filter((x) => ordinaVoci(x[e.campo], regola).esiti.length > 0).length;
            return [`eccezione.${e.id}`, n];
          }),
        ),
      });
      // idempotenza sulla tabella corretta
      const secondo = elabora(r.tabella, regole, 'correggi');
      // anche le proposte probabili già applicate non devono riproporre un cambiamento
      const ancora = secondo.daDecidere.filter((x) => x.certezza === 'probabile' && x.dopo !== null && x.dopo !== x.prima);
      if (ancora.length > 0) {
        const e = ancora[0] as EsitoRiga;
        esito.problemi.push(
          `«${r.tabella.nomeFoglio}»: secondo passaggio con ${ancora.length} proposte probabili ancora da applicare (es. riga ${e.riga}, ${e.campo}, ${e.regola}: «${e.prima}» → «${e.dopo}»).`,
        );
      }
      if (secondo.applicati.length > 0) {
        const e = secondo.applicati[0] as EsitoRiga;
        esito.problemi.push(
          `«${r.tabella.nomeFoglio}»: secondo passaggio con ${secondo.applicati.length} correzioni (es. riga ${e.riga}, ${e.campo}, ${e.regola}: «${e.prima}» → «${e.dopo}»).`,
        );
      }
    }
    if (risultati.length === 0) return esito;

    // scrittura e rilettura
    const xlsx = await scriviRisultato(risultati, 'correggi', dati);
    const rilette = await leggiTabella(xlsx, nome);
    const nonMappate = await leggiNonMappate(xlsx, risultati.length > 1);
    risultati.forEach((r, i) => {
      const t = r.tabella;
      const riletta = rilette[i];
      if (!riletta) {
        esito.problemi.push(`«${t.nomeFoglio}»: foglio dati non ritrovato nello xlsx scritto.`);
        return;
      }
      // una riga con valori solo in colonne non mappate resta vuota nel foglio dati (i valori sono in «Colonne non mappate»)
      const conDati = t.righe.filter((x) => CAMPI.some((c) => x[c].trim() !== '')).length;
      if (conDati < t.righe.length) {
        esito.note.push(`«${t.nomeFoglio}»: ${t.righe.length - conDati} righe con valori solo in colonne non mappate (vuote nel foglio dati, valori in «Colonne non mappate»).`);
      }
      if (riletta.righe.length !== conDati) {
        esito.problemi.push(`«${t.nomeFoglio}»: ${conDati} righe con dati elaborate, ${riletta.righe.length} nello xlsx scritto.`);
      } else {
        // anche i valori: ogni cella dei 28 campi dello xlsx riletto è uguale a quella elaborata
        const attese = t.righe.filter((x) => CAMPI.some((c) => x[c].trim() !== ''));
        let diverse = 0;
        let primo = '';
        attese.forEach((x, j) => {
          for (const c of CAMPI) {
            const scritto = riletta.righe[j]?.[c] ?? '';
            if (scritto !== x[c]) {
              diverse++;
              primo ||= `riga ${t.numeriRiga[t.righe.indexOf(x)]}, ${c}: «${x[c].slice(0, 80)}» → «${scritto.slice(0, 80)}»`;
            }
          }
        });
        if (diverse > 0) esito.problemi.push(`«${t.nomeFoglio}»: ${diverse} celle diverse nello xlsx scritto (es. ${primo}).`);
      }
      if (riletta.generazione !== 'nuovo') esito.problemi.push(`«${t.nomeFoglio}»: lo xlsx scritto non è riconosciuto come modello nuovo.`);
      for (const x of t.extra) {
        const attesi = x.valori.filter((v) => v !== '').length;
        const trovati = nonMappate.get(`${risultati.length > 1 ? riletta.nomeFoglio : ''}\u0000${x.intestazione}`) ?? 0;
        if (trovati !== attesi) {
          esito.problemi.push(`«${t.nomeFoglio}»: colonna non mappata «${x.intestazione}» con ${attesi} valori, ${trovati} in «Colonne non mappate».`);
        }
      }
      // idempotenza sullo xlsx riletto
      const terzo = elabora(riletta, regole, 'correggi');
      if (terzo.applicati.length > 0) {
        const e = terzo.applicati[0] as EsitoRiga;
        esito.problemi.push(
          `«${t.nomeFoglio}»: rielaborando lo xlsx scritto ${terzo.applicati.length} correzioni (es. riga ${e.riga}, ${e.campo}, ${e.regola}: «${e.prima}» → «${e.dopo}»).`,
        );
      }
    });
  } catch (e) {
    esito.problemi.push(`Eccezione: ${(e as Error).stack ?? String(e)}`);
  } finally {
    esito.millisecondi = performance.now() - t0;
  }
  return esito;
}

interface CollaudoCorpus {
  file: EsitoFileCorpus[];
  secondi: number;
  problemi: number;
}

/** Tutti gli xlsx sotto le cartelle del corpus (`CARTELLE_CORPUS`), senza i file temporanei di Excel («~$…»). */
async function tuttiGliXlsx(radice: string): Promise<string[]> {
  const out: string[] = [];
  for (const c of CARTELLE_CORPUS) out.push(...(await elencaFile(join(radice, c), (n) => /\.xlsx$/i.test(n) && !n.startsWith('~$'))));
  return out;
}

/**
 * I file del corpus, ciascuno una volta sola: alcuni stanno in entrambe le cartelle con lo stesso contenuto
 * (stessa impronta SHA-1) e contarli due volte gonfierebbe righe e interventi. Tiene il primo percorso, in ordine di cartella.
 */
export async function fileDelCorpus(radice: string): Promise<string[]> {
  return (await dividiDuplicati(radice)).unici;
}

/** I percorsi scartati perché copia esatta di un file già elencato. */
async function duplicatiDelCorpus(radice: string): Promise<string[]> {
  return (await dividiDuplicati(radice)).scartati;
}

async function dividiDuplicati(radice: string): Promise<{ unici: string[]; scartati: string[] }> {
  const viste = new Set<string>();
  const unici: string[] = [];
  const scartati: string[] = [];
  for (const p of await tuttiGliXlsx(radice)) {
    const impronta = createHash('sha1').update(await readFile(p)).digest('hex');
    if (viste.has(impronta)) scartati.push(p);
    else { viste.add(impronta); unici.push(p); }
  }
  return { unici, scartati };
}

export async function collaudaCorpus(radice: string, regole: Regole, riferimento: Riferimento | null = null): Promise<CollaudoCorpus> {
  const t0 = performance.now();
  const file: EsitoFileCorpus[] = [];
  for (const p of await fileDelCorpus(radice)) file.push(await collaudaFile(p, radice, regole, riferimento));
  const secondi = (performance.now() - t0) / 1000;
  return { file, secondi, problemi: file.reduce((s, f) => s + f.problemi.length, 0) + (secondi > LIMITE_SECONDI ? 1 : 0) };
}

/* ---------- report ---------- */

const corto = (s: string, n = 140) => {
  const t = s.replace(/\n/g, '⏎');
  return t.length > n ? `${t.slice(0, n)}…` : t;
};

function somma(dest: ConteggiEsiti, src: ConteggiEsiti): void {
  for (const [r, c] of Object.entries(src)) {
    const d = (dest[r] ??= {});
    for (const [k, n] of Object.entries(c)) d[k] = (d[k] ?? 0) + n;
  }
}

const totale = (c: Record<string, number>) => Object.values(c).reduce((s, n) => s + n, 0);
const certezze = (c: Record<string, number> = {}) => ['sicura', 'probabile', 'dubbia'].map((k) => String(c[k] ?? 0));

/** Esempi di correzioni sicure per regola (fino a `n`), tolte le ripetizioni identiche. */
function esempi(sicure: { file: string; e: EsitoRiga }[], n: number): Map<string, { file: string; e: EsitoRiga }[]> {
  const m = new Map<string, { file: string; e: EsitoRiga }[]>();
  const viste = new Set<string>();
  for (const x of sicure) {
    const k = `${x.e.regola} · ${x.e.campo}`;
    const id = `${k}\u0000${x.e.prima}\u0000${x.e.dopo}`;
    const lista = m.get(k) ?? [];
    m.set(k, lista);
    if (viste.has(id) || lista.length >= n) continue;
    viste.add(id);
    lista.push(x);
  }
  return m;
}

/** Le copie di «ASMo Normalizzato» (attuale e precedenti) sono controlli, non dati da correggere. */
export const copiaNormalizzata = (p: string) => basename(p).startsWith('ASMo Normalizzato');

function reportCorpus(c: CollaudoCorpus): string {
  const L: string[] = [];
  const fogli = c.file.flatMap((f) => f.fogli.map((s) => ({ f, s })));
  const righe = fogli.reduce((n, x) => n + x.s.righe, 0);
  L.push('# Collaudo sull’intero corpus', '');
  L.push(`File: **${c.file.length}**; fogli Tab: **${fogli.length}**; righe reali: **${righe}**; tempo totale: **${c.secondi.toFixed(1)} s** (limite ${LIMITE_SECONDI} s).`, '');
  L.push(`Verifiche: ${c.problemi === 0 ? '**tutte superate**' : `**${c.problemi} problemi**`} (nessuna eccezione; righe e colonne non mappate conservate nello xlsx scritto; idempotenza sulla tabella corretta e sullo xlsx riletto; tempo).`, '');

  const conProblemi = c.file.filter((f) => f.problemi.length > 0);
  if (conProblemi.length || c.secondi > LIMITE_SECONDI) {
    L.push('## Problemi', '');
    if (c.secondi > LIMITE_SECONDI) L.push(`- Tempo totale ${c.secondi.toFixed(1)} s oltre il limite.`);
    for (const f of conProblemi) for (const p of f.problemi) L.push(`- \`${f.percorso}\`: ${corto(p, 600)}`);
    L.push('');
  }

  L.push('## Per file e foglio', '');
  L.push(
    tabellaMd(
      ['file', 'foglio', 'generazione', 'righe', 'sicure', 'probabili', 'dubbie', 'nuove', 'ms', 'note'],
      c.file.flatMap((f) => {
        if (f.fogli.length === 0) return [[f.percorso, '—', '—', '0', '0', '0', '0', '—', f.millisecondi.toFixed(0), [...f.note, ...f.problemi].map((x) => corto(x, 200)).join(' ')]];
        return f.fogli.map((s) => {
          const t: Record<string, number> = {};
          for (const x of Object.values(s.esiti)) for (const [k, n] of Object.entries(x)) t[k] = (t[k] ?? 0) + n;
          return [f.percorso, s.foglio, s.generazione, String(s.righe), ...certezze(t), s.nuove === null ? '—' : String(s.nuove), f.millisecondi.toFixed(0), [...s.avvisi, ...f.note, ...f.problemi].map((x) => corto(x, 200)).join(' ')];
        });
      }),
    ),
    '',
  );

  L.push('## Esiti per regola e certezza, per file', '');
  for (const f of c.file) {
    for (const s of f.fogli) {
      L.push(`**${f.percorso}** — ${s.foglio} (${s.righe} righe)`, '');
      L.push(
        tabellaMd(
          ['regola', 'sicura', 'probabile', 'dubbia'],
          Object.entries(s.esiti)
            .sort((p, q) => totale(q[1]) - totale(p[1]) || p[0].localeCompare(q[0]))
            .map(([r, x]) => [r, ...certezze(x)]),
        ),
        '',
      );
    }
  }

  L.push('## Regole più frequenti per gruppo', '');
  const gruppi = [...new Set(c.file.map((f) => f.gruppo))];
  for (const g of gruppi) {
    const tot: ConteggiEsiti = {};
    for (const f of c.file.filter((x) => x.gruppo === g && !copiaNormalizzata(x.percorso))) for (const s of f.fogli) somma(tot, s.esiti);
    L.push(`**${g}**${g === 'Tab Completi' ? ' (senza le tre copie di «ASMo Normalizzato», che sono controlli)' : ''}`, '');
    L.push(
      tabellaMd(
        ['regola', 'totale', 'sicura', 'probabile', 'dubbia'],
        Object.entries(tot)
          .sort((p, q) => totale(q[1]) - totale(p[1]))
          .slice(0, 12)
          .map(([r, x]) => [r, String(totale(x)), ...certezze(x)]),
      ),
      '',
    );
  }

  L.push('## Eccezioni d’ordine', '');
  const saltati = c.file.flatMap((f) => f.fogli.flatMap((s) => Object.entries(s.ordineSaltato).map(([id, n]) => [f.percorso, s.foglio, id, String(n)])));
  if (saltati.length === 0) L.push('Nessuna eccezione d’ordine in uso.', '');
  else L.push('Celle lasciate nell’ordine originale perché un’eccezione spegne l’ordine alfabetico (l’ordine alfabetico le avrebbe cambiate):', '', tabellaMd(['file', 'foglio', 'eccezione', 'celle'], saltati), '');

  L.push('## Controllo negativo: correzioni sicure su `ASMo Normalizzato.xlsx`', '');
  const controllo = c.file.find((f) => basename(f.percorso) === FILE_NORMALIZZATO);
  const sicureControllo = (controllo?.fogli ?? []).flatMap((s) => s.sicure);
  L.push(`Correzioni sicure: **${sicureControllo.length}** (ogni cella è elencata qui sotto e va letta).`, '');
  if (sicureControllo.length) {
    L.push(tabellaMd(['riga', 'campo', 'regola', 'prima', 'dopo'], sicureControllo.map((e) => [String(e.riga), e.campo, e.regola, corto(e.prima), corto(e.dopo ?? '')])), '');
  }

  L.push('## Correzioni sicure nel corpus: esempi per regola (fino a 10, senza ripetizioni)', '');
  const tutte = c.file.flatMap((f) => f.fogli.flatMap((s) => s.sicure.map((e) => ({ file: f.percorso, e }))));
  const perRegola = new Map<string, number>();
  for (const x of tutte) perRegola.set(`${x.e.regola} · ${x.e.campo}`, (perRegola.get(`${x.e.regola} · ${x.e.campo}`) ?? 0) + 1);
  for (const [k, xs] of [...esempi(tutte, 10)].sort((p, q) => (perRegola.get(q[0]) ?? 0) - (perRegola.get(p[0]) ?? 0))) {
    L.push(`**${k}** — ${perRegola.get(k)}`, '');
    L.push(tabellaMd(['file', 'riga', 'prima', 'dopo'], xs.map((x) => [x.file, String(x.e.riga), corto(x.e.prima), corto(x.e.dopo ?? '')])), '');
  }
  return L.join('\n');
}

function datiCorpus(c: CollaudoCorpus): Record<string, unknown> {
  const tot: ConteggiEsiti = {};
  const perGruppo: Record<string, ConteggiEsiti> = {};
  const generazioni: Record<string, number> = {};
  for (const f of c.file) {
    for (const s of f.fogli) {
      somma(tot, s.esiti);
      somma((perGruppo[f.gruppo] ??= {}), s.esiti);
      generazioni[s.generazione] = (generazioni[s.generazione] ?? 0) + 1;
    }
  }
  const controllo = c.file.find((f) => basename(f.percorso) === FILE_NORMALIZZATO);
  const sicureControllo: Record<string, number> = {};
  for (const s of controllo?.fogli ?? []) for (const e of s.sicure) sicureControllo[e.regola] = (sicureControllo[e.regola] ?? 0) + 1;
  return {
    secondi: Number(c.secondi.toFixed(2)),
    limiteSecondi: LIMITE_SECONDI,
    file: c.file.length,
    fileSenzaFogliTab: c.file.filter((f) => f.fogli.length === 0).map((f) => f.percorso),
    fogli: c.file.reduce((n, f) => n + f.fogli.length, 0),
    righe: c.file.reduce((n, f) => n + f.fogli.reduce((m, s) => m + s.righe, 0), 0),
    generazioni,
    problemi: c.problemi,
    idempotenza: c.file.every((f) => !f.problemi.some((p) => /passaggio|rielaborando/.test(p))),
    esitiTotali: tot,
    esitiPerGruppo: perGruppo,
    controlloNegativo: { sicure: Object.values(sicureControllo).reduce((s, n) => s + n, 0), perRegola: sicureControllo },
    perFile: c.file.map((f) => ({
      percorso: f.percorso,
      millisecondi: Math.round(f.millisecondi),
      problemi: f.problemi.length,
      fogli: f.fogli.map((s) => ({ foglio: s.foglio, generazione: s.generazione, righe: s.righe, esiti: s.esiti, ordineSaltato: s.ordineSaltato, nuove: s.nuove })),
    })),
  };
}

export async function main(argomenti: string[]): Promise<number> {
  const [radice] = argomenti;
  if (!radice) {
    console.error('Uso: npm run corpus -- <cartella Digital Inquisition>');
    return 2;
  }
  const regole = await caricaRegoleDaCartella(resolve('regole'));
  let riferimento: Riferimento | null = null;
  try {
    riferimento = caricaRiferimento(await readFile(resolve('anagrafe', 'portale.json'), 'utf8'));
  } catch {
    console.warn('anagrafe/portale.json non c’è o non si legge: la colonna «nuove» resta vuota (npm run riferimento).');
  }
  const c = await collaudaCorpus(resolve(radice), regole, riferimento);
  await mkdir(resolve('reports'), { recursive: true });
  const percorso = join(resolve('reports'), 'corpus-report.md');
  await writeFile(percorso, reportCorpus(c));
  await aggiornaDati('corpus', { ...datiCorpus(c), duplicatiScartati: (await duplicatiDelCorpus(resolve(radice))).length });
  const righe = c.file.reduce((n, f) => n + f.fogli.reduce((m, s) => m + s.righe, 0), 0);
  console.log(`${c.file.length} file, ${righe} righe, ${c.secondi.toFixed(1)} s.`);
  for (const f of c.file) for (const p of f.problemi) console.error(`PROBLEMA ${f.percorso}: ${p.split('\n')[0]}`);
  if (c.secondi > LIMITE_SECONDI) console.error(`PROBLEMA: tempo ${c.secondi.toFixed(1)} s oltre ${LIMITE_SECONDI} s.`);
  console.log(c.problemi === 0 ? 'Verifiche superate.' : `${c.problemi} problemi.`);
  console.log(`Report: ${percorso}`);
  return c.problemi === 0 ? 0 : 1;
}
