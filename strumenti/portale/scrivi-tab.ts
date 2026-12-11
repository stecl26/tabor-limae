// Scrittura di un Tab a 28 colonne (solo Node). Tutto è scritto come testo: nessuna conversione di numeri o date.
import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import ExcelJS from 'exceljs';
import { INTESTAZIONI_UFFICIALI } from '../../src/io/xlsx';
import { CAMPI, type Riga } from '../../src/core/tipi';

export async function scriviTabXlsx(righe: Riga[], percorso: string): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Foglio1');
  ws.addRow(INTESTAZIONI_UFFICIALI);
  ws.getRow(1).font = { bold: true };
  for (const r of righe) {
    const riga = ws.addRow(CAMPI.map((c) => r[c]));
    riga.eachCell({ includeEmpty: true }, (cella) => {
      cella.numFmt = '@';
    });
  }
  await mkdir(dirname(percorso), { recursive: true });
  await wb.xlsx.writeFile(percorso);
}
