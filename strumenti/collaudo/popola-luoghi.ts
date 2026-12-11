/**
 * Script una tantum (Node, non fa parte dell'app, non è collegato a nessun comando npm):
 * compone `regole/luoghi.yaml` dalle sorgenti locali.
 *
 *   npx tsx strumenti/collaudo/popola-luoghi.ts <lista-trama.csv> <napoli.xlsx>   (oppure: node --experimental-strip-types)
 *
 * - lista di Trama Lite (`luoghi.csv`, separatore `;`, colonna `nome`): ogni nome è una forma canonica
 *   (voce identica: «Modena: Modena»), così le forme note si riconoscono;
 * - foglio di Napoli (ASDNa): `forma_citata` (o `denominazione_antica`) → `denominazione_moderna`
 *   quando quest'ultima c'è ed è diversa; altrimenti la forma è canonica.
 * Entrano solo nomi di luoghi. Nessuna voce inventata. Se due fonti dànno forme diverse per la stessa chiave
 * vince il foglio di Napoli e il conflitto è scritto sullo standard error.
 *
 * Dopo averlo rilanciato vanno tolte da `regole/luoghi.yaml` le voci identiche a una forma di `anagrafe/luoghi.json`:
 * quelle l'anagrafe le dà da sola (`tests/luoghi-da-anagrafe.test.ts` segnala le ripetute).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import ExcelJS from 'exceljs';
import { stringify } from 'yaml';

const [, , percorsoCsv, percorsoXlsx, uscita = 'regole/luoghi.yaml'] = process.argv;
if (!percorsoCsv || !percorsoXlsx) {
  console.error('Uso: popola-luoghi <lista-trama.csv> <napoli.xlsx> [uscita.yaml]');
  process.exit(1);
}

const mappa = new Map<string, string>();
const conflitti: string[] = [];
const senza = (s: string) => s.replace(/\s+/g, ' ').trim();

// 1. lista di Trama Lite
const righe = readFileSync(percorsoCsv, 'utf8').split(/\r?\n/).filter((r) => r !== '');
const intestazione = (righe.shift() ?? '').split(';').map((c) => c.replace(/^"|"$/g, ''));
const iNome = intestazione.indexOf('nome');
if (iNome < 0) throw new Error('Nella lista di Trama Lite manca la colonna «nome».');
let daTrama = 0;
for (const r of righe) {
  const celle = r.match(/("(?:[^"]|"")*"|[^;]*)(?:;|$)/g) ?? [];
  const nome = senza((celle[iNome] ?? '').replace(/;$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'));
  if (nome === '' || mappa.has(nome)) continue;
  mappa.set(nome, nome);
  daTrama++;
}

// 2. foglio di Napoli
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(percorsoXlsx);
const ws = wb.worksheets[0];
if (!ws) throw new Error('Il foglio di Napoli è vuoto.');
const colonne = new Map<string, number>();
ws.getRow(1).eachCell((c, n) => colonne.set(String(c.value ?? '').trim(), n));
const testo = (riga: ExcelJS.Row, nome: string) => {
  const n = colonne.get(nome);
  const v = n ? riga.getCell(n).value : null;
  return v === null || v === undefined ? '' : senza(typeof v === 'object' ? String((v as { text?: string }).text ?? '') : String(v));
};
let daNapoli = 0;
for (let i = 2; i <= ws.rowCount; i++) {
  const riga = ws.getRow(i);
  const citata = testo(riga, 'forma_citata') || testo(riga, 'denominazione_antica');
  if (citata === '') continue;
  const moderna = testo(riga, 'denominazione_moderna') || citata;
  const attuale = mappa.get(citata);
  if (attuale !== undefined && attuale !== moderna && attuale !== citata) conflitti.push(`${citata}: «${attuale}» / «${moderna}»`);
  if (attuale === undefined) daNapoli++;
  mappa.set(citata, moderna);
  if (!mappa.has(moderna)) mappa.set(moderna, moderna);
}

const ordinate = [...mappa.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
const intro =
  '# Forma citata: forma normalizzata. Una voce identica («Modena: Modena») segna un luogo canonico.\n' +
  '# Generato da strumenti/collaudo/popola-luoghi.ts (lista dei luoghi di Trama Lite e foglio Napoli ASDNa). Vedi README.\n';
writeFileSync(uscita, intro + stringify(Object.fromEntries(ordinate), { lineWidth: 0 }), 'utf8');
console.log(`Scritte ${ordinate.length} voci (Trama Lite ${daTrama}, nuove dal foglio di Napoli ${daNapoli}); conflitti: ${conflitti.length}`);
for (const c of conflitti) console.error(`conflitto ${c}`);
