// Utilità di scrittura delle celle, condivise dai fogli di output.
import type ExcelJS from 'exceljs';

const MAX_CELLA = 32767;
export const MAX_NOTA = 32000;
/** Excel accetta al massimo 32767 caratteri per cella: oltre, il testo è tagliato e lo dice. */
export const tronca = (t: string, max = MAX_CELLA): string => (t.length > max ? `${t.slice(0, max - 11)} [troncato]` : t);

/** Scrive testo in una cella: sempre stringa, a capo mantenuto con wrapText. */
export function scriviTesto(cella: ExcelJS.Cell, v: string): void {
  cella.value = tronca(v);
  cella.numFmt = '@';
  if (v.includes('\n')) cella.alignment = { wrapText: true, vertical: 'top' };
}

export function stileIntestazione(ws: ExcelJS.Worksheet, colonne: number): void {
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  for (let c = 1; c <= colonne; c++) ws.getColumn(c).width = Math.min(60, Math.max(10, larghezzaMax(ws, c)));
}

function larghezzaMax(ws: ExcelJS.Worksheet, c: number): number {
  let max = 0;
  ws.eachRow({ includeEmpty: false }, (row) => {
    const v = row.getCell(c).value;
    if (typeof v === 'string') for (const l of v.split('\n')) max = Math.max(max, l.length + 2);
    else if (v !== null && v !== undefined) max = Math.max(max, String(v).length + 2);
  });
  return max;
}

