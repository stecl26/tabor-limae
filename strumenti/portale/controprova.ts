// Controprova: confronto tra i nostri file e il Tab ricostruito dal portale. Parte pura (le funzioni) e script.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { tabellaMd } from '../collaudo/comune';
import { chiaveSegnatura, piega } from '../../src/core/segnatura';
import { CAMPI, type Campo, type Riga } from '../../src/core/tipi';
import { leggiTabella } from '../../src/io/xlsx';
import { leggiFotografia } from './ricostruisci';
import { ricostruisciArchivio } from './ricostruzione';
import type { NodoPortale } from './tipi';

type ClasseDifferenza = 'uguale' | 'spazi' | 'maiuscole-accenti' | 'ordine' | 'altro';
const CLASSI: ClasseDifferenza[] = ['uguale', 'spazi', 'maiuscole-accenti', 'ordine', 'altro'];

const MULTI_VOCE: Campo[] = ['persone', 'luoghiCitati', 'luogoProduzione', 'soggettoProduttore', 'soggettiCitati', 'soggettario', 'lingua', 'altraSegnatura'];

const spazi = (s: string) => s.trim().replace(/\s+/g, ' ');

export function confrontaCella(campo: Campo, file: string, portale: string): ClasseDifferenza {
  if (file === portale) return 'uguale';
  const multi = MULTI_VOCE.includes(campo);
  const voci = (s: string) => (multi ? s.split('|') : [s]);
  const a = voci(file).map(spazi);
  const b = voci(portale).map(spazi);
  const uguali = (x: string[], y: string[]) => x.length === y.length && x.every((v, i) => v === y[i]);
  if (uguali(a, b)) return 'spazi';
  const pa = a.map(piega);
  const pb = b.map(piega);
  if (uguali(pa, pb)) return 'maiuscole-accenti';
  if (multi && uguali([...pa].sort(), [...pb].sort())) return 'ordine';
  return 'altro';
}

export { chiaveSegnatura as chiaveRiga };

interface Abbinamento {
  coppie: [number, number][];
  soloFile: number[];
  soloPortale: number[];
  fuse: { portale: number; file: number[] }[];
}

const perChiave = (righe: Riga[]): Map<string, number[]> => {
  const m = new Map<string, number[]>();
  righe.forEach((r, i) => {
    const k = chiaveSegnatura(r.segnatura);
    m.set(k, [...(m.get(k) ?? []), i]);
  });
  return m;
};

export function abbinaRighe(file: Riga[], portale: Riga[]): Abbinamento {
  const kf = perChiave(file);
  const kp = perChiave(portale);
  const coppie: [number, number][] = [];
  const fileUsate = new Set<number>();
  const portaleUsate = new Set<number>();
  for (const [k, ip] of kp) {
    const iff = kf.get(k);
    if (iff && iff.length === 1 && ip.length === 1) {
      coppie.push([iff[0] as number, ip[0] as number]);
      fileUsate.add(iff[0] as number);
      portaleUsate.add(ip[0] as number);
    }
  }
  const fuse: Abbinamento['fuse'] = [];
  for (const [k, ip] of kp) {
    if (!k.includes(';') || ip.length !== 1 || portaleUsate.has(ip[0] as number)) continue;
    const [busta, resto] = k.split('|') as [string, string];
    const trovate = resto
      .split(';')
      .map((f) => kf.get(`${busta}|${f}`))
      .flatMap((x) => (x && x.length === 1 && !fileUsate.has(x[0] as number) ? [x[0] as number] : []));
    if (trovate.length > 0) {
      fuse.push({ portale: ip[0] as number, file: trovate });
      trovate.forEach((x) => fileUsate.add(x));
      portaleUsate.add(ip[0] as number);
    }
  }
  coppie.sort((a, b) => a[0] - b[0]);
  return {
    coppie,
    soloFile: file.map((_, i) => i).filter((i) => !fileUsate.has(i)),
    soloPortale: portale.map((_, i) => i).filter((i) => !portaleUsate.has(i)),
    fuse,
  };
}

export function riepilogaColonne(coppie: { file: Riga; portale: Riga }[]): Record<Campo, Record<ClasseDifferenza, number>> {
  const out = Object.fromEntries(CAMPI.map((c) => [c, Object.fromEntries(CLASSI.map((k) => [k, 0]))])) as Record<Campo, Record<ClasseDifferenza, number>>;
  for (const { file, portale } of coppie) for (const c of CAMPI) out[c][confrontaCella(c, file[c], portale[c])]++;
  return out;
}

// ---- Script ---------------------------------------------------------------------------------------------------

interface CoppiaControprova {
  /** `percorso[2]` del portale. */
  archivio: string;
  /** Percorso del file sotto la cartella InquisitioNET. */
  file: string;
}

const COPPIE: CoppiaControprova[] = [
  { archivio: 'Modena, Archivio di Stato', file: 'Tab Completi/Modena/Tab ASMo.xlsx' },
  { archivio: 'Modena, Archivio di Stato', file: 'Tab Completi/Modena/ASMo Normalizzato.xlsx' },
  { archivio: 'Torino, Archivio di Stato', file: 'Tab Completi/Torino/Tab ASTo.xlsx' },
  { archivio: 'Napoli, Archivio Storico Diocesano', file: 'Tab Completi/Napoli/ASDNa buste 1-32.xlsx' },
  { archivio: 'Bologna, Archivio Generale Arcivescovile', file: 'Tab Completi/Bologna/Tab Bologna - AGABo, aa.164-168.xlsx' },
];

/** Le colonne sulle immagini non fanno parte della controprova (non sono il target). */
const ESCLUSE: Campo[] = ['manifestIIIF', 'idImmagine'];
const MAX_ESEMPI = 10;

interface RisultatoCoppia {
  archivio: string;
  file: string;
  righeFile: number;
  righePortale: number;
  abbinate: number;
  soloFile: number;
  soloPortale: number;
  fuse: number;
  colonne: Partial<Record<Campo, Record<ClasseDifferenza, number>>>;
  esempi: Partial<Record<Campo, { file: string; portale: string }[]>>;
  perdite: Record<string, number>;
}

export async function eseguiControprova(nodi: NodoPortale[], base: string, coppie: CoppiaControprova[] = COPPIE): Promise<RisultatoCoppia[]> {
  const out: RisultatoCoppia[] = [];
  for (const c of coppie) {
    const tabelle = await leggiTabella(await readFile(join(base, c.file)), basename(c.file));
    const righeFile = tabelle.flatMap((t) => t.righe);
    const por = ricostruisciArchivio(nodi, c.archivio);
    const ab = abbinaRighe(righeFile, por.righe);
    const abbinate = ab.coppie.map(([f, p]) => ({ file: righeFile[f] as Riga, portale: por.righe[p] as Riga }));
    const tutte = riepilogaColonne(abbinate);
    const colonne: RisultatoCoppia['colonne'] = {};
    const esempi: RisultatoCoppia['esempi'] = {};
    for (const campo of CAMPI) {
      if (ESCLUSE.includes(campo)) continue;
      colonne[campo] = tutte[campo];
      const diversi = abbinate.filter((x) => confrontaCella(campo, x.file[campo], x.portale[campo]) === 'altro').slice(0, MAX_ESEMPI);
      if (diversi.length > 0) esempi[campo] = diversi.map((x) => ({ file: x.file[campo].slice(0, 120), portale: x.portale[campo].slice(0, 120) }));
    }
    out.push({
      archivio: c.archivio,
      file: c.file,
      righeFile: righeFile.length,
      righePortale: por.righe.length,
      abbinate: abbinate.length,
      soloFile: ab.soloFile.length,
      soloPortale: ab.soloPortale.length,
      fuse: ab.fuse.length,
      colonne,
      esempi,
      perdite: por.perdite,
    });
  }
  return out;
}

const pc = (n: number, t: number) => (t === 0 ? '–' : `${((100 * n) / t).toFixed(1)}%`);

export function reportMarkdown(risultati: RisultatoCoppia[], data: string): string {
  const L: string[] = [`# Controprova portale ↔ file (${data})`, '', 'Percentuali sulle righe abbinate. «altro» = differenza non spiegata da spazi, maiuscole/accenti o ordine. Colonne sulle immagini escluse.', ''];
  for (const r of risultati) {
    L.push(`## ${r.archivio} ← ${r.file}`, '');
    L.push(`Righe file ${r.righeFile}, righe portale ${r.righePortale}, abbinate ${r.abbinate}, solo file ${r.soloFile}, solo portale ${r.soloPortale}, schede fuse ${r.fuse}.`, '');
    const righe = Object.entries(r.colonne).map(([campo, k]) => {
      const t = CLASSI.reduce((s, c) => s + (k?.[c] ?? 0), 0);
      return [campo, ...CLASSI.map((c) => pc(k?.[c] ?? 0, t))];
    });
    L.push(tabellaMd(['colonna', ...CLASSI], righe), '');
    for (const [campo, es] of Object.entries(r.esempi)) {
      L.push(`**${campo}** (esempi di «altro», file → portale):`, '');
      for (const e of es ?? []) L.push(`- «${e.file.replace(/\n/g, ' ')}» → «${e.portale.replace(/\n/g, ' ')}»`);
      L.push('');
    }
    const perdite = Object.entries(r.perdite);
    if (perdite.length > 0) L.push('Perdite della ricostruzione: ' + perdite.map(([k, n]) => `${k} ${n}`).join(', '), '');
  }
  return L.join('\n');
}

export async function main(argomenti: string[]): Promise<number> {
  const [fotografia, base] = argomenti;
  if (!fotografia || !base) {
    console.error('Uso: npm run controprova -- <cartella fotografia> <cartella InquisitioNET>');
    return 2;
  }
  const nodi = await leggiFotografia(resolve(fotografia));
  const risultati = await eseguiControprova(nodi, resolve(base));
  await mkdir('reports', { recursive: true });
  await writeFile(join('reports', 'controprova-portale.md'), reportMarkdown(risultati, new Date().toISOString().slice(0, 10)));
  await writeFile(join('reports', 'controprova-portale.json'), JSON.stringify(risultati, null, 2));
  for (const r of risultati) console.log(`${r.archivio} ← ${basename(r.file)}: abbinate ${r.abbinate}/${r.righeFile} (portale ${r.righePortale})`);
  console.log('Report: reports/controprova-portale.md');
  return 0;
}
