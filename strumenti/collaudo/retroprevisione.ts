/**
 * Collaudo «un archivio alla volta» della riconciliazione (solo Node).
 *
 *   npm run retroprevisione -- <cartella fotografia>
 *
 * Per ogni archivio X con abbastanza schede: si ricostruisce il Tab di X dalla fotografia, si costruisce un riferimento
 * SENZA X e si classifica ogni voce di X contro quel riferimento. La verità è semplice: una voce è «solo di X» se nel
 * portale senza X non esiste con quella forma esatta. Misura la correttezza della macchina (indice, classi, conteggi) e
 * quante segnalazioni «simile» produce; NON misura come si comporta l'import nel portale (lo dice la controprova).
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { CAMPI_PER_TIPO } from '../../src/core/previsione';
import { creaIndice, riconcilia, type ClasseRiconciliazione, type MotivoRiconciliazione } from '../../src/core/riconciliazione';
import { TIPI_ENTITA, type TipoEntita } from '../../src/core/riferimento';
import { leggiFotografia } from '../portale/ricostruisci';
import { CLASSE_UA, ricostruisciArchivio } from '../portale/ricostruzione';
import { costruisciRiferimento } from '../portale/riferimento';
import type { NodoPortale } from '../portale/tipi';

const SOGLIA_SCHEDE = 20;
const URL_SCHEDA = (id: string) => `https://inquisition.arianna4.cloud/patrimonio/${id}/x`;

interface VoceCollaudata {
  tipo: TipoEntita;
  voce: string;
  classe: ClasseRiconciliazione;
  motivo: MotivoRiconciliazione | null;
  trovate: string[];
  /** Prima scheda dell'archivio in cui la voce compare. */
  link: string;
}

interface TipoCollaudato {
  tipo: TipoEntita;
  distinte: number;
  previsteNuove: number;
  vereSoloDelFile: number;
  classi: Record<ClasseRiconciliazione, number>;
}

interface ArchivioCollaudato {
  archivio: string;
  schede: number;
  tipi: TipoCollaudato[];
  /** Voci davvero solo dell'archivio che la previsione NON dà come `nuovo`. */
  discordanze: VoceCollaudata[];
  simili: VoceCollaudata[];
}

export function retroprevisione(nodi: NodoPortale[], data: string, opzioni: { minSchede?: number } = {}): ArchivioCollaudato[] {
  const minimo = opzioni.minSchede ?? SOGLIA_SCHEDE;
  const conteggio = new Map<string, number>();
  for (const n of nodi) if (n.classificazione === CLASSE_UA) conteggio.set(n.percorso[2] ?? '', (conteggio.get(n.percorso[2] ?? '') ?? 0) + 1);
  const out: ArchivioCollaudato[] = [];
  for (const [archivio, schede] of [...conteggio.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    if (schede < minimo) continue;
    const senza = costruisciRiferimento(nodi.filter((n) => n.percorso[2] !== archivio), data);
    const indice = creaIndice(senza);
    const esistenti = Object.fromEntries(TIPI_ENTITA.map((t) => [t, new Set(senza.entita[t].map((v) => v.forma))])) as Record<TipoEntita, Set<string>>;
    const { righe, ids } = ricostruisciArchivio(nodi, archivio);
    const tipi: TipoCollaudato[] = [];
    const discordanze: VoceCollaudata[] = [];
    const simili: VoceCollaudata[] = [];
    for (const tipo of TIPI_ENTITA) {
      const prima = new Map<string, string>(); // voce → id della prima scheda
      righe.forEach((riga, i) => {
        for (const campo of CAMPI_PER_TIPO[tipo]) {
          for (const voce of String(riga[campo] ?? '').split('|')) if (voce !== '' && !prima.has(voce)) prima.set(voce, ids[i] as string);
        }
      });
      const t: TipoCollaudato = { tipo, distinte: prima.size, previsteNuove: 0, vereSoloDelFile: 0, classi: { identico: 0, 'uguale-a-meno-di': 0, simile: 0, nuovo: 0 } };
      for (const [voce, id] of prima) {
        const r = riconcilia(indice, tipo, voce);
        const vera = !esistenti[tipo].has(voce);
        t.classi[r.classe]++;
        if (r.classe === 'nuovo') t.previsteNuove++;
        if (vera) t.vereSoloDelFile++;
        const v: VoceCollaudata = { tipo, voce, classe: r.classe, motivo: r.motivo ?? null, trovate: r.trovate.map((x) => x.forma), link: URL_SCHEDA(id) };
        if (vera && r.classe !== 'nuovo') discordanze.push(v);
        if (r.classe === 'simile') simili.push(v);
      }
      tipi.push(t);
    }
    out.push({ archivio, schede, tipi, discordanze, simili });
  }
  return out;
}

const pct = (x: number) => `${(x * 100).toFixed(1).replace('.', ',')} %`;

/** Il campione di coppie «simile» per la revisione a mano: equidistanti nell'elenco, sempre le stesse a parità di dati. */
function campioneSimili(r: ArchivioCollaudato[], n = 50): (VoceCollaudata & { archivio: string })[] {
  const tutte = r.flatMap((a) => a.simili.map((v) => ({ ...v, archivio: a.archivio })));
  if (tutte.length <= n) return tutte;
  return Array.from({ length: n }, (_, i) => tutte[Math.floor((i * tutte.length) / n)] as (typeof tutte)[number]);
}

export function relazione(r: ArchivioCollaudato[], data: string): string {
  const righe: string[] = [];
  righe.push(`# Collaudo della previsione, un archivio alla volta (fotografia del ${data})`, '');
  righe.push('**Cosa misura.** La correttezza della macchina: per ogni archivio con almeno 20 schede si toglie l’archivio dal riferimento e si controlla se la previsione riconosce come `nuove` le voci che nel portale esistono solo in quell’archivio, e quante segnalazioni `simile` produce. **Non misura come si comporta l’import nel portale**: quello l’ha misurato la controprova (`docs/portale-controprova-2026-12-07.md`).', '');
  righe.push('«Vere» = voci che nel portale senza l’archivio non esistono con quella forma esatta (spazi compresi). «Scarto» = (vere − previste nuove) / vere: una voce vera ma non prevista come nuova è una discordanza, di solito perché una forma quasi uguale esiste altrove (quindi, nella realtà, potrebbe creare un doppione).', '');
  righe.push('| Archivio | Schede | Tipo | Distinte | Previste nuove | Vere | Scarto | Simili |', '|---|---:|---|---:|---:|---:|---:|---:|');
  const spiegare: string[] = [];
  for (const a of r) {
    for (const t of a.tipi) {
      if (t.distinte === 0) continue;
      const scarto = t.vereSoloDelFile === 0 ? 0 : (t.vereSoloDelFile - t.previsteNuove) / t.vereSoloDelFile;
      righe.push(`| ${a.archivio.trim()} | ${a.schede} | ${t.tipo} | ${t.distinte} | ${t.previsteNuove} | ${t.vereSoloDelFile} | ${pct(scarto)} | ${t.classi.simile} |`);
      if (scarto > 0.02 && t.vereSoloDelFile >= 5) spiegare.push(`${a.archivio.trim()} / ${t.tipo}: ${pct(scarto)}`);
    }
  }
  // le voci vere ma non previste come nuove, per tipo e per motivo del riconoscimento
  const perMotivo = new Map<string, number>();
  for (const a of r) for (const d of a.discordanze) perMotivo.set(`${d.tipo} · ${d.classe} · ${d.motivo ?? '-'}`, (perMotivo.get(`${d.tipo} · ${d.classe} · ${d.motivo ?? '-'}`) ?? 0) + 1);
  righe.push('', '## Le discordanze, per tipo, classe e motivo', '', '| Tipo · classe · motivo | Voci |', '|---|---:|');
  for (const [k, n] of [...perMotivo.entries()].sort(([, a], [, b]) => b - a)) righe.push(`| ${k} | ${n} |`);
  righe.push('', '## Scarti oltre il 2 %', '', spiegare.length ? spiegare.map((s) => `- ${s}`).join('\n') : 'Nessuno.', '');
  righe.push('## Discordanze (prime 15 per archivio)', '');
  for (const a of r) {
    if (a.discordanze.length === 0) continue;
    righe.push(`### ${a.archivio.trim()} (${a.discordanze.length})`, '');
    for (const d of a.discordanze.slice(0, 15)) righe.push(`- ${d.tipo}: «${d.voce}» → ${d.classe}${d.motivo ? ` (${d.motivo})` : ''} di ${d.trovate.map((x) => `«${x}»`).join(', ')} ([scheda](${d.link}))`);
    righe.push('');
  }
  return righe.join('\n');
}

export async function main(argomenti: string[]): Promise<number> {
  const cartella = argomenti.find((a) => !a.startsWith('--'));
  if (!cartella) {
    console.error('Uso: npm run retroprevisione -- <cartella fotografia>');
    return 2;
  }
  const manifest = JSON.parse(await readFile(join(resolve(cartella), 'manifest.json'), 'utf8')) as { data: string };
  const nodi = await leggiFotografia(resolve(cartella));
  const r = retroprevisione(nodi, manifest.data);
  await mkdir(resolve('docs'), { recursive: true });
  await writeFile(resolve('docs', `previsione-collaudo-${manifest.data}.md`), relazione(r, manifest.data));
  const campione = campioneSimili(r);
  await mkdir(resolve('reports'), { recursive: true });
  await writeFile(
    resolve('reports', `previsione-simili-${manifest.data}.md`),
    ['# Campione di voci «simili» da guardare a mano', '', ...campione.map((c, i) => `${i + 1}. ${c.tipo} · ${c.motivo ?? '-'} — «${c.voce}» ≈ ${c.trovate.map((x) => `«${x}»`).join(', ')} (${c.archivio.trim()}) [scheda](${c.link})`), ''].join('\n'),
  );
  console.log(`${r.length} archivi collaudati. Relazione: docs/previsione-collaudo-${manifest.data}.md`);
  return 0;
}
