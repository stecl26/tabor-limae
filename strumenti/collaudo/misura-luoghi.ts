/**
 * Misura dell'anagrafe sul corpus (solo Node, non fa parte della pagina).
 *   npm run luoghi-corpus -- <cartella Digital Inquisition>
 * Elabora il corpus, raccoglie i luoghi citati e dice, per ciascuno, come lo risolve l'anagrafe. Scrive `reports/luoghi-corpus.csv`
 * (privato: `reports/` non si committa) e stampa i numeri: luoghi distinti, fascicoli coperti per stato.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { caricaAnagrafe, trovaLuogo } from '../../src/core/anagrafe';
import { costruisciLocalita } from '../../src/core/localita';
import { elabora, type RisultatoElaborazione } from '../../src/core/motore';
import { caricaRegoleDaCartella } from '../../src/core/regole-node';
import { leggiTabella } from '../../src/io/xlsx';
import { fileDelCorpus } from './corpus';

export async function main(argomenti: string[]): Promise<number> {
  const [radice] = argomenti;
  if (!radice) { console.error('Uso: npm run luoghi-corpus -- <cartella Digital Inquisition>'); return 2; }
  const regole = await caricaRegoleDaCartella(resolve('regole'));
  const anagrafe = caricaAnagrafe(await readFile(resolve('anagrafe/luoghi.json'), 'utf8'));
  const risultati: RisultatoElaborazione[] = [];
  for (const p of await fileDelCorpus(resolve(radice))) {
    for (const t of await leggiTabella(await readFile(p), basename(p))) risultati.push(elabora(t, regole, 'correggi'));
  }
  const { righe } = costruisciLocalita(risultati, anagrafe, {});
  const perStato = new Map<string, { luoghi: number; fascicoli: number }>();
  for (const r of righe) {
    const s = perStato.get(r.stato) ?? { luoghi: 0, fascicoli: 0 };
    s.luoghi++; s.fascicoli += r.fascicoli; perStato.set(r.stato, s);
  }
  const tot = righe.reduce((n, r) => n + r.fascicoli, 0);
  console.log(`${righe.length} luoghi distinti, ${tot} citazioni`);
  for (const [s, v] of perStato) console.log(`${s.padEnd(14)} ${String(v.luoghi).padStart(6)} luoghi ${String(v.fascicoli).padStart(7)} citazioni (${((100 * v.fascicoli) / tot).toFixed(1)} %)`);
  const q = (v: unknown) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  const corpo = righe.map((r) => {
    const l = trovaLuogo(anagrafe, r.luogo);
    return [r.luogo, r.fascicoli, r.stato, r.lat, r.lon, l?.forma, l?.paese, l?.fonte, l?.descrizione, r.nota].map(q).join(',');
  });
  await mkdir(resolve('reports'), { recursive: true });
  const f = join(resolve('reports'), 'luoghi-corpus.csv');
  await writeFile(f, ['luogo,citazioni,stato,lat,lon,forma,paese,fonte,descrizione,nota', ...corpo].join('\n') + '\n');
  console.log(`CSV: ${f}`);
  return 0;
}
