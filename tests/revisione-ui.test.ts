// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Caso } from '../src/core/casi';
import { SCELTE_ARCHIVIO_VUOTE } from '../src/core/decisioni';
import { costruisciRevisione as costruisciReale } from '../src/ui/revisione';
import type { EsitoElaborazione } from '../src/ui/tipi-ui';

// la revisione parte dalla Panoramica; «Per tipo» e «Per busta» hanno le loro prove in revisione-pagine.test.ts
const costruisciRevisione = costruisciReale;
/** Apre un passo della revisione dal menu. */
const vai = (r: HTMLElement, passo: string) => r.querySelector<HTMLButtonElement>(`[data-passo="${passo}"]`)!.click();
const fasc = (riga: number, busta: string | null, fascicolo: string | null) => ({ riga, segnatura: `Arch, ${busta ?? 'x'}, ${fascicolo ?? ''}`, busta, fascicolo });
const casi: Caso[] = [
  { foglio: 'Tab', campo: 'persone', prima: "d'Africa, Ascia", proposta: "Africa, Ascia d'", certezza: 'probabile', regola: 'persona.particella',
    messaggio: 'La particella passa dopo il nome', celle: 2, applicata: true, fascicoli: [fasc(3, 'b.1', 'f.2'), fasc(9, 'b.2', 'f.7')] },
  { foglio: 'Tab', campo: 'estremoRemoto', prima: 'n.d.', proposta: null, certezza: 'dubbia', regola: 'data.non-disponibile',
    messaggio: 'Data non disponibile', celle: 1, applicata: false, fascicoli: [fasc(3, 'b.1', 'f.2')] },
  { foglio: 'Tab', campo: 'luogoConservazione', prima: 'Archivio Storico Diocesano di Napoli', proposta: 'Napoli', certezza: 'probabile', regola: 'luogo.lista',
    messaggio: 'Forma del luogo', celle: 2, applicata: true, fascicoli: [fasc(3, 'b.1', 'f.2'), fasc(9, 'b.2', 'f.7')] },
];
const esito = (): EsitoElaborazione => ({
  nomeFile: 'x.xlsx', modalita: 'verifica', fogli: [], applicati: 12, daDecidere: 3, riepilogo: [], xlsx: new ArrayBuffer(0), xlsxPulito: new ArrayBuffer(0), xlsxEvidenziato: new ArrayBuffer(0), nomeRapporto: 'x.rapporto.xlsx', localitaCsv: '',
  sintesi: { casiApplicati: 0, casiDaDecidere: 0, casiSenzaProposta: 0, luoghi: 0, luoghiDaAggiungere: 0, luoghiDaVerificare: 0 },
  revisione: { casi, fogli: [{ nomeFoglio: 'Tab', fascicoli: 20, buste: [{ busta: 'b.1', fascicoli: 8 }, { busta: 'b.2', fascicoli: 12 }] }], segnalibro: null, sicure: [], sicurePerBusta: [] },
  nomeSuggerito: 'x.corretto.xlsx', nomeLocalita: 'x.localita.csv', previsione: null, previsioneNonDisponibile: { motivo: 'assente', dettaglio: '' },
});

let r: HTMLElement;
const scarica = vi.fn(async (_s: unknown, _sl: unknown, _quale: string) => undefined);


beforeEach(() => {
  localStorage.clear(); // l'interruttore delle scorciatoie si ricorda tra una pagina e l'altra
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined); // jsdom non lo implementa
  scarica.mockClear();
  document.body.innerHTML = '';
  r = costruisciRevisione(esito(), SCELTE_ARCHIVIO_VUOTE, { scarica });
  document.body.append(r);
});


describe('revisione a pagine: guscio e pagine fisse (10/12)', () => {
  const passi = () => [...r.querySelectorAll<HTMLButtonElement>('.rev-passo')].map((b) => b.dataset.passo);
  const titolo = () => r.querySelector('.rev-titolo')!.textContent;

  it('si apre sulla Panoramica, con il menu dei passi e il passo corrente segnato', () => {
    document.body.innerHTML = '';
    r = costruisciReale(esito(), SCELTE_ARCHIVIO_VUOTE, { scarica });
    document.body.append(r);
    expect(titolo()).toBe('Panoramica');
    expect(passi()).toEqual(['panoramica', 'luogo', 'tipi', 'buste', 'previsione', 'scarico']);
    expect(r.querySelector('[aria-current="step"]')!.getAttribute('data-passo')).toBe('panoramica');
    expect(r.textContent).toMatch(/2 fascicoli con almeno un caso da rivedere/);
  });

  it('la Panoramica offre le due schede di lavoro e non apre nessuna pagina da sola', () => {
    document.body.innerHTML = '';
    r = costruisciReale(esito(), SCELTE_ARCHIVIO_VUOTE, { scarica });
    document.body.append(r);
    expect([...r.querySelectorAll('.rev-scheda')].map((x) => x.getAttribute('data-modo'))).toEqual(['tipi', 'buste']);
    expect(r.querySelector('.rev-scheda.ultima')).toBeNull();
    r.querySelector<HTMLButtonElement>('.rev-scheda[data-modo="buste"] .rev-apri')!.click();
    expect(titolo()).toMatch(/Per busta/);
    expect(localStorage.getItem('tabor-limae-revisione-modo')).toBe('buste');
  });

  it('l’ultimo modo usato evidenzia la scheda ma non apre la pagina', () => {
    localStorage.setItem('tabor-limae-revisione-modo', 'tipi');
    document.body.innerHTML = '';
    r = costruisciReale(esito(), SCELTE_ARCHIVIO_VUOTE, { scarica });
    document.body.append(r);
    expect(titolo()).toBe('Panoramica');
    expect(r.querySelector('.rev-scheda.ultima')!.getAttribute('data-modo')).toBe('tipi');
  });

  it('«Avanti» porta al passo seguente; sulla Panoramica è il pulsante primario e «Indietro» è spento', () => {
    document.body.innerHTML = '';
    r = costruisciReale(esito(), SCELTE_ARCHIVIO_VUOTE, { scarica });
    document.body.append(r);
    expect(r.querySelector<HTMLButtonElement>('.rev-indietro')!.disabled).toBe(true);
    const avanti = r.querySelector<HTMLButtonElement>('.rev-avanti')!;
    expect(avanti.classList.contains('primario')).toBe(true);
    avanti.click();
    expect(titolo()).toMatch(/Luogo di conservazione/);
    expect(r.querySelector<HTMLButtonElement>('.rev-indietro')!.disabled).toBe(false);
  });

  it('a ogni cambio di pagina il fuoco va al titolo', () => {
    document.body.innerHTML = '';
    r = costruisciReale(esito(), SCELTE_ARCHIVIO_VUOTE, { scarica });
    document.body.append(r);
    vai(r, 'scarico');
    expect(document.activeElement).toBe(r.querySelector('.rev-titolo'));
  });

  it('lo Scarico ha i pulsanti di scarico e dice che cosa resta', () => {
    document.body.innerHTML = '';
    r = costruisciReale(esito(), SCELTE_ARCHIVIO_VUOTE, { scarica });
    document.body.append(r);
    vai(r, 'scarico');
    expect(r.querySelector('.rev-scarico .scarica-menu')).not.toBeNull();
    expect(r.querySelector('.rev-pagina')!.textContent).toMatch(/Se scarichi ora/);
    expect(r.querySelector('.rev-avanti')).toBeNull();
  });

  it('la Previsione, se c’è, sta nel suo passo e non altrove', () => {
    const prev = document.createElement('section');
    prev.className = 'previsione';
    document.body.innerHTML = '';
    r = costruisciReale(esito(), SCELTE_ARCHIVIO_VUOTE, { scarica }, prev);
    document.body.append(r);
    expect(r.querySelector('.previsione')).toBeNull();
    vai(r, 'previsione');
    expect(r.querySelector('.previsione')).toBe(prev);
  });

  it('senza casi restano Panoramica, Previsione e Scarico', () => {
    const e = esito();
    e.revisione.casi = [];
    document.body.innerHTML = '';
    r = costruisciReale(e, SCELTE_ARCHIVIO_VUOTE, { scarica });
    document.body.append(r);
    expect(passi()).toEqual(['panoramica', 'previsione', 'scarico']);
    expect(r.textContent).toMatch(/Non ci sono casi da decidere/);
  });
});

describe('Panoramica: le sicure sono «già nel file» solo se il file cambia', () => {
  const tessere = (modalita: 'verifica' | 'correggi', applicati = 12) => {
    document.body.innerHTML = '';
    r = costruisciReale({ ...esito(), modalita, applicati }, SCELTE_ARCHIVIO_VUOTE, { scarica });
    document.body.append(r);
    return r.querySelector('.riepilogo')!.textContent!;
  };
  it('«solo controllo»: da applicare, non già nel file', () => {
    const testo = tessere('verifica');
    expect(testo).toContain('12 correzioni sicure da applicare');
    expect(testo).not.toContain('già nel file');
  });
  it('«solo controllo», una sola: al singolare', () => {
    expect(tessere('verifica', 1)).toContain('1 correzione sicura da applicare');
  });
  it('«correggi»: già nel file', () => {
    expect(tessere('correggi')).toContain('12 correzioni sicure già nel file');
  });
});
