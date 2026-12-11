// @vitest-environment jsdom
import { xlsxDi } from './fixtures/xlsx';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ExcelJS from 'exceljs';
import { avvia } from '../src/ui/main';
import { allineaDiretto, elaboratoreDiretto } from '../src/ui/elabora-diretto';
import { INTESTAZIONI_VECCHIO_MODENA } from './fixtures/intestazioni';

type Cella = string | number | null;

async function xlsx(fogli: { nome: string; righe: Cella[][] }[]): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  for (const f of fogli) {
    const ws = wb.addWorksheet(f.nome);
    f.righe.forEach((r, i) => r.forEach((v, c) => { if (v !== null) ws.getCell(i + 1, c + 1).value = v; }));
  }
  return new Uint8Array((await wb.xlsx.writeBuffer()) as ArrayBuffer).buffer;
}

async function tabModena(): Promise<ArrayBuffer> {
  const h: Cella[] = [...INTESTAZIONI_VECCHIO_MODENA.slice(0, 36)];
  const col = (n: string) => INTESTAZIONI_VECCHIO_MODENA.indexOf(n);
  const riga = (seg: string, lingua: string): Cella[] => {
    const r: Cella[] = h.map(() => null);
    r[col('Segnatura')] = seg;
    r[col('Lingua')] = lingua;
    return r;
  };
  return xlsx([{ nome: 'Processi', righe: [h, riga('b. 1', 'Italiano|Latino'), riga('b. 2', 'italiano')] }]);
}

const file = (dati: BlobPart, nome: string) => new File([dati], nome);

let radice: HTMLElement;
let rifiuti: unknown[];
const onRifiuto = (e: PromiseRejectionEvent | Event) => rifiuti.push(e);

beforeEach(() => {
  document.body.innerHTML = '<div id="app"></div>';
  radice = document.getElementById('app') as HTMLElement;
  rifiuti = [];
  process.on('unhandledRejection', onRifiuto);
  URL.createObjectURL = vi.fn(() => 'blob:finto');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  process.off('unhandledRejection', onRifiuto);
  vi.restoreAllMocks();
});

const q = <T extends Element = HTMLElement>(s: string) => radice.querySelector<T>(s);
const bottone = (testo: string) =>
  [...radice.querySelectorAll('button')].find((b) => b.textContent?.trim() === testo) as HTMLButtonElement | undefined;
const stato = () => q('[aria-live]')?.textContent ?? '';

function scegli(input: HTMLInputElement, f: File | File[]) {
  Object.defineProperty(input, 'files', { value: Array.isArray(f) ? f : [f], configurable: true });
  input.dispatchEvent(new Event('change', { bubbles: true }));
}
const inputFile = () => q<HTMLInputElement>('input[type=file][data-ruolo=tab]') as HTMLInputElement;
/** Apre il menu del pulsante di download e preme la voce che comincia con il testo dato. */
const dalMenu = (inizio: string) => {
  q<HTMLButtonElement>('.scarica-menu .freccia')!.click();
  const voce = [...radice.querySelectorAll<HTMLButtonElement>('.scarica-menu [role=menuitem]')].find((b) => b.textContent?.trim().startsWith(inizio));
  expect(voce, `voce «${inizio}» nel menu`).toBeDefined();
  voce!.click();
};
const aspetta = (cond: () => boolean) => vi.waitFor(() => expect(cond()).toBe(true), { timeout: 15000 });
const anteprima = () => q('[data-ruolo=anteprima]');
/** I pulsanti di scarico stanno nell'ultimo passo della revisione. */
const aScarico = () => q<HTMLButtonElement>('[data-passo="scarico"]')!.click();

/** Si corregge, a meno che si chieda `controllo`: la casella «Solo controllo, senza modificare». */
async function analizza(f: File, modo?: 'controllo') {
  scegli(inputFile(), f);
  if (modo) (radice.querySelector('#solo-controllo') as HTMLInputElement).click();
  bottone('Analizza')!.click();
  await aspetta(() => anteprima() !== null || /Il file|Non riesco|Nel file|vuoto|scegli/i.test(stato()));
}

describe('pagina', () => {
  beforeEach(() => avvia(radice, elaboratoreDiretto, allineaDiretto));

  it('si monta con la casella «Solo controllo» spenta (si corregge) e senza pulsante di scaricamento', () => {
    expect(radice.querySelector<HTMLInputElement>('#solo-controllo')!.checked).toBe(false);
    expect(radice.querySelector('input[type=radio]')).toBeNull();
    expect(radice.textContent).toContain('Solo controllo, senza modificare');
    expect(bottone('Analizza')).toBeDefined();
    expect(bottone('Scarica il file corretto')).toBeUndefined();
    expect(radice.querySelectorAll('label').length).toBeGreaterThan(1);
  });

  it('scelto il file, la zona si riduce a una riga con il nome e «Cambia file»', async () => {
    const zona = q('.zona')!;
    expect(zona.classList.contains('compatta')).toBe(false);
    scegli(inputFile(), file(await tabModena(), 'ASMo Tab.xlsx'));
    await aspetta(() => /File pronto/.test(stato()));
    expect(zona.classList.contains('compatta')).toBe(true);
    expect(zona.textContent).toContain('ASMo Tab.xlsx');
    expect(zona.textContent).toContain('Cambia file');
  });

  it('il logo in alto riporta all’inizio: file tolto, zona e messaggio come alla prima apertura', async () => {
    const zona = q('.zona')!;
    scegli(inputFile(), file(await tabModena(), 'ASMo Tab.xlsx'));
    await aspetta(() => /File pronto/.test(stato()));
    q<HTMLButtonElement>('header .casa')!.click();
    expect(zona.classList.contains('compatta')).toBe(false);
    expect(zona.textContent).toContain('Scegli un file .xlsx');
    expect(stato()).toBe('');
    bottone('Analizza')!.click();
    expect(stato()).toMatch(/Scegli prima un file/);
  });

  it('con un’analisi aperta il logo chiede conferma: «annulla» lascia tutto, «ok» torna all’inizio', async () => {
    await analizza(file(await tabModena(), 'ASMo Tab.xlsx'), 'controllo');
    const conferma = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    q<HTMLButtonElement>('header .casa')!.click();
    expect(conferma).toHaveBeenCalledTimes(1);
    expect(anteprima()).not.toBeNull();
    q<HTMLButtonElement>('header .casa')!.click();
    expect(anteprima()).toBeNull();
    expect(q('.zona')!.classList.contains('compatta')).toBe(false);
  });

  it('analizza un xlsx e mostra anteprima, conteggi e pulsante del rapporto', async () => {
    await analizza(file(await tabModena(), 'ASMo Tab.xlsx'), 'controllo');
    const a = anteprima()!;
    expect(a).not.toBeNull();
    expect(a.textContent).toContain('ASMo Tab.xlsx');
    expect(a.textContent).toContain('Processi');
    expect(a.textContent).toContain('vecchio-modena');
    expect(a.textContent).toMatch(/il file non cambia/i);
    expect(a.querySelectorAll('table').length).toBeGreaterThan(0);
    aScarico();
    expect(bottone('Scarica il rapporto')).toBeDefined();
    expect(bottone('Scarica il file corretto')).toBeUndefined(); // in «solo controllo» il file non cambia: niente file pulito
    expect(stato()).toMatch(/Solo controllo: il file non cambia/);
    expect(rifiuti).toEqual([]);
  });

  it('Scarica il rapporto usa il nome .rapporto.xlsx, poi libera l’URL', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'], shouldAdvanceTime: true });
    try {
      await analizza(file(await tabModena(), 'ASMo Tab.xlsx'), 'controllo');
      aScarico();
      const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
        expect(this.download).toBe('ASMo Tab.rapporto.xlsx');
      });
      bottone('Scarica il rapporto')!.click();
      await vi.waitFor(() => expect(click).toHaveBeenCalledTimes(1), { timeout: 15000 });
      await vi.advanceTimersByTimeAsync(5000);
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:finto');
    } finally {
      vi.useRealTimers();
    }
  });

  it('di norma corregge: cambia nome del file, parole dell’anteprima e riga d’esito', async () => {
    await analizza(file(await tabModena(), 'ASMo Tab.xlsx'));
    expect(anteprima()!.textContent).not.toMatch(/il file non cambia/i);
    expect(anteprima()!.textContent).toMatch(/corrett/i);
    expect(stato()).toMatch(/correzion[ei] applicat[ae]\./);
    expect(stato()).toMatch(/caso da decidere|casi da decidere|Nessun caso da decidere/);
    expect(q('#stato')!.className).toBe('esito');
    aScarico();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe('ASMo Tab.corretto.xlsx');
    });
    bottone('Scarica il file corretto')!.click();
    await vi.waitFor(() => expect(click).toHaveBeenCalled(), { timeout: 15000 });
  });

  it('la riga d’esito non dà il numero dei casi da decidere: invecchierebbe a ogni scelta', async () => {
    const dati = await xlsxDi([{ Segnatura: 'B. 1', Titolo: 'T', 'Estremo remoto': 'boh' }]);
    await analizza(file(dati, 'Con casi.xlsx'));
    expect(stato()).toMatch(/decidi i casi/i);
    expect(stato()).not.toMatch(/\d+ cas[oi] da decidere/);
  });

  it('il menu del pulsante offre le correzioni evidenziate, il rapporto e le località', async () => {
    await analizza(file(await tabModena(), 'ASMo Tab.xlsx'));
    aScarico();
    const menu = q('.scarica-menu .menu')!;
    expect(menu.hasAttribute('hidden')).toBe(true);
    q<HTMLButtonElement>('.scarica-menu .freccia')!.click();
    expect(menu.hasAttribute('hidden')).toBe(false);
    const voci = [...menu.querySelectorAll('[role=menuitem]')].map((b) => b.querySelector('strong')!.textContent);
    expect(voci).toEqual(['Salva bozza', 'Con le correzioni evidenziate', 'Rapporto completo', 'Elenco delle località (CSV)']); // «Salva bozza» la mostra solo il telefono
    const nomi: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { nomi.push(this.download); });
    dalMenu('Con le correzioni evidenziate');
    await vi.waitFor(() => expect(nomi).toEqual(['ASMo Tab.evidenziato.xlsx']), { timeout: 15000 });
    dalMenu('Rapporto completo');
    await vi.waitFor(() => expect(nomi).toEqual(['ASMo Tab.evidenziato.xlsx', 'ASMo Tab.rapporto.xlsx']), { timeout: 15000 });
  });

  it('una colonna fuori modello è dichiarata: non entra nel file corretto, resta nel rapporto', async () => {
    const h: Cella[] = [...INTESTAZIONI_VECCHIO_MODENA.slice(0, 36), 'Soggetto conservatore'];
    const r = (seg: string): Cella[] => { const v: Cella[] = h.map(() => null); v[INTESTAZIONI_VECCHIO_MODENA.indexOf('Segnatura')] = seg; v[36] = 'Archivio Tal dei Tali'; return v; };
    const dati = await xlsx([{ nome: 'Processi', righe: [h, r('b. 1'), r('b. 2')] }]);
    await analizza(file(dati, 'fuori.xlsx'));
    const avviso = q('[data-ruolo=colonne-fuori]')!;
    expect(avviso.textContent).toContain('«Soggetto conservatore»');
    expect(avviso.textContent).toContain('Colonne non mappate');
    expect(avviso.textContent).toMatch(/non entra nel file corretto/);
    // in «solo controllo» non c'è un file corretto: niente avviso
    document.body.innerHTML = '<div id="app"></div>';
    radice = document.getElementById('app') as HTMLElement;
    avvia(radice, elaboratoreDiretto, allineaDiretto);
    await analizza(file(dati, 'fuori.xlsx'), 'controllo');
    expect(q('[data-ruolo=colonne-fuori]')).toBeNull();
  });

  it('.txt, .xls e .csv: messaggio in italiano, nessuna analisi', async () => {
    for (const n of ['note.txt', 'vecchio.xls', 'dati.csv']) {
      scegli(inputFile(), file('abc', n));
      bottone('Analizza')!.click();
      await aspetta(() => /deve essere un \.xlsx/.test(stato()));
      expect(anteprima()).toBeNull();
      expect(bottone('Scarica il file corretto')).toBeUndefined();
    }
    expect(rifiuti).toEqual([]);
  });

  it('senza file: invita a sceglierne uno', async () => {
    bottone('Analizza')!.click();
    await aspetta(() => /scegli/i.test(stato()));
    expect(anteprima()).toBeNull();
  });

  it('file vuoto', async () => {
    scegli(inputFile(), file('', 'vuoto.xlsx'));
    bottone('Analizza')!.click();
    await aspetta(() => /vuoto/i.test(stato()));
    expect(anteprima()).toBeNull();
  });

  it('xlsx corrotto: «Non riesco a leggere il file»', async () => {
    await analizza(file('questo non è uno zip', 'rotto.xlsx'));
    expect(stato()).toContain('Non riesco a leggere il file');
    expect(anteprima()).toBeNull();
    expect(rifiuti).toEqual([]);
  });

  it('xlsx senza foglio Tab: dice che manca la colonna Segnatura e che gli altri fogli non sono toccati', async () => {
    await analizza(file(await xlsx([{ nome: 'Altro', righe: [['a', 'b'], ['1', '2']] }]), 'altro.xlsx'));
    expect(stato()).toMatch(/nessun foglio/i);
    expect(stato()).toContain('Segnatura');
    expect(stato()).toMatch(/non ho elaborato né toccato/i);
    expect(anteprima()).toBeNull();
    expect(bottone('Scarica il file corretto')).toBeUndefined();
  });

  it('una seconda analisi sostituisce la prima', async () => {
    await analizza(file(await tabModena(), 'primo.xlsx'));
    expect(anteprima()!.textContent).toContain('primo.xlsx');
    scegli(inputFile(), file(await tabModena(), 'secondo.xlsx'));
    bottone('Analizza')!.click();
    await aspetta(() => anteprima()?.textContent?.includes('secondo.xlsx') === true);
    expect(radice.querySelectorAll('[data-ruolo=anteprima]')).toHaveLength(1);
    expect(radice.textContent).not.toContain('primo.xlsx');
    aScarico();
    expect(radice.querySelectorAll('button')).toHaveLength([...new Set([...radice.querySelectorAll('button')])].length);
    expect([...radice.querySelectorAll('button')].filter((b) => b.textContent === 'Scarica il file corretto')).toHaveLength(1);
  });

  it('l\u2019intestazione ha il logo di InquisitioNET a sinistra e «Tabor Limae» con l\u2019icona al centro', () => {
    const inq = radice.querySelector<HTMLImageElement>('header .inq img')!;
    expect(inq.getAttribute('alt')).toBe('InquisitioNET');
    expect(radice.querySelector('header h1')!.textContent).toBe('TaborLimae');
    expect(radice.querySelectorAll('header .casa img.logo')).toHaveLength(1);
  });

  it('un nome file ostile resta testo: nessun elemento creato', async () => {
    const ostile = '<img src=x onerror=alert(1)>.xlsx';
    await analizza(file(await tabModena(), ostile));
    expect(radice.querySelector('main img')).toBeNull();
    expect(anteprima()!.textContent).toContain(ostile);
    expect(radice.innerHTML).not.toContain('<img src=x');
  });

  it('un nome ostile compare come testo anche nell’errore', async () => {
    await analizza(file('x', '<img src=x onerror=alert(1)>.txt'));
    expect(radice.querySelector('main img')).toBeNull();
  });

  it('il pulsante Analizza è disabilitato durante il lavoro e c’è l’indicatore di avanzamento', async () => {
    let sblocca!: () => void;
    const lento: typeof elaboratoreDiretto = async (f, m, p, s) => {
      p?.(1, 4);
      await new Promise<void>((ok) => { sblocca = ok; });
      return elaboratoreDiretto(f, m, p, s);
    };
    document.body.innerHTML = '<div id="app"></div>';
    radice = document.getElementById('app') as HTMLElement;
    avvia(radice, lento);
    scegli(inputFile(), file(await tabModena(), 'a.xlsx'));
    bottone('Analizza')!.click();
    await aspetta(() => bottone('Analizza')!.disabled);
    expect(radice.querySelector('progress')).not.toBeNull();
    sblocca();
    await aspetta(() => anteprima() !== null);
    expect(bottone('Analizza')!.disabled).toBe(false);
  });

  it('cambiare modalità durante l’analisi scarta il risultato vecchio e riabilita Analizza', async () => {
    let sblocca!: () => void;
    const lento: typeof elaboratoreDiretto = async (f, m, p, s) => {
      await new Promise<void>((ok) => { sblocca = ok; });
      return elaboratoreDiretto(f, m, p, s);
    };
    document.body.innerHTML = '<div id="app"></div>';
    radice = document.getElementById('app') as HTMLElement;
    avvia(radice, lento);
    scegli(inputFile(), file(await tabModena(), 'a.xlsx'));
    bottone('Analizza')!.click();
    await aspetta(() => bottone('Analizza')!.disabled);
    q<HTMLInputElement>('#solo-controllo')!.click();
    expect(bottone('Analizza')!.disabled).toBe(false);
    sblocca();
    await new Promise((r) => setTimeout(r, 300));
    expect(anteprima()).toBeNull();
  });

  it('un elaboratore che fallisce mostra un messaggio, senza eccezioni', async () => {
    document.body.innerHTML = '<div id="app"></div>';
    radice = document.getElementById('app') as HTMLElement;
    avvia(radice, async () => { throw new Error('boom'); });
    scegli(inputFile(), file(await tabModena(), 'a.xlsx'));
    bottone('Analizza')!.click();
    await aspetta(() => /non è riuscita|imprevist|andato storto/i.test(stato()));
    expect(bottone('Analizza')!.disabled).toBe(false);
    expect(rifiuti).toEqual([]);
  });
});

describe('riprendere da una bozza', () => {
  beforeEach(() => avvia(radice, elaboratoreDiretto, allineaDiretto));

  it('decisioni.yaml malformato: errore chiaro, analisi non avviata con quello', async () => {
    scegli(inputFile(), [file(await tabModena(), 'a.xlsx'), file('lingua: [non, chiuso', 'decisioni.yaml')]);
    await aspetta(() => /non si può usare/i.test(stato()));
    expect(stato()).toMatch(/decisioni\.yaml/);
  });

  it('decisioni.yaml con struttura sbagliata: errore', async () => {
    scegli(inputFile(), [file(await tabModena(), 'a.xlsx'), file('- una\n- lista\n', 'decisioni.yaml')]);
    await aspetta(() => /atteso un elenco di chiavi e valori|non si può usare/.test(stato()));
  });

  it('senza il file originale: dice di trascinarli insieme', async () => {
    scegli(inputFile(), file('lingua: {}\n', 'decisioni.yaml'));
    await aspetta(() => /Manca il file originale/.test(stato()));
  });

  it('non c’è più una sezione «Decisioni» con file da scegliere e da scaricare', () => {
    expect(radice.textContent).not.toContain('Decisioni (facoltativo)');
    expect(bottone('Scarica decisioni')).toBeUndefined();
  });

  it('decisioni valide trascinate col file: arrivano al motore', async () => {
    const sorgenti: unknown[] = [];
    document.body.innerHTML = '<div id="app"></div>';
    radice = document.getElementById('app') as HTMLElement;
    avvia(radice, (f, m, p, s) => { sorgenti.push(s); return elaboratoreDiretto(f, m, p, s); });
    const testo = 'lingua:\n  "Italiano|Latino": "italiano; latino"\n';
    scegli(inputFile(), [file(await tabModena(), 'a.xlsx'), file(testo, 'mie.yaml')]);
    await aspetta(() => /Riprendo dal lavoro salvato in «mie\.yaml»/.test(stato()));
    bottone('Analizza')!.click();
    await aspetta(() => anteprima() !== null);
    expect((sorgenti[0] as Record<string, string>)['decisioni.yaml']).toBe(testo);
  });

  const compilato = (decisioni: Cella[][] | null, localita: Cella[][] | null = null) =>
    xlsx([
      ...(decisioni ? [{ nome: 'Decisioni', righe: decisioni }] : []),
      ...(localita ? [{ nome: 'Località', righe: localita }] : []),
    ]);
  const TD: Cella[] = ['campo', 'forma originale', 'proposta', 'predefinito', 'scelta', 'celle', 'regola', 'perché'];
  const TL: Cella[] = ['luogo', 'fascicoli', 'latitudine', 'longitudine', 'stato'];

  it('un xlsx compilato sostituisce le decisioni e le scelte sui luoghi, e arriva al motore', async () => {
    const visti: { s: unknown; x: unknown }[] = [];
    document.body.innerHTML = '<div id="app"></div>';
    radice = document.getElementById('app') as HTMLElement;
    avvia(radice, (f, m, p, s, x) => { visti.push({ s, x }); return elaboratoreDiretto(f, m, p, s, x); });
    const dati = await compilato(
      [TD, ['lingua', 'Italiano|Latino', null, 'applicata', 'italiano; latino', 1, 'r', 'm']],
      [TL, ['Atlantide', 1, '36,5', '-25,1', 'verificato']],
    );
    scegli(inputFile(), [file(await tabModena(), 'a.xlsx'), file(dati, 'a.bozza.xlsx')]);
    await aspetta(() => /Riprendo dal lavoro salvato/.test(stato()));
    bottone('Analizza')!.click();
    await aspetta(() => anteprima() !== null);
    expect(visti[0]?.x).toEqual({
      manuali: { Atlantide: { stato: 'verificato', lat: 36.5, lon: -25.1 } },
      corrette: [],
      scelte: { comuni: { lingua: { 'Italiano|Latino': 'italiano; latino' } }, perFoglio: {}, fascicoli: {} },
      segnalibro: null,
      produci: [],
    });
  });

  it('un xlsx che non è un output del tool: errore chiaro, decisioni in uso invariate', async () => {
    scegli(inputFile(), [file(await tabModena(), 'a.xlsx'), file(await tabModena(), 'altro.bozza.xlsx')]);
    await aspetta(() => /non si può usare/.test(stato()));
    expect(stato()).toMatch(/Decisioni.*Località/);
  });

  it('dopo l’analisi il menu offre l’elenco delle località (CSV) e il file ha l’intestazione', async () => {
    avvia(radice, elaboratoreDiretto, allineaDiretto);
    await analizza(file(await tabModena(), 'a.xlsx'));
    aScarico();
    let scaricato = '';
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe('a.localita.csv');
    });
    (URL.createObjectURL as ReturnType<typeof vi.fn>).mockImplementation((b: Blob) => { void b.text().then((x) => (scaricato = x)); return 'blob:c'; });
    dalMenu('Elenco delle località (CSV)');
    await aspetta(() => scaricato.includes('luogo,fascicoli,latitudine,longitudine,stato'));
  });
});
