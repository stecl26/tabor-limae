/**
 * Validazione delle varianti quasi identiche su Modena (solo Node): le coppie segnalate sul grezzo `Tab ASMo.xlsx`
 * sono state davvero unificate dai curatori in `ASMo Normalizzato.xlsx`?
 *
 *   node scripts/esegui.mjs strumenti/collaudo/validazione-varianti.ts <cartella del corpus>
 *
 * Una coppia (rara → comune) è «confermata» se, nelle righe abbinate che contenevano la rara, i curatori l'hanno tolta
 * e la riga ora contiene la comune; «modificata» se la rara non c'è più ma la comune non c'è (hanno scritto altro).
 * Non scrive nulla su disco.
 */
import { resolve } from 'node:path';
import { dividiFuoriParentesi } from '../../src/core/controlli/testo';
import { elabora } from '../../src/core/motore';
import { caricaRegoleDaCartella } from '../../src/core/regole-node';
import { type Campo } from '../../src/core/tipi';
import { allinea, FILE_GREZZO, FILE_NORMALIZZATO } from './collaudo';
import { cercaFile } from './comune';
import { leggiTabella } from '../../src/io/xlsx';
import { readFile } from 'node:fs/promises';


async function tabella(cartella: string, nome: string) {
  const [t] = await leggiTabella(await readFile(await cercaFile(cartella, nome)), nome);
  if (!t) throw new Error(`Nessun foglio in ${nome}`);
  return t;
}

export async function main(argomenti: string[]): Promise<number> {
  const [cartella] = argomenti;
  if (!cartella) {
    console.error('Uso: node scripts/esegui.mjs strumenti/collaudo/validazione-varianti.ts <cartella del corpus>');
    return 2;
  }
  const regole = await caricaRegoleDaCartella(resolve('regole'));
  const grezzo = await tabella(cartella, FILE_GREZZO);
  const norm = await tabella(cartella, FILE_NORMALIZZATO);
  const { coppie } = allinea(grezzo.righe, norm.righe);
  const abbina = new Map(coppie.map(([i, j]) => [i, j]));
  const r = elabora(grezzo, regole, 'verifica');
  const indiceRiga = new Map(grezzo.numeriRiga.map((n, i) => [n, i]));

  const coppieViste = new Map<string, { campo: Campo; rara: string; comune: string; righe: number[] }>();
  for (const e of r.daDecidere) {
    if (e.regola !== 'variante.refuso' || e.dopo === null) continue;
    const k = JSON.stringify([e.campo, e.prima, e.dopo]);
    const v = coppieViste.get(k) ?? { campo: e.campo, rara: e.prima, comune: e.dopo, righe: [] };
    v.righe.push(e.riga);
    coppieViste.set(k, v);
  }
  let confermate = 0, modificate = 0, intatte = 0, senzaConfronto = 0;
  const perCampo: Record<string, { tot: number; confermate: number; modificate: number }> = {};
  const esempi: string[] = [];
  for (const c of coppieViste.values()) {
    const voci = (riga: number, j: number) => dividiFuoriParentesi(String((norm.righe[j] as Record<string, unknown>)[c.campo] ?? ''));
    let conf = 0, mod = 0, int = 0, tot = 0;
    for (const riga of c.righe) {
      const i = indiceRiga.get(riga);
      const j = i === undefined ? undefined : abbina.get(i);
      if (j === undefined) continue;
      tot++;
      const dopo = voci(riga, j);
      if (dopo.includes(c.rara)) int++;
      else if (dopo.includes(c.comune)) conf++;
      else mod++;
    }
    if (tot === 0) { senzaConfronto++; continue; }
    const stato = conf * 2 >= tot ? 'confermata' : int * 2 > tot ? 'intatta' : 'modificata';
    if (stato === 'confermata') confermate++; else if (stato === 'modificata') modificate++; else intatte++;
    const pc = (perCampo[c.campo] ??= { tot: 0, confermate: 0, modificate: 0 });
    pc.tot++;
    if (stato === 'confermata') pc.confermate++;
    if (stato === 'modificata') pc.modificate++;
    if (esempi.length < 12) esempi.push(`${stato}: [${c.campo}] «${c.rara}» → «${c.comune}»`);
  }
  const confrontate = confermate + modificate + intatte;
  const preciso = confrontate ? Math.round((100 * (confermate + modificate)) / confrontate) : 0;
  console.log(`Coppie segnalate: ${coppieViste.size} (confrontabili: ${confrontate}, senza riga abbinata: ${senzaConfronto}).`);
  console.log(`Confermate (rara → comune dai curatori): ${confermate}. Modificate in altro modo: ${modificate}. Lasciate intatte: ${intatte}.`);
  console.log(`Precisione (confermate + modificate su confrontabili): ${preciso}%. Solo confermate: ${confrontate ? Math.round((100 * confermate) / confrontate) : 0}%.`);
  console.log(JSON.stringify(perCampo));
  for (const e of esempi) console.log('  ' + e);
  return 0;
}
