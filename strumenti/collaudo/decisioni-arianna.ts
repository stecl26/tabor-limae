/**
 * Foglio delle decisioni editoriali per chi inserisce i dati su Arianna (solo Node, non fa parte della pagina).
 *   npm run decisioni-arianna -- genera [decisioni-arianna.xlsx]
 *   npm run decisioni-arianna -- importa <decisioni-arianna.xlsx>
 * `genera` scrive un foglio con una riga per decisione (esempio vero del corpus, cosa succede oggi, raccomandazione, effetto) e una
 * colonna «Risposta» (Conferma / Cambia / Altro) con una nota. `importa` legge le risposte e aggiorna `regole/decisioni.yaml`
 * (decisioni a valore) e `regole/politiche.yaml` (interruttori). Una riga senza risposta non cambia niente.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import ExcelJS from 'exceljs';
import { parse, stringify } from 'yaml';
import { LUOGHI_RELIGIOSI } from '../../src/core/controlli/persona';

export type Risposta = 'Conferma' | 'Cambia' | 'Altro';
interface RigaRisposta { id: string; risposta: Risposta | ''; nota: string }
export interface Esito { decisioni: Record<string, Record<string, string>>; politiche: Record<string, unknown>; avvisi: string[] }

interface Decisione {
  id: string;
  titolo: string;
  /** Esempio vero dal corpus. */
  esempio: string;
  /** Quanti casi nel corpus (testo libero). */
  casi: string;
  oggi: string;
  raccomandazione: string;
  /** Che cosa cambia se si risponde «Cambia». */
  effetto: string;
  /** Come compilare la nota quando si risponde «Cambia». */
  nota: string;
  /** Applica la risposta; ritorna un avviso se la nota non basta. */
  applica(r: RigaRisposta, e: Esito): string | null;
}

const elencoDa = (nota: string) => nota.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);

/** Registra una risposta che il motore non applica ancora. */
const registra = (r: RigaRisposta, e: Esito) => {
  const reg = (e.politiche['registrate'] ??= {}) as Record<string, string>;
  reg[r.id] = r.nota !== '' ? `${r.risposta}: ${r.nota}` : r.risposta;
  return null;
};

export const DECISIONI: Decisione[] = [
  {
    id: 'nome-luogo',
    titolo: 'Patronimici e «Nome + particella + luogo»',
    esempio: 'Andrea di Domenico  →  Domenico, Andrea di',
    casi: 'Tutto il corpus (riscrittura già fatta dai curatori di Modena allo stesso modo)',
    oggi: 'Solo proposto, da confermare (dal 7/12): il portale ha già circa 446 persone nella forma «Nome da Luogo» e riscriverle creerebbe entità nuove.',
    raccomandazione: 'Conferma: lasciare solo proposto, finché non si sa se il portale può unire le forme.',
    effetto: 'Se cambi, le riscritture tornano automatiche (correzione sicura).',
    nota: 'Nessuna nota necessaria.',
    applica(r, e) {
      if (r.risposta === 'Cambia') e.politiche['nomeLuogo'] = 'sicura';
      return null;
    },
  },
  {
    id: 'religiosi-aggiungere',
    titolo: 'Nomi di religione con un santo: da aggiungere all\'elenco',
    esempio: 'Geminiano da San Giuseppe  (oggi «San Giuseppe» è trattato come un luogo)',
    casi: 'San Giuseppe, San Bartolomeo, San Marco e simili',
    oggi: 'Riscritto da solo se il santo è nella lista dei luoghi. La Guida vuole i nomi di religione così come sono.',
    raccomandazione: 'Cambia: scrivi nella nota le forme da trattare come nome di religione (separate da virgola).',
    effetto: 'Quei nomi diventano proposte, non riscritture.',
    nota: 'Elenco, per esempio: San Giuseppe, San Bartolomeo, San Marco',
    applica(r, e) {
      if (r.risposta !== 'Cambia') return null;
      const aggiunte = elencoDa(r.nota);
      if (aggiunte.length === 0) return 'Hai risposto «Cambia» ma la nota con l\'elenco è vuota: nessuna modifica.';
      const att = Array.isArray(e.politiche['luoghiReligiosi']) ? (e.politiche['luoghiReligiosi'] as string[]) : [...LUOGHI_RELIGIOSI];
      e.politiche['luoghiReligiosi'] = [...new Set([...att, ...aggiunte])];
      return null;
    },
  },
  {
    id: 'religiosi-togliere',
    titolo: 'Elenco dei nomi religiosi: voci da togliere',
    esempio: `Oggi l'elenco è: ${[...LUOGHI_RELIGIOSI].join(', ')}`,
    casi: 'Elenco scritto durante lo sviluppo, non dal progetto',
    oggi: 'Con questi «luoghi» la riscrittura è solo proposta.',
    raccomandazione: 'Conferma, dopo aver fatto rileggere l\'elenco a chi conosce gli ordini religiosi del corpus. Se qualcuno non è un nome di religione, rispondi «Cambia» e scrivilo nella nota.',
    effetto: 'Le voci tolte tornano a essere riscritte da sole.',
    nota: 'Voci da togliere, separate da virgola.',
    applica(r, e) {
      if (r.risposta !== 'Cambia') return null;
      const via = new Set(elencoDa(r.nota));
      if (via.size === 0) return 'Hai risposto «Cambia» ma la nota con l\'elenco è vuota: nessuna modifica.';
      const att = Array.isArray(e.politiche['luoghiReligiosi']) ? (e.politiche['luoghiReligiosi'] as string[]) : [...LUOGHI_RELIGIOSI];
      e.politiche['luoghiReligiosi'] = att.filter((x) => !via.has(x));
      return null;
    },
  },
  {
    id: 'titolo-dopo-particella',
    titolo: 'Titolo dopo la particella',
    esempio: 'Lucia di Giovanni Maestro Lorenzo',
    casi: 'Pochi casi',
    oggi: 'Solo proposta: «Maestro» può essere un titolo o parte del nome.',
    raccomandazione: 'Conferma: lasciare come proposta.',
    effetto: 'Nessun cambiamento.',
    nota: 'Se cambi, spiega come vanno trattati.',
    applica: registra,
  },
  {
    id: 'persone-in-disordine',
    titolo: 'Persone in disordine, senza ruoli',
    esempio: 'Archivi di Trinity, Torino, Savona, Bologna (AGABo), Venezia (Patriarcato)',
    casi: 'Celle con più persone nello stesso campo',
    oggi: 'Ordinate alfabeticamente. Forse l\'ordine è quello di comparsa nel documento: i dati non mostrano un criterio.',
    raccomandazione: 'Conferma: ordinare, salvo che i curatori di quegli archivi sappiano che l\'ordine conta.',
    effetto: 'Se cambi, serve un\'eccezione per archivio: scrivi nella nota quali.',
    nota: 'Archivi in cui l\'ordine conta.',
    applica: registra,
  },
  {
    id: 'teresiana',
    titolo: 'Eccezione della Teresiana (persone ordinate per ruolo)',
    esempio: 'Autore | Editore/stampatore | Possessore | Censore, nell\'ordine del ruolo',
    casi: '338 celle (Teresiana - Comunità Ebraica)',
    oggi: 'L\'ordine originale è conservato.',
    raccomandazione: 'Conferma: l\'ordine per ruolo è informazione.',
    effetto: 'Se cambi, le persone sono ordinate alfabeticamente e l\'autore non è più il primo della cella.',
    nota: 'Nessuna nota necessaria.',
    applica(r, e) {
      if (r.risposta === 'Cambia') e.politiche['eccezioniOrdineSpente'] = ['teresiana-persone-per-ruolo'];
      return null;
    },
  },
  {
    id: 'forme-locali',
    titolo: 'Forme locali dei luoghi',
    esempio: 'Anversa  →  Antwerpen (Anversa)',
    casi: 'Molti luoghi esteri',
    oggi: 'Non incluse: vale la forma italiana, tranne i 23 toponimi già nella forma «Locale (Italiano)».',
    raccomandazione: 'Decidere una regola per tutto il portale prima di includerle.',
    effetto: 'Se si adottano le forme locali, molti luoghi verrebbero riscritti.',
    nota: 'Scrivi la regola scelta (per esempio: sempre «Locale (Italiano)»).',
    applica: registra,
  },
  {
    id: 'unita-archivistiche',
    titolo: '«Unità archivistiche» come tipologia documentaria',
    esempio: 'Unità archivistiche  →  Atti',
    casi: 'A Modena i curatori l\'hanno ricondotta ad «Atti» in tutte le 5.250 righe',
    oggi: 'Segnalata, non corretta: non è nel vocabolario della Guida.',
    raccomandazione: 'Conferma: «Unità archivistiche» diventa «Atti», se vale per ogni archivio.',
    effetto: 'Le segnalazioni diventano correzioni sicure.',
    nota: 'Se cambi, scrivi la tipologia al posto di «Atti».',
    applica(r, e) {
      const valore = r.risposta === 'Cambia' ? r.nota : r.risposta === 'Conferma' ? 'Atti' : '';
      if (valore === '') return r.risposta === 'Cambia' ? 'Hai risposto «Cambia» ma non hai scritto il valore: nessuna modifica.' : null;
      ((e.decisioni['tipologiaDocumentaria'] ??= {}))['Unità archivistiche'] = valore;
      return null;
    },
  },
  {
    id: 'busta-cartaceo',
    titolo: 'Busta + «cartaceo»',
    esempio: 'Supporto «cartaceo» in una scheda che è una busta  →  «cartacea»',
    casi: '18 casi',
    oggi: 'Corretta da sola come «probabile» (busta → «cartacea»), con il messaggio sulla concordanza.',
    raccomandazione: 'Conferma: correggere in «cartacea» quando la tipologia è femminile.',
    effetto: 'Se cambi, la risposta resta registrata: il motore non ha un interruttore per spegnere la concordanza.',
    nota: 'Se cambi, spiega.',
    applica: registra,
  },
  {
    id: 'paris',
    titolo: 'Parigi: «Paris» o «Paris (Parigi)»',
    esempio: 'Paris  e  Paris (Parigi)  sono oggi entrambe accettate',
    casi: 'Compaiono nel corpus nelle due forme',
    oggi: 'Nessuna segnalazione per nessuna delle due.',
    raccomandazione: 'Conferma: «Paris» diventa «Paris (Parigi)», come gli altri 22 toponimi esteri.',
    effetto: 'Se cambi, scrivi la forma unica scelta (anche «Paris» o «Parigi»).',
    nota: 'Se cambi, la forma da usare per tutte le citazioni.',
    applica(r, e) {
      const valore = r.risposta === 'Cambia' ? r.nota : r.risposta === 'Conferma' ? 'Paris (Parigi)' : '';
      if (valore === '') return r.risposta === 'Cambia' ? 'Hai risposto «Cambia» ma non hai scritto la forma: nessuna modifica.' : null;
      const m = (e.decisioni['luoghiCitati'] ??= {});
      for (const k of ['Paris', 'Parigi', 'Paris (Parigi)']) if (k !== valore) m[k] = valore;
      return null;
    },
  },
];

const RISPOSTE: Risposta[] = ['Conferma', 'Cambia', 'Altro'];

/** Le risposte diventano decisioni a valore e interruttori; `esistenti` sono i file di oggi. Una riga vuota non cambia niente. */
export function applicaRisposte(righe: RigaRisposta[], esistenti: { decisioni?: Record<string, Record<string, string>>; politiche?: Record<string, unknown> } = {}): Esito {
  const e: Esito = {
    decisioni: structuredClone(esistenti.decisioni ?? {}),
    politiche: structuredClone(esistenti.politiche ?? {}),
    avvisi: [],
  };
  for (const r of righe) {
    const d = DECISIONI.find((x) => x.id === r.id);
    if (!d) { e.avvisi.push(`Riga «${r.id}»: decisione sconosciuta, ignorata.`); continue; }
    if (r.risposta === '') continue;
    if (!RISPOSTE.includes(r.risposta)) { e.avvisi.push(`«${d.titolo}»: risposta «${r.risposta}» non valida (Conferma, Cambia, Altro): ignorata.`); continue; }
    if (r.risposta === 'Altro') {
      if (r.nota === '') { e.avvisi.push(`«${d.titolo}»: risposta «Altro» senza nota: ignorata.`); continue; }
      (((e.politiche['registrate'] ??= {}) as Record<string, string>))[d.id] = `Altro: ${r.nota}`;
      continue;
    }
    const a = d.applica(r, e);
    if (a) e.avvisi.push(`«${d.titolo}»: ${a}`);
  }
  return e;
}

const COLONNE = ['Decisione', 'Esempio dal corpus', 'Quanti casi', 'Cosa succede oggi', 'Raccomandazione', 'Se cambi', 'Risposta', 'Nota o valore'] as const;

export async function generaFoglio(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Decisioni');
  ws.addRow(['id', ...COLONNE]);
  const larghezze = [18, 34, 40, 26, 40, 40, 36, 14, 40];
  larghezze.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  ws.getRow(1).font = { bold: true };
  ws.getColumn(1).hidden = true;
  ws.views = [{ state: 'frozen', ySplit: 1, xSplit: 2 }];
  DECISIONI.forEach((d, i) => {
    const riga = ws.addRow([d.id, d.titolo, d.esempio, d.casi, d.oggi, d.raccomandazione, `${d.effetto} ${d.nota}`.trim(), '', '']);
    riga.alignment = { vertical: 'top', wrapText: true };
    riga.height = 78;
    ws.getCell(i + 2, 8).dataValidation = { type: 'list', allowBlank: true, formulae: ['"Conferma,Cambia,Altro"'] };
    ws.getCell(i + 2, 8).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF2CC' } };
    ws.getCell(i + 2, 9).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF2CC' } };
  });
  const guida = wb.addWorksheet('Come rispondere');
  [
    'Per ogni riga scegli nella colonna «Risposta»: Conferma (va bene la raccomandazione), Cambia (scrivi nella colonna «Nota o valore» ciò che serve) oppure Altro (spiega nella nota).',
    'Una riga senza risposta non cambia niente: lo strumento continua a comportarsi come oggi.',
    'Gli esempi sono casi veri del corpus. La colonna «id» è nascosta: non modificarla.',
    'Quando hai finito, rimanda il file: le risposte diventano regole (regole/decisioni.yaml e regole/politiche.yaml).',
  ].forEach((t) => guida.addRow([t]));
  guida.getColumn(1).width = 120;
  guida.getColumn(1).alignment = { wrapText: true, vertical: 'top' };
  return Buffer.from(await wb.xlsx.writeBuffer());
}

const testo = (v: ExcelJS.CellValue): string => {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') return 'richText' in v ? v.richText.map((p) => p.text).join('') : 'text' in v ? String(v.text) : '';
  return String(v).trim();
};

export async function leggiRisposte(dati: Buffer): Promise<RigaRisposta[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(dati as unknown as ArrayBuffer);
  const ws = wb.getWorksheet('Decisioni');
  if (!ws) throw new Error('Nel file manca il foglio «Decisioni».');
  const righe: RigaRisposta[] = [];
  ws.eachRow((riga, n) => {
    if (n === 1) return;
    const id = testo(riga.getCell(1).value);
    if (id === '') return;
    righe.push({ id, risposta: testo(riga.getCell(8).value) as RigaRisposta['risposta'], nota: testo(riga.getCell(9).value) });
  });
  return righe;
}

const INTESTAZIONE_POLITICHE = `# Interruttori di comportamento: scelte editoriali del progetto (si compilano dal foglio «Decisioni per Arianna»
# con \`npm run decisioni-arianna -- importa <foglio.xlsx>\`). Ogni chiave è facoltativa: se manca vale il comportamento di oggi.
# nomeLuogo: sicura | proposta · luoghiReligiosi: elenco · eccezioniOrdineSpente: id · registrate: risposte non ancora applicate dal motore
`;

export async function main(argomenti: string[]): Promise<number> {
  const [comando, file] = argomenti;
  if (comando === 'genera') {
    const uscita = resolve(file ?? 'decisioni-arianna.xlsx');
    await writeFile(uscita, await generaFoglio());
    console.log(`Foglio scritto: ${uscita} (${DECISIONI.length} decisioni).`);
    return 0;
  }
  if (comando === 'importa' && file) {
    const righe = await leggiRisposte(await readFile(resolve(file)));
    const leggi = async (p: string) => (parse(await readFile(resolve(p), 'utf8').catch(() => '')) ?? {}) as Record<string, never>;
    const e = applicaRisposte(righe, { decisioni: await leggi('regole/decisioni.yaml'), politiche: await leggi('regole/politiche.yaml') });
    const intDecisioni = '# Decisioni già prese dalle persone: campo -> {valore originale: valore scelto}.\n';
    await writeFile(resolve('regole/decisioni.yaml'), intDecisioni + (Object.keys(e.decisioni).length > 0 ? stringify(e.decisioni) : ''));
    await writeFile(resolve('regole/politiche.yaml'), INTESTAZIONE_POLITICHE + (Object.keys(e.politiche).length > 0 ? stringify(e.politiche) : ''));
    for (const a of e.avvisi) console.log(`AVVISO: ${a}`);
    console.log(`Risposte lette: ${righe.filter((r) => r.risposta !== '').length} su ${righe.length}. File aggiornati: regole/decisioni.yaml, regole/politiche.yaml.`);
    return 0;
  }
  console.error('Uso: npm run decisioni-arianna -- genera [file.xlsx]  |  importa <file.xlsx>');
  return 2;
}
