// Utilità comuni agli script di collaudo (solo Node).
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

/** Tutti i file sotto `cartella` che soddisfano `filtro`, in ordine alfabetico del percorso. */
export async function elencaFile(cartella: string, filtro: (nome: string) => boolean): Promise<string[]> {
  const out: string[] = [];
  for (const v of await readdir(cartella, { withFileTypes: true })) {
    const p = join(cartella, v.name);
    if (v.isDirectory()) out.push(...(await elencaFile(p, filtro)));
    else if (filtro(v.name)) out.push(p);
  }
  return out.sort((a, b) => a.localeCompare(b));
}

/** Il primo file chiamato esattamente `nome` sotto `cartella`; errore chiaro se manca. */
export async function cercaFile(cartella: string, nome: string): Promise<string> {
  const [p] = await elencaFile(cartella, (n) => n === nome);
  if (!p) throw new Error(`Non trovo «${nome}» sotto «${cartella}».`);
  return p;
}

const cella = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');

export function tabellaMd(intestazioni: string[], righe: string[][]): string {
  return [
    `| ${intestazioni.map(cella).join(' | ')} |`,
    `| ${intestazioni.map(() => '---').join(' | ')} |`,
    ...righe.map((r) => `| ${r.map(cella).join(' | ')} |`),
  ].join('\n');
}

/** Aggiorna una sezione di `reports/rapporto-dati.json` lasciando le altre come sono. */
export async function aggiornaDati(sezione: string, dati: unknown): Promise<void> {
  const cartella = resolve('reports');
  await mkdir(cartella, { recursive: true });
  const percorso = join(cartella, 'rapporto-dati.json');
  let tutto: Record<string, unknown> = {};
  try {
    tutto = JSON.parse(await readFile(percorso, 'utf8')) as Record<string, unknown>;
  } catch {
    // primo passaggio o file illeggibile: si riparte
  }
  tutto[sezione] = dati;
  tutto['aggiornato'] = new Date().toISOString();
  await writeFile(percorso, `${JSON.stringify(tutto, null, 2)}\n`);
}
