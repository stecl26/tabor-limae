// Controlla che ogni cifra del rapporto venga dalle misure.
//
//   node scripts/verifica-rapporto.js [rapporto.md] [dati.json] [--dettaglio]
//
// Predefiniti: docs/rapporto-progetto.md e reports/rapporto-dati.json (prodotto da `npm run collaudo`, `npm run corpus`
// e `npm run misure`). Esce con codice 1, elencando riga e cifra, se una cifra del testo non compare tra i valori
// numerici del JSON. Con --dettaglio stampa, per ogni cifra, dove si trova nel JSON.
//
// Come si leggono le cifre (italiano):
// - «23.129» è ventitremila centoventinove: il punto separa le migliaia, solo a gruppi di tre cifre;
// - «7,5» è sette e mezzo: la virgola separa i decimali; «26,7 %» è il valore 26,7.
// - Una cifra intera deve comparire identica nel JSON. Una cifra con decimali vale se un valore del JSON, arrotondato
//   allo stesso numero di decimali, le è uguale («14,4» trova 14.37).
//
// Che cosa NON si controlla (e perché):
// 1. i blocchi di codice tra ``` (comandi, non dati);
// 2. i commenti HTML <!-- … --> (segnaposto, note per chi mantiene il testo);
// 3. il blocco tra <!-- verifica:esempi-inizio --> e <!-- verifica:esempi-fine -->: contiene SOLO gli esempi
//    prima/dopo copiati dal corpus (segnature, date, numeri di busta sono del documento, non misure);
// 4. il numero di un titolo di sezione («## 4. I numeri») e il numero di un elenco numerato a inizio riga («1. »);
// 5. le date scritte come date: 1/12/2026, 2026-12-01, «1 dicembre 2026»;
// 6. le cifre dentro un nome che comincia con una lettera (per esempio un identificativo come «A1» o «L2»): la cifra
//    deve essere preceduta da un carattere che non sia una lettera.
// Tutte le altre cifre, anche dentro `codice` in linea e nelle tabelle, sono controllate.
//
// In più: una cifra seguita da «ore», «minuti», «giorni», «settimane» o «mesi» è sempre un errore, anche se il valore
// compare nel JSON. Il tempo di lavoro dei curatori non è stato misurato: il rapporto non deve stimarlo. (I secondi di
// elaborazione sono misurati e restano ammessi.)
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const argomenti = process.argv.slice(2);
const dettaglio = argomenti.includes('--dettaglio');
const [fileMd = 'docs/rapporto-progetto.md', fileJson = 'reports/rapporto-dati.json'] = argomenti.filter((a) => !a.startsWith('--'));

const TEMPO = /^(ore|ora|minuti|minuto|giorni|giorno|settimane|settimana|mesi|mese)\b/i;
const MESI = 'gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre';

/** Tutti i valori numerici del JSON, con il loro percorso. */
function foglie(v, percorso, out) {
  if (typeof v === 'number') out.push({ v, percorso });
  else if (Array.isArray(v)) v.forEach((x, i) => foglie(x, `${percorso}[${i}]`, out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) foglie(x, percorso ? `${percorso}.${k}` : k, out);
  return out;
}

/** Il testo da controllare, riga per riga, con le parti escluse sostituite da spazi (i numeri di riga restano giusti). */
export function testoControllato(md) {
  let t = md.replace(/<!-- verifica:esempi-inizio -->[\s\S]*?<!-- verifica:esempi-fine -->/g, (m) => m.replace(/[^\n]/g, ' '));
  t = t.replace(/```[\s\S]*?```/g, (m) => m.replace(/[^\n]/g, ' '));
  t = t.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '));
  return t.split('\n').map((riga) =>
    riga
      .replace(/^(\s*#{1,6}\s+)\d+(\.\d+)*\.?/, (m, p) => p + ' '.repeat(m.length - p.length))
      .replace(/^(\s*)\d+\.\s/, (m, p) => p + ' '.repeat(m.length - p.length))
      .replace(/\b\d{1,2}\/\d{1,2}\/\d{4}\b/g, (m) => ' '.repeat(m.length))
      .replace(/\b\d{4}-\d{2}-\d{2}\b/g, (m) => ' '.repeat(m.length))
      .replace(new RegExp(`\\b\\d{1,2}\\s+(${MESI})\\s+\\d{4}\\b`, 'gi'), (m) => ' '.repeat(m.length)),
  );
}

/** Le cifre di una riga: { testo, valore, decimali, fine }. */
export function cifre(riga) {
  const out = [];
  const re = /(?<![\p{L}\p{N}_.,])(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?(?![\p{N}])/gu;
  for (const m of riga.matchAll(re)) {
    const intera = m[1].replace(/\./g, '');
    const dec = m[2] ?? '';
    out.push({ testo: m[0], valore: Number(dec ? `${intera}.${dec}` : intera), decimali: dec.length, fine: (m.index ?? 0) + m[0].length });
  }
  return out;
}

function trova(c, valori) {
  return valori.filter(({ v }) => (c.decimali === 0 ? v === c.valore : Number(v.toFixed(c.decimali)) === c.valore));
}

const md = readFileSync(resolve(fileMd), 'utf8');
const dati = JSON.parse(readFileSync(resolve(fileJson), 'utf8'));
const valori = foglie(dati, '', []);
const orfane = [];
let controllate = 0;
testoControllato(md).forEach((riga, i) => {
  for (const c of cifre(riga)) {
    controllate++;
    const dopo = riga.slice(c.fine).trimStart();
    if (TEMPO.test(dopo)) {
      orfane.push(`riga ${i + 1}: «${c.testo} ${dopo.split(/\s/)[0]}» (tempo di lavoro non misurato)`);
      continue;
    }
    const dove = trova(c, valori);
    if (dove.length === 0) orfane.push(`riga ${i + 1}: «${c.testo}»`);
    else if (dettaglio) console.log(`riga ${i + 1}: «${c.testo}» → ${dove.slice(0, 3).map((d) => d.percorso).join(', ')}${dove.length > 3 ? ` (+${dove.length - 3})` : ''}`);
  }
});
if (orfane.length) {
  console.error(`${orfane.length} cifre del rapporto non trovate in ${fileJson}:`);
  for (const o of orfane) console.error(`  ${o}`);
  process.exit(1);
}
console.log(`${controllate} cifre controllate in ${fileMd}: tutte presenti in ${fileJson}.`);
