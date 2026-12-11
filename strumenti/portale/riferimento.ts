/**
 * Riduce la fotografia del portale a un riferimento compatto per il nucleo (solo Node).
 *
 *   npm run riferimento -- <cartella fotografia> [--out anagrafe/portale.json]
 *
 * Nessun `trim` né altra normalizzazione: «Samoggia » e «Samoggia» restano due voci, perché nel portale sono due entità.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { TIPI_ENTITA, type ArchivioRiferimento, type Riferimento, type TipoEntita, type VoceRiferimento } from '../../src/core/riferimento';
import { chiaveSegnatura } from '../../src/core/segnatura';
import { leggiFotografia } from './ricostruisci';
import { CLASSE_UA, ricostruisciRiga } from './ricostruzione';
import type { NodoPortale } from './tipi';

const TIPO_PORTALE: Record<string, TipoEntita> = {
  persona: 'persona',
  luogo: 'luogo',
  organizzazione: 'organizzazione',
  'cosa notevole': 'soggettario',
  evento: 'evento',
};

const ordina = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function costruisciRiferimento(nodi: NodoPortale[], data: string, sconosciuti?: Set<string>): Riferimento {
  const per: Record<TipoEntita, Map<string, { ids: Set<string>; schede: Set<string> }>> = {
    persona: new Map(),
    luogo: new Map(),
    organizzazione: new Map(),
    soggettario: new Map(),
    evento: new Map(),
  };
  const archivi = new Map<string, { schede: number; chiavi: Set<string> }>();
  for (const n of nodi) {
    const ua = n.classificazione === CLASSE_UA;
    for (const e of n.entita) {
      const tipo = TIPO_PORTALE[e.tipo];
      if (!tipo) {
        sconosciuti?.add(e.tipo);
        continue;
      }
      const v = per[tipo].get(e.label) ?? { ids: new Set<string>(), schede: new Set<string>() };
      v.ids.add(e.id);
      if (ua) v.schede.add(n.id);
      per[tipo].set(e.label, v);
    }
    if (ua) {
      const nome = n.percorso[2] ?? '';
      const a = archivi.get(nome) ?? { schede: 0, chiavi: new Set<string>() };
      a.schede++;
      a.chiavi.add(chiaveSegnatura(ricostruisciRiga(n).riga.segnatura));
      archivi.set(nome, a);
    }
  }
  const entita = Object.fromEntries(
    TIPI_ENTITA.map((t) => [
      t,
      [...per[t].entries()]
        .sort(([a], [b]) => ordina(a, b))
        .map(([forma, v]): VoceRiferimento => ({ forma, schede: v.schede.size, entita: v.ids.size })),
    ]),
  ) as Record<TipoEntita, VoceRiferimento[]>;
  const elencoArchivi = [...archivi.entries()]
    .sort(([a], [b]) => ordina(a, b))
    .map(([nome, a]): ArchivioRiferimento => ({ nome, schede: a.schede, chiavi: [...a.chiavi].sort(ordina) }));
  return { versione: 1, data, entita, archivi: elencoArchivi };
}

/** Un'entità per riga, per differenze leggibili in git. */
function serializza(r: Riferimento): string {
  const riga = (v: unknown) => `    ${JSON.stringify(v)}`;
  const blocchi = TIPI_ENTITA.map((t) => `    ${JSON.stringify(t)}: [\n${r.entita[t].map((v) => `    ${JSON.stringify(v)}`).join(',\n')}\n    ]`);
  return `{\n  "versione": 1,\n  "data": ${JSON.stringify(r.data)},\n  "entita": {\n${blocchi.join(',\n')}\n  },\n  "archivi": [\n${r.archivi.map(riga).join(',\n')}\n  ]\n}\n`;
}

export async function main(argomenti: string[]): Promise<number> {
  const i = argomenti.indexOf('--out');
  const posizionali = argomenti.filter((a, k) => !a.startsWith('--') && (i < 0 || k !== i + 1));
  const cartella = posizionali[0] ? resolve(posizionali[0]) : '';
  if (!cartella) {
    console.error('Uso: npm run riferimento -- <cartella fotografia> [--out anagrafe/portale.json]');
    return 2;
  }
  const out = resolve(i >= 0 && argomenti[i + 1] ? (argomenti[i + 1] as string) : 'anagrafe/portale.json');
  const manifest = JSON.parse(await readFile(resolve(cartella, 'manifest.json'), 'utf8')) as { data: string; completa: boolean };
  if (!manifest.completa) {
    console.error('La fotografia non è completa: rifare `npm run fotografia` prima di costruire il riferimento.');
    return 1;
  }
  const sconosciuti = new Set<string>();
  const r = costruisciRiferimento(await leggiFotografia(cartella), manifest.data, sconosciuti);
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, serializza(r));
  for (const t of TIPI_ENTITA) console.log(`${t}: ${r.entita[t].length} etichette`);
  console.log(`archivi: ${r.archivi.length}, schede: ${r.archivi.reduce((s, a) => s + a.schede, 0)}`);
  if (sconosciuti.size) console.warn(`Tipi di entità non riconosciuti (esclusi): ${[...sconosciuti].join(', ')}`);
  return 0;
}
