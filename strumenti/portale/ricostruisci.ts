/**
 * Ricostruisce dal portale un Tab per archivio (solo Node).
 *
 *   npm run ricostruisci -- <cartella fotografia> [--out <cartella>]
 *
 * Legge `nodi.jsonl` della fotografia e scrive `<out>/tab/<archivio>.xlsx` (una riga per scheda, 28 colonne)
 * e `<out>/perdite.json` (conteggio delle perdite per archivio). `<out>` è per default la cartella della fotografia.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { ricostruisciArchivio, CLASSE_UA } from './ricostruzione';
import { scriviTabXlsx } from './scrivi-tab';
import type { NodoPortale } from './tipi';

export async function leggiFotografia(cartella: string): Promise<NodoPortale[]> {
  const testo = await readFile(join(cartella, 'nodi.jsonl'), 'utf8');
  return testo.split('\n').filter(Boolean).map((r) => JSON.parse(r) as NodoPortale);
}

const nomeFile = (archivio: string) => archivio.trim().replace(/[\\/:*?"<>|]/g, '-') || 'senza-nome';

export async function main(argomenti: string[]): Promise<number> {
  const i = argomenti.indexOf('--out');
  const posizionali = argomenti.filter((a, k) => !a.startsWith('--') && (i < 0 || k !== i + 1));
  const cartella = posizionali[0] ? resolve(posizionali[0]) : '';
  if (!cartella) {
    console.error('Uso: npm run ricostruisci -- <cartella fotografia> [--out <cartella>]');
    return 2;
  }
  const out = resolve(i >= 0 && argomenti[i + 1] ? (argomenti[i + 1] as string) : cartella);
  const nodi = await leggiFotografia(cartella);
  const archivi = [...new Set(nodi.filter((n) => n.classificazione === CLASSE_UA).map((n) => n.percorso[2] ?? ''))];
  const perdite: Record<string, Record<string, number>> = {};
  let totale = 0;
  const usati = new Set<string>();
  for (const a of archivi) {
    const r = ricostruisciArchivio(nodi, a);
    let nome = nomeFile(a);
    while (usati.has(nome)) nome += '_';
    usati.add(nome);
    await scriviTabXlsx(r.righe, join(out, 'tab', `${nome}.xlsx`));
    perdite[a] = r.perdite;
    totale += r.righe.length;
  }
  await writeFile(join(out, 'perdite.json'), JSON.stringify(perdite, null, 2));
  console.log(`${archivi.length} archivi, ${totale} schede ricostruite in ${join(out, 'tab')}.`);
  return 0;
}
