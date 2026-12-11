import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { caricaAnagrafe } from './anagrafe';
import { caricaRegole, type Regole } from './regole';

async function elencaYaml(cartella: string): Promise<string[]> {
  const voci = await readdir(cartella, { withFileTypes: true });
  const file: string[] = [];
  for (const v of voci) {
    const p = join(cartella, v.name);
    if (v.isDirectory()) file.push(...(await elencaYaml(p)));
    else if (/\.ya?ml$/.test(v.name)) file.push(p);
  }
  return file;
}

/** Solo Node: legge `regole/**\/*.yaml` da disco, con l'anagrafe `anagrafe/luoghi.json` accanto alla cartella delle regole. Mai importato dalla pagina. */
export async function caricaRegoleDaCartella(cartella: string): Promise<Regole> {
  const sorgenti: Record<string, string> = {};
  for (const p of await elencaYaml(cartella)) {
    sorgenti[relative(cartella, p).split('\\').join('/')] = await readFile(p, 'utf8');
  }
  const file = join(dirname(cartella), 'anagrafe', 'luoghi.json');
  if (!existsSync(file)) {
    throw new Error(`Manca l'anagrafe dei luoghi (${file}): senza, le regole non conoscono i luoghi. Si genera con «npm run anagrafe».`);
  }
  return caricaRegole(sorgenti, caricaAnagrafe(await readFile(file, 'utf8')));
}
