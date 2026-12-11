// Lancia uno script TypeScript del progetto in Node, con il caricatore di Vite (nessuna dipendenza in più).
//   node scripts/esegui.mjs <file.ts> [argomenti...]
// Il modulo deve esportare `main(argomenti: string[]): Promise<number>` (codice di uscita).
import { runnerImport } from 'vite';
import { resolve } from 'node:path';

const [, , file, ...argomenti] = process.argv;
if (!file) {
  console.error('Uso: node scripts/esegui.mjs <file.ts> [argomenti...]');
  process.exit(2);
}
const { module } = await runnerImport(resolve(file));
if (typeof module.main !== 'function') {
  console.error(`${file} non esporta una funzione main.`);
  process.exit(2);
}
process.exitCode = await module.main(argomenti);
