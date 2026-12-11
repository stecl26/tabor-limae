/**
 * Fotografia del portale Arianna (solo Node, sola lettura).
 *
 *   npm run fotografia -- [--out <cartella>]
 *
 * Legge l'albero, i figli di ogni nodo e ogni scheda con `getNode`, e scrive in `<cartella>`
 * (predefinita `reports/portale/<oggi>`): `albero.json`, `nodi.jsonl` (un nodo per riga, in ordine d'albero)
 * e `manifest.json`. Se si interrompe, rilanciata riparte dagli id ancora mancanti.
 * Codice di uscita 0 solo se la fotografia è completa.
 */
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chiediAlbero, chiediFigli, chiediNodi, MAX_NODI_PER_RICHIESTA, type OpzioniLettura } from './lettura';
import type { Manifest, NodoAlbero } from './tipi';

const CLASSE_UA = 'a4.oc.ua.UA';

function contaNodi(n: NodoAlbero): number {
  return n.figli.reduce((s, f) => s + 1 + contaNodi(f), 0);
}

/** Id di tutti i nodi dell'albero e dei loro figli, in ordine d'albero e senza doppioni. */
export async function raccogliSchede(albero: NodoAlbero, opz: OpzioniLettura = {}): Promise<string[]> {
  const visti = new Set<string>();
  const out: string[] = [];
  const aggiungi = (id: string) => {
    if (!visti.has(id)) {
      visti.add(id);
      out.push(id);
    }
  };
  const visita = async (n: NodoAlbero) => {
    aggiungi(n.id);
    for (const f of await chiediFigli(n.id, opz)) aggiungi(f.id);
    for (const f of n.figli) await visita(f);
  };
  for (const f of albero.figli) await visita(f);
  return out;
}

async function idGiaScritti(file: string): Promise<{ ids: Set<string>; schede: number }> {
  const valide: string[] = [];
  const ids = new Set<string>();
  let schede = 0;
  let testo = '';
  try {
    testo = await readFile(file, 'utf8');
  } catch {
    return { ids, schede };
  }
  for (const riga of testo.split('\n')) {
    if (!riga) continue;
    try {
      const n = JSON.parse(riga) as { id?: string; classificazione?: string };
      if (typeof n.id === 'string') {
        ids.add(n.id);
        valide.push(riga);
        if (n.classificazione === CLASSE_UA) schede++;
      }
    } catch {
      // riga troncata da un'interruzione: sarà riletta
    }
  }
  // Il file si riscrive con le sole righe valide, ognuna a capo: la ripresa non incolla nulla a una riga troncata.
  await writeFile(file, valide.map((r) => `${r}\n`).join(''));
  return { ids, schede };
}

interface OpzioniFotografia extends OpzioniLettura {
  data: string;
  /** Nodi per richiesta (al massimo 20). */
  blocco?: number;
  avanza?: (fatti: number, totale: number) => void;
}

export async function fotografa(cartella: string, opz: OpzioniFotografia): Promise<Manifest> {
  await mkdir(cartella, { recursive: true });
  const fileNodi = join(cartella, 'nodi.jsonl');
  const manifest: Manifest = { versione: 1, data: opz.data, completa: false, conteggi: { nodiAlbero: 0, schede: 0, nodi: 0 }, errori: [] };
  const scrivi = () => writeFile(join(cartella, 'manifest.json'), JSON.stringify(manifest, null, 2));
  try {
    const albero = await chiediAlbero(opz);
    await writeFile(join(cartella, 'albero.json'), JSON.stringify(albero));
    manifest.conteggi.nodiAlbero = contaNodi(albero);
    const tutti = await raccogliSchede(albero, opz);
    const { ids: fatti, schede } = await idGiaScritti(fileNodi);
    manifest.conteggi.schede = schede;
    manifest.conteggi.nodi = fatti.size;
    const da = tutti.filter((id) => !fatti.has(id));
    const blocco = Math.min(opz.blocco ?? MAX_NODI_PER_RICHIESTA, MAX_NODI_PER_RICHIESTA);
    for (let i = 0; i < da.length; i += blocco) {
      const ids = da.slice(i, i + blocco);
      const nodi = await chiediNodi(ids, opz);
      let righe = '';
      nodi.forEach((n, k) => {
        if (!n) {
          manifest.errori.push(`nodo non restituito dal portale: ${ids[k]}`);
          return;
        }
        righe += `${JSON.stringify(n)}\n`;
        manifest.conteggi.nodi++;
        if (n.classificazione === CLASSE_UA) manifest.conteggi.schede++;
      });
      if (righe) await appendFile(fileNodi, righe);
      opz.avanza?.(Math.min(i + blocco, da.length), da.length);
    }
    manifest.completa = manifest.errori.length === 0;
  } catch (e) {
    manifest.errori.push(e instanceof Error ? e.message : String(e));
  }
  await scrivi();
  return manifest;
}

export async function main(argomenti: string[]): Promise<number> {
  const i = argomenti.indexOf('--out');
  const data = new Date().toISOString().slice(0, 10);
  const cartella = resolve(i >= 0 && argomenti[i + 1] ? (argomenti[i + 1] as string) : join('reports', 'portale', data));
  let ultimo = 0;
  const m = await fotografa(cartella, {
    data,
    avanza: (fatti, totale) => {
      if (fatti - ultimo >= 500 || fatti === totale) {
        ultimo = fatti;
        console.log(`  ${fatti}/${totale} nodi`);
      }
    },
  });
  console.log(`${m.completa ? 'Fotografia completa' : 'Fotografia INCOMPLETA'} in ${cartella}: ${m.conteggi.schede} schede, ${m.conteggi.nodi} nodi, ${m.conteggi.nodiAlbero} nodi d'albero.`);
  for (const e of m.errori.slice(0, 10)) console.log(`  ! ${e}`);
  return m.completa ? 0 : 1;
}
