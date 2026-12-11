// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ExcelJS from 'exceljs';
import { avvia } from '../src/ui/main';
import { allineaDiretto, elaboraDati, elaboratoreDiretto } from '../src/ui/elabora-diretto';
import { INTESTAZIONI_UFFICIALI } from '../src/io/xlsx';
import { CAMPI, type Riga } from '../src/core/tipi';
import type { Riferimento } from '../src/core/riferimento';
import { impostaLingua } from '../src/i18n/lingua';

const rif: Riferimento = {
  versione: 1,
  data: '2026-12-07',
  entita: {
    persona: [{ forma: 'Rossi, Mario', schede: 4, entita: 1 }],
    luogo: [{ forma: 'Modena', schede: 9, entita: 1 }],
    organizzazione: [],
    soggettario: [],
    evento: [],
  },
  archivi: [{ nome: 'Modena, Archivio di Stato', schede: 1, chiavi: ['1|1'] }],
};
const disponibile = { riferimento: rif, errore: null };

async function xlsx(righe: Partial<Riga>[]): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Tab');
  ws.addRow(INTESTAZIONI_UFFICIALI);
  for (const r of righe) ws.addRow(CAMPI.map((c) => r[c] ?? ''));
  return new Uint8Array((await wb.xlsx.writeBuffer()) as ArrayBuffer).buffer;
}
const SEG = 'Archivio di Stato di Modena, Tribunale dell’Inquisizione di Modena, Processi, b. 1, fasc. ';

describe('elaboraDati: previsione', () => {
  it('una previsione per foglio, con le classi attese e l\'archivio riconosciuto dal nome del file', async () => {
    const dati = await xlsx([{ segnatura: SEG + '1', persone: 'Rossi, Mario|Nuovo, Nome', luoghiCitati: 'Modena' }, { segnatura: SEG + '2' }]);
    const e = await elaboraDati(dati, 'Tab ASMo.xlsx', 'verifica', undefined, undefined, undefined, disponibile);
    expect(e.previsione).toHaveLength(1);
    const p = e.previsione![0]!;
    expect(p.nomeFoglio).toBe('Tab');
    expect(p.previsione.archivio).toBe('Modena, Archivio di Stato');
    expect(p.previsione.schede).toMatchObject({ totale: 2, giaPresenti: 1, nuove: 1 });
    const persone = p.previsione.entita.find((x) => x.tipo === 'persona')!;
    expect(persone.classi).toMatchObject({ identico: 1, nuovo: 1 });
    expect(e.previsioneNonDisponibile).toBeNull();
  });
  it('«Verifica» prevede sul file com\'è, «Correggi» sul file corretto', async () => {
    const dati = await xlsx([{ segnatura: SEG + '1', persone: 'Rossi, Mario ' }]);
    const classi = async (m: 'verifica' | 'correggi') =>
      (await elaboraDati(dati, 'Tab ASMo.xlsx', m, undefined, undefined, undefined, disponibile)).previsione![0]!.previsione.entita[0]!.classi;
    expect(await classi('verifica')).toMatchObject({ identico: 0, 'uguale-a-meno-di': 1 });
    expect(await classi('correggi')).toMatchObject({ identico: 1, 'uguale-a-meno-di': 0 });
  });
  it('senza riferimento: previsione null, motivo, nessun foglio «Previsione», il resto funziona', async () => {
    const dati = await xlsx([{ segnatura: SEG + '1', persone: 'Rossi, Mario' }]);
    const e = await elaboraDati(dati, 'Tab ASMo.xlsx', 'verifica', undefined, undefined, undefined, { riferimento: null, errore: null });
    expect(e.previsione).toBeNull();
    expect(e.previsioneNonDisponibile).toEqual({ motivo: 'assente', dettaglio: '' });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(e.xlsx);
    expect(wb.getWorksheet('Previsione')).toBeUndefined();
    expect(wb.getWorksheet('Copertura')).toBeDefined();
  });
  it('riferimento illeggibile: nessuna previsione, motivo «errore» con il dettaglio', async () => {
    const dati = await xlsx([{ segnatura: SEG + '1' }]);
    const e = await elaboraDati(dati, 'Tab ASMo.xlsx', 'verifica', undefined, undefined, undefined, { riferimento: null, errore: 'manca «versione» 1' });
    expect(e.previsioneNonDisponibile).toEqual({ motivo: 'errore', dettaglio: 'manca «versione» 1' });
  });
  it('il foglio «Previsione» dell\'xlsx esiste con la data', async () => {
    const dati = await xlsx([{ segnatura: SEG + '1' }]);
    const e = await elaboraDati(dati, 'Tab ASMo.xlsx', 'verifica', undefined, undefined, undefined, disponibile);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(e.xlsx);
    expect(String(wb.getWorksheet('Previsione')!.getCell(1, 1).value)).toContain('2026-12-07');
  });
});

describe('scheda «Previsione d\'impatto»', () => {
  let radice: HTMLElement;
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
    radice = document.getElementById('app') as HTMLElement;
    URL.createObjectURL = vi.fn(() => 'blob:finto');
    URL.revokeObjectURL = vi.fn();
    impostaLingua('it');
  });
  const analizza = async (conPrevisione: boolean) => {
    const dati = await xlsx([{ segnatura: SEG + '1', persone: 'Rossi, Mario|Nuovo, Nome' }]);
    const elaboratore: typeof elaboratoreDiretto = async (f, m, p, s, x) => {
      const e = await elaboraDati(await f.arrayBuffer(), f.name, m, s, p, x, conPrevisione ? disponibile : { riferimento: null, errore: null });
      return e;
    };
    avvia(radice, elaboratore, allineaDiretto);
    const input = radice.querySelector<HTMLInputElement>('input[type=file][data-ruolo=tab]')!;
    Object.defineProperty(input, 'files', { value: [new File([dati], 'Tab ASMo.xlsx')], configurable: true });
    input.dispatchEvent(new Event('change', { bubbles: true }));
    [...radice.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Analizza')!.click();
    // la previsione sta nel suo passo della revisione
    await vi.waitFor(() => expect(radice.querySelector('[data-passo=previsione]')).not.toBeNull(), { timeout: 60000 });
    radice.querySelector<HTMLButtonElement>('[data-passo=previsione]')!.click();
    await vi.waitFor(() => expect(radice.querySelector('[data-ruolo=previsione]')).not.toBeNull(), { timeout: 60000 });
    return radice.querySelector<HTMLElement>('[data-ruolo=previsione]')!;
  };
  it('mostra la tabella per tipo, l\'attendibilità in chiaro e la data', async () => {
    const s = await analizza(true);
    expect(s.querySelector('h3')?.textContent).toBe('Previsione d’impatto');
    expect(s.textContent).toContain('2026-12-07');
    expect(s.querySelector('table')).not.toBeNull();
    expect(s.textContent).toMatch(/non verificata|plausibile|verificata/);
    expect(s.textContent).toContain('Nuovo, Nome');
  });
  it('senza riferimento mostra solo il messaggio', async () => {
    const s = await analizza(false);
    expect(s.querySelector('table')).toBeNull();
    expect(s.textContent).toMatch(/riferimento del portale/);
  });
  it('«nuove» è dichiarato un minimo, e un archivio senza buste non mostra «già presenti 0»', async () => {
    const s = await analizza(true);
    expect(s.textContent).toMatch(/Nuove \(almeno\)/);
    expect(s.textContent).not.toMatch(/già presenti 0, nuove 0/);
  });
  it('in inglese il titolo è tradotto', async () => {
    const s = await analizza(true);
    impostaLingua('en', radice);
    expect(s.querySelector('h3')?.textContent).toBe('Impact forecast');
  });
});
