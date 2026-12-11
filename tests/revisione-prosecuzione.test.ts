// @vitest-environment jsdom
// Dopo aver chiuso un tipo o una busta: dove si prosegue, che cosa dice la barra, che cosa mostra la mappa a sinistra.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Caso } from '../src/core/casi';
import { SCELTE_ARCHIVIO_VUOTE } from '../src/core/decisioni';
import { costruisciRevisione } from '../src/ui/revisione';
import type { EsitoElaborazione } from '../src/ui/tipi-ui';

const f = (riga: number, busta: string | null, fascicolo: string) => ({ riga, segnatura: `Arch, ${busta}, ${fascicolo}`, busta, fascicolo });
const caso = (campo: Caso['campo'], regola: string, prima: string, proposta: string | null, certezza: Caso['certezza'], fascicoli: Caso['fascicoli']): Caso =>
  ({ foglio: 'Tab', campo, prima, proposta, certezza, regola, messaggio: 'm', celle: fascicoli.length, applicata: certezza === 'probabile', fascicoli });
const CASI: Caso[] = [
  caso('persone', 'persona.varianti', 'Rossi, M.', 'Rossi, Mario', 'probabile', [f(2, 'b.1', 'f.1'), f(9, 'b.2', 'f.4')]),
  caso('persone', 'persona.particella', "d'Africa, Ascia", "Africa, Ascia d'", 'probabile', [f(3, 'b.1', 'f.2'), f(9, 'b.2', 'f.4')]),
  caso('estremoRemoto', 'data.non-disponibile', 'n.d.', null, 'dubbia', [f(3, 'b.1', 'f.2')]),
  caso('luoghiCitati', 'luogo.estero', 'Lione', 'Lione (Francia)', 'probabile', [f(2, 'b.1', 'f.1'), f(30, 'b.3', 'f.9')]),
  caso('luoghiCitati', 'luogo.lista', 'napoli', 'Napoli', 'probabile', [f(2, 'b.1', 'f.1')]),
];
const sic = (campo: Caso['campo'], regola: string) => ({ foglio: 'Tab', regola, campo, celle: 5, fascicoli: 5, coppie: [{ prima: 'a  b', dopo: 'a b', celle: 5 }], omesse: 0 });
const esito = (): EsitoElaborazione => ({
  nomeFile: 'x.xlsx', modalita: 'correggi', fogli: [], applicati: 12, daDecidere: 5, riepilogo: [], xlsx: new ArrayBuffer(0), xlsxPulito: new ArrayBuffer(0), xlsxEvidenziato: new ArrayBuffer(0), nomeRapporto: 'x.rapporto.xlsx', localitaCsv: '',
  sintesi: { casiApplicati: 0, casiDaDecidere: 0, casiSenzaProposta: 0, luoghi: 0, luoghiDaAggiungere: 0, luoghiDaVerificare: 0 },
  revisione: { casi: CASI, fogli: [{ nomeFoglio: 'Tab', fascicoli: 30, buste: [{ busta: 'b.1', fascicoli: 10 }, { busta: 'b.2', fascicoli: 10 }, { busta: 'b.3', fascicoli: 10 }] }], segnalibro: null,
    sicure: [sic('titolo', 'spazi.doppi'), sic('segnatura', 'punto.finale')], sicurePerBusta: [] },
  nomeSuggerito: 'x.corretto.xlsx', nomeLocalita: 'x.localita.csv', previsione: null, previsioneNonDisponibile: { motivo: 'assente', dettaglio: '' },
});

let r: HTMLElement;
const scarica = vi.fn(async () => undefined);
const vai = (passo: string) => r.querySelector<HTMLButtonElement>(`[data-passo="${passo}"]`)!.click();
const btn = (t: string) => [...r.querySelectorAll('button')].find((b) => b.textContent?.trim() === t) as HTMLButtonElement;
const riga = (regola: string) => r.querySelector<HTMLElement>(`.rev-tipo[data-tipo$="|${regola}"]`)!;
const apri = (regola: string) => riga(regola).querySelector<HTMLButtonElement>('.rev-apri-tipo')!.click();
const titolo = () => r.querySelector('.rev-titolo')!.textContent!;
const menu = (passo: string) => r.querySelector(`[data-passo="${passo}"]`)!.textContent!;
const contatore = () => r.querySelector('.rev-contatore')!.textContent!;
const tick = () => new Promise((ok) => setTimeout(ok, 20)); // jsdom manda «popstate» in modo asincrono

const avanti = () => r.querySelector<HTMLButtonElement>('.rev-avanti')!;
const stato = () => r.querySelector('.rev-barra-stato')?.textContent ?? null;
const voci = () => [...r.querySelectorAll<HTMLElement>('.rev-unita-voce')];
const apriBusta = (nome: string) => [...r.querySelectorAll<HTMLButtonElement>('.rev-busta')].find((b) => b.dataset.busta === JSON.stringify(nome))!.click();

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  document.body.innerHTML = '';
  r = costruisciRevisione(esito(), SCELTE_ARCHIVIO_VUOTE, { scarica });
  document.body.append(r);
});
afterEach(() => vi.restoreAllMocks());

describe('dopo aver chiuso un tipo', () => {
  beforeEach(() => { vai('tipi'); apri('data.non-disponibile'); });

  it('finché il tipo ha casi aperti la barra dice a che punto è e il pulsante è secondario', () => {
    expect(stato()).toBe('Questo tipo: 0 di 1 decisi');
    expect(avanti().classList.contains('primario')).toBe(false);
  });

  it('chiuso il tipo, la barra lo dice e l’unico pulsante primario porta al prossimo tipo da decidere', () => {
    btn('Mantieni il valore').click();
    expect(stato()).toBe('✓ Tipo completato');
    expect(avanti().classList.contains('primario')).toBe(true);
    expect(avanti().textContent).toMatch(/^Continua: .* \(\d+ da decidere\) →$/);
    expect(r.querySelectorAll('.rev-barra .primario')).toHaveLength(1);
    avanti().click();
    expect(titolo()).not.toMatch(/Data non disponibile|Estremo remoto/);
    expect(r.querySelector('.rev-casi')).not.toBeNull();
  });

  it('non propone mai «Per busta», che mostra gli stessi casi', () => {
    btn('Mantieni il valore').click();
    expect(avanti().textContent).not.toMatch(/Per busta/);
    btn('Torna all’elenco').click();
    expect(avanti().textContent).not.toMatch(/Per busta/);
  });

  it('la mappa a sinistra segna ✓ il tipo chiuso e il punto in cui si è', () => {
    expect(voci()).toHaveLength(5); // i tipi con casi: i due con sole correzioni sicure non si aprono
    const qui = voci().find((v) => v.getAttribute('aria-current') === 'page')!;
    expect(qui.classList.contains('finita')).toBe(false);
    btn('Mantieni il valore').click();
    const dopo = voci().find((v) => v.getAttribute('aria-current') === 'page')!;
    expect(dopo.classList.contains('finita')).toBe(true);
    expect(dopo.textContent).toMatch(/^✓/);
  });

  it('un clic sulla mappa porta a quel tipo', () => {
    const altra = voci().find((v) => v.getAttribute('aria-current') !== 'page')!;
    altra.click();
    expect(titolo()).toBe(altra.querySelector('.nome')!.textContent);
  });

  it('chiusi tutti i tipi, l’avanti porta alla previsione e dice che è tutto deciso', () => {
    for (let i = 0; i < 20 && r.querySelector('.rev-barra-stato') && !/Tutti i casi/.test(stato() ?? ''); i++) {
      btn('Mantieni tutto il gruppo').click();
      const a = avanti().textContent!;
      if (/Continua: /.test(a)) avanti().click(); else break;
    }
    expect(avanti().textContent).toMatch(/Avanti: Previsione/);
    expect(avanti().classList.contains('primario')).toBe(true);
  });
});

describe('dopo aver chiuso una busta', () => {
  it('stessa cosa per busta: stato nella barra, ✓ nella mappa, prossima busta da fare', () => {
    vai('buste');
    apriBusta('b.3');
    expect(stato()).toMatch(/^Questa busta: 0 di \d+ decisi$/);
    btn('Mantieni tutto il gruppo').click();
    expect(stato()).toBe('✓ Busta completata');
    expect(avanti().classList.contains('primario')).toBe(true);
    expect(avanti().textContent).toMatch(/^Continua: b\.\d/);
    expect(voci().find((v) => v.getAttribute('aria-current') === 'page')!.classList.contains('finita')).toBe(true);
  });

  it('nell’elenco delle buste quelle chiuse dicono «tutti decisi» e le altre quanti casi restano', () => {
    vai('buste');
    apriBusta('b.3');
    btn('Mantieni tutto il gruppo').click();
    btn('Torna all’elenco').click();
    const b3 = [...r.querySelectorAll<HTMLElement>('.rev-busta')].find((b) => b.dataset.busta === JSON.stringify('b.3'))!;
    expect(b3.textContent).toMatch(/tutti decisi/);
    expect(r.querySelector('.rev-busta.aperta')!.textContent).toMatch(/da decidere/);
  });
});

describe('da qualsiasi punto si sa dove proseguire', () => {
  it('dalla panoramica il primario porta al lavoro che c’è da fare, non a un passo qualsiasi', () => {
    expect(avanti().classList.contains('primario')).toBe(true);
    expect(avanti().textContent).toMatch(/^Continua: /);
  });
  it('sul telefono la riga del menu dice anche quanti casi sono decisi', () => {
    expect(r.querySelector('.rev-menu-tel')!.textContent).toMatch(/0 di 5/);
  });
});
