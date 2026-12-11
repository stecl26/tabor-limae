// Un xlsx di prova a 28 colonne, costruito con exceljs.
import ExcelJS from 'exceljs';
import { INTESTAZIONI_NUOVO } from './intestazioni';

/** Un xlsx a 28 colonne: ogni riga è {intestazione: valore}. */
export async function xlsxDi(righe: Record<string, string>[]): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Tab');
  ws.addRow(INTESTAZIONI_NUOVO);
  for (const r of righe) ws.addRow(INTESTAZIONI_NUOVO.map((h) => r[h] ?? ''));
  const b = await wb.xlsx.writeBuffer();
  return new Uint8Array(b as ArrayBuffer).buffer;
}
