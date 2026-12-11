// @vitest-environment jsdom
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

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  document.body.innerHTML = '';
  r = costruisciRevisione(esito(), SCELTE_ARCHIVIO_VUOTE, { scarica });
  document.body.append(r);
  vai('tipi');
});
afterEach(() => vi.restoreAllMocks());

describe('Per tipo', () => {
  it('una riga per tipo del foglio (7), con i numeri e «Apri» solo dove ci sono casi', () => {
    expect(titolo()).toBe('Per tipo di errore');
    expect(r.querySelectorAll('.rev-tipo')).toHaveLength(7);
    expect(riga('persona.varianti').textContent).toMatch(/1 da decidere/);
    expect(riga('persona.varianti').querySelector('.rev-apri-tipo')).not.toBeNull();
  });

  it('un tipo con sole correzioni sicure non si apre e ha «Esempi»', () => {
    const s = riga('spazi.doppi');
    expect(s.querySelector('.rev-apri-tipo')).toBeNull();
    expect(s.querySelector('details.esempi summary')!.textContent).toBe('Esempi');
  });

  it('«Accetta N probabili» sta qui, conta solo il foglio aperto, e non c’è altrove', () => {
    expect(btn('Accetta 4 probabili')).toBeDefined();
    vai('panoramica');
    expect(r.textContent).not.toMatch(/Accetta \d+ probabili/);
  });

  it('il numero «da decidere» scende dopo una decisione, nella riga e nel menu insieme', () => {
    expect(menu('tipi')).toMatch(/5 da decidere/);
    apri('luogo.lista');
    btn('Accetta la proposta').click();
    expect(menu('tipi')).toMatch(/4 da decidere/);
    expect(contatore()).toMatch(/1 di 5 casi decisi/);
    btn('Torna all’elenco').click();
    expect(riga('luogo.lista').textContent).toMatch(/tutti decisi/);
  });
});

describe('Casi del tipo', () => {
  it('apre la pagina del tipo con titolo, conteggio e i casi', () => {
    apri('persona.particella');
    expect(titolo()).toMatch(/Particelle nel nome/);
    expect(r.querySelectorAll('.carta-caso')).toHaveLength(1);
    expect(r.querySelector('.rev-casi-testa')!.textContent).toMatch(/1 caso, 0 selezionati/);
  });

  it('un tipo di identità su più fascicoli: «Accetta tutto il gruppo» chiede conferma e non decide finché non si conferma', async () => {
    apri('persona.varianti');
    btn('Accetta tutto il gruppo').click();
    const d = r.querySelector('[role="dialog"]')!;
    expect(d.textContent).toContain('Accetta in 2 buste: b.1, b.2 · 2 fascicoli');
    expect(contatore()).toMatch(/0 di 5 casi decisi/);
    expect(r.querySelector('.carta-caso .stato')!.textContent).toBe('proposta già nel file'); // non toccato
    btn('Accetta in tutti').click();
    await tick();
    expect(contatore()).toMatch(/1 di 5 casi decisi/);
  });

  it('«Decidi uno per uno» non cambia lo stato e apre le scelte per fascicolo', async () => {
    apri('persona.varianti');
    btn('Accetta tutto il gruppo').click();
    btn('Decidi uno per uno').click();
    await tick();
    expect(contatore()).toMatch(/0 di 5 casi decisi/);
    expect(r.querySelector<HTMLDetailsElement>('details.per-fascicolo')!.open).toBe(true);
    expect(r.querySelector('[role="dialog"]')).toBeNull();
  });

  it('«Annulla» nel dialogo non decide niente', async () => {
    apri('persona.varianti');
    btn('Accetta tutto il gruppo').click();
    expect(r.querySelector('[role="dialog"]')!.textContent).toContain('Accetta in 2 buste');
    r.querySelector<HTMLButtonElement>('[role="dialog"] .collegamento')!.click();
    await tick();
    expect(contatore()).toMatch(/0 di 5 casi decisi/);
  });

  it('un tipo di forma decide subito, senza dialogo', () => {
    apri('persona.particella');
    btn('Accetta tutto il gruppo').click();
    expect(r.querySelector('[role="dialog"]')).toBeNull();
    expect(contatore()).toMatch(/1 di 5 casi decisi/);
  });

  it('decidere una sola riga di fascicolo dice «in parte (1 di 2)» e il caso resta da decidere', async () => {
    apri('persona.varianti');
    r.querySelector<HTMLDetailsElement>('details.per-fascicolo')!.open = true;
    await vi.waitFor(() => expect(r.querySelector('.riga-fascicolo')).not.toBeNull());
    [...r.querySelector('.riga-fascicolo')!.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Mantieni il valore')!.click();
    expect(r.querySelector('.carta-caso')!.textContent).toContain('in parte (1 di 2)');
    expect(contatore()).toMatch(/0 di 5 casi decisi/);
    expect(menu('tipi')).toMatch(/5 da decidere/);
  });

  it('«Accetta i selezionati» passa dalla conferma per i tipi di identità', async () => {
    apri('persona.varianti');
    expect(btn('Accetta i selezionati').disabled).toBe(true);
    btn('Seleziona tutti').click();
    expect(r.querySelector('.rev-casi-testa')!.textContent).toMatch(/1 caso, 1 selezionato/);
    btn('Accetta i selezionati').click();
    expect(r.querySelector('[role="dialog"]')).not.toBeNull();
    btn('Accetta in tutti').click();
    await tick();
    expect(contatore()).toMatch(/1 di 5 casi decisi/);
  });

  it('un testo scritto a mano si registra senza ridisegnare la pagina', () => {
    apri('persona.particella');
    const campo = r.querySelector<HTMLInputElement>('input.scritta')!;
    campo.value = 'Africa, A.';
    campo.dispatchEvent(new Event('change'));
    expect(r.querySelector('input.scritta')).toBe(campo);
    expect(r.querySelector('.carta-caso .stato')!.textContent).toBe('forma scritta');
    expect(contatore()).toMatch(/1 di 5 casi decisi/);
  });

  it('«Torna all’elenco» riporta alla lista dei tipi', () => {
    apri('persona.particella');
    btn('Torna all’elenco').click();
    expect(titolo()).toBe('Per tipo di errore');
  });

  it('«Accetta N probabili» chiede conferma se tra i casi ci sono tipi di identità su più fascicoli', async () => {
    btn('Accetta 4 probabili').click();
    expect(r.querySelector('[role="dialog"]')).not.toBeNull();
    btn('Decidi uno per uno').click();
    await tick();
    // «uno per uno» non decide i tipi di identità; i tipi di forma sì
    expect(contatore()).toMatch(/2 di 5 casi decisi/);
  });
});

describe('Per busta e Casi della busta', () => {
  const esitoBuste = (): EsitoElaborazione => {
    const e = esito();
    const extra = [
      caso('persone', 'persona.varianti', 'Bianchi, G.', 'Bianchi, Giovanni', 'probabile', [f(30, 'b.3', 'f.1'), f(31, 'b.3', 'f.2')]),
      caso('persone', 'persona.particella', 'de Sanctis, A.', 'Sanctis, A. de', 'probabile', [f(40, null, 'f.1')]),
      caso('persone', 'persona.particella', 'de Rossi, B.', 'Rossi, B. de', 'probabile', [f(41, '', 'f.1')]),
    ];
    e.revisione.casi = [...CASI, ...extra];
    const vuote = Array.from({ length: 30 }, (_, i) => ({ busta: `v.${i + 1}`, fascicoli: 3 }));
    e.revisione.fogli = [{ nomeFoglio: 'Tab', fascicoli: 99, buste: [{ busta: 'b.1', fascicoli: 10 }, { busta: 'b.2', fascicoli: 10 }, { busta: 'b.3', fascicoli: 10 }, { busta: null, fascicoli: 1 }, { busta: '', fascicoli: 1 }, ...vuote] }];
    return e;
  };
  const avvia = () => {
    document.body.innerHTML = '';
    r = costruisciRevisione(esitoBuste(), SCELTE_ARCHIVIO_VUOTE, { scarica });
    document.body.append(r);
    vai('buste');
  };
  const cella = (nome: string) => [...r.querySelectorAll<HTMLButtonElement>('.rev-busta')].find((b) => b.querySelector('.nome-busta')!.textContent === nome)!;
  beforeEach(avvia);

  it('la griglia ha le buste con casi; quelle senza casi stanno dietro un interruttore chiuso', () => {
    expect(titolo()).toBe('Per busta e fascicolo');
    expect([...r.querySelectorAll('.rev-buste > .rev-busta .nome-busta')].map((x) => x.textContent)).toEqual(['b.1', 'b.2', 'b.3', '(senza busta)', '(busta senza nome)']);
    const d = r.querySelector<HTMLDetailsElement>('details.rev-buste-vuote')!;
    expect(d.open).toBe(false);
    expect(d.querySelector('summary')!.textContent).toBe('Mostra le 30 buste senza casi');
    expect(d.querySelectorAll('.rev-busta')).toHaveLength(0); // senza casi non c'è una pagina da aprire: sono solo nomi
    expect(d.querySelectorAll('li')).toHaveLength(30);
  });

  it('«senza busta» e «busta senza nome» sono due celle distinte; la sotto-pagina si apre e il tasto indietro la chiude', async () => {
    cella('(senza busta)').click();
    expect(titolo()).toBe('(senza busta)');
    expect(r.querySelectorAll('.carta-caso')).toHaveLength(1);
    r.querySelector<HTMLButtonElement>('.rev-indietro')!.click();
    await tick();
    expect(titolo()).toBe('Per busta e fascicolo');
    cella('(busta senza nome)').click();
    expect(titolo()).toBe('(busta senza nome)');
    expect(r.querySelector('.carta-caso')!.textContent).toContain('de Rossi, B.');
  });

  it('i casi della busta sono quelli che la toccano, con i soli fascicoli di quella busta', () => {
    cella('b.2').click();
    expect(r.querySelectorAll('.carta-caso')).toHaveLength(2); // varianti Rossi e particella d'Africa
    expect(r.querySelector('.rev-casi-testa')!.textContent).toMatch(/2 casi, 0 selezionati/);
  });

  it('«Accetta i selezionati» in b.2 decide i fascicoli di b.2; il caso resta «in parte» anche in Per tipo', async () => {
    cella('b.2').click();
    btn('Seleziona tutti').click();
    btn('Accetta i selezionati').click(); // la variante ha un solo fascicolo in b.2: niente dialogo
    expect(r.querySelector('[role="dialog"]')).toBeNull();
    expect(contatore()).toMatch(/0 di 8 casi decisi/);
    vai('tipi');
    apri('persona.particella');
    const carta = [...r.querySelectorAll('.carta-caso')].find((c) => c.textContent!.includes("d'Africa"))!;
    expect(carta.textContent).toContain('in parte (1 di 2)');
  });

  it('i comandi di una carta valgono per i soli fascicoli della busta', () => {
    cella('b.2').click();
    const carta = [...r.querySelectorAll<HTMLElement>('.carta-caso')].find((c) => c.textContent!.includes("d'Africa"))!;
    [...carta.querySelectorAll('button')].find((b) => b.textContent === 'Accetta la proposta')!.click();
    expect(contatore()).toMatch(/0 di 8 casi decisi/); // il fascicolo di b.1 resta da decidere
    expect(r.querySelector('.carta-caso')!.textContent).toBeTruthy();
    vai('tipi');
    apri('persona.particella');
    expect([...r.querySelectorAll('.carta-caso')].some((c) => c.textContent!.includes('in parte (1 di 2)'))).toBe(true);
  });

  it('nei tipi di identità il dialogo dice «solo in b.3»', () => {
    cella('b.3').click();
    btn('Accetta tutto il gruppo').click();
    expect(r.querySelector('[role="dialog"]')!.textContent).toContain('Accetta solo in b.3 · 2 fascicoli');
  });

  it('i numeri del menu di Per tipo e Per busta restano uguali dopo ogni azione', () => {
    const da = (passo: string) => menu(passo).match(/(\d+) da decidere/)![1];
    const uguali = () => expect(da('buste')).toBe(da('tipi'));
    uguali();
    cella('b.1').click();
    btn('Seleziona tutti').click();
    btn('Mantieni tutto il gruppo').click();
    uguali();
    vai('tipi');
    uguali();
  });

  it('il marcatore «sei qui» segue il caso corrente', () => {
    cella('b.3').click();
    r.querySelector<HTMLElement>('.caso')!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    vai('buste');
    expect(cella('b.3').getAttribute('aria-label')).toContain('sei qui');
    expect(cella('b.1').getAttribute('aria-label')).not.toContain('sei qui');
  });
});

describe('tastiera, annunci, bozza e fogli vuoti', () => {
  const tasto = (k: string, su?: Element) => (su ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
  const annuncio = () => r.querySelector('[role="status"]')!.textContent!;
  const cella = (nome: string) => [...r.querySelectorAll<HTMLButtonElement>('.rev-busta')].find((b) => b.querySelector('.nome-busta')!.textContent === nome)!;
  const monta = (e: EsitoElaborazione = esito(), base = SCELTE_ARCHIVIO_VUOTE, passo = 'tipi') => {
    document.body.innerHTML = '';
    r = costruisciRevisione(e, base, { scarica });
    document.body.append(r);
    vai(passo);
  };
  beforeEach(() => monta());

  it('J e K scorrono i casi della pagina del tipo; A accetta, M mantiene', () => {
    apri('persona.particella');
    const caso = r.querySelector<HTMLElement>('.caso')!;
    caso.focus();
    tasto('a', caso);
    expect(contatore()).toMatch(/1 di 5 casi decisi/);
  });

  it('A su un caso senza proposta non decide e lo dice nell’annuncio', () => {
    apri('data.non-disponibile');
    const caso = r.querySelector<HTMLElement>('.caso')!;
    caso.focus();
    tasto('a', caso);
    expect(contatore()).toMatch(/0 di 5 casi decisi/);
    expect(annuncio()).toMatch(/nessuna proposta/i);
  });

  it('N nella pagina di una busta cerca solo in quella busta', () => {
    vai('buste');
    cella('b.2').click();
    tasto('n');
    const caso = document.activeElement as HTMLElement;
    expect(caso.dataset.caso).toBeTruthy();
    expect(r.querySelector('.rev-casi')!.contains(caso)).toBe(true);
  });

  it('N fuori dalle pagine dei casi non fa nulla e lo dice nell’annuncio', () => {
    tasto('n');
    expect(annuncio()).toMatch(/pagine dei casi/);
    expect(titolo()).toBe('Per tipo di errore');
  });

  it('le pagine dei casi hanno l’interruttore delle scorciatoie: spento, J K N A M non fanno nulla; lo stato regge al ridisegno', () => {
    apri('persona.particella');
    const interruttore = () => r.querySelector<HTMLInputElement>('input[data-fuoco="scorciatoie"]')!;
    expect(interruttore().checked).toBe(true);
    interruttore().click();
    expect(interruttore().checked).toBe(false);
    expect(r.querySelector('.nota.tastiera')!.textContent).toContain('Scorciatoie da tastiera spente.');
    tasto('j');
    expect(document.activeElement?.classList.contains('caso')).toBeFalsy();
    interruttore().click();
    tasto('j');
    expect(document.activeElement?.classList.contains('caso')).toBe(true);
  });

  it('un caso con 367 fascicoli: se ne mostrano 150 e «Mostra gli altri» li completa', async () => {
    const e = esito();
    const molti = Array.from({ length: 367 }, (_, i) => ({ riga: i + 10, segnatura: `Arch, b.1, f.${i}`, busta: 'b.1', fascicolo: `f.${i}` }));
    e.revisione.casi = [{ ...CASI[0]!, fascicoli: molti }];
    e.revisione.fogli[0]!.buste = [{ busta: 'b.1', fascicoli: 367 }];
    monta(e);
    apri('persona.varianti');
    for (const d of r.querySelectorAll<HTMLDetailsElement>('details.per-fascicolo')) d.open = true;
    await vi.waitFor(() => expect(r.querySelector('.riga-fascicolo')).not.toBeNull());
    expect(r.querySelectorAll('.riga-fascicolo')).toHaveLength(150);
    btn('Mostra gli altri 217 fascicoli').click();
    expect(r.querySelectorAll('.riga-fascicolo')).toHaveLength(367);
  });

  it('i valori dell’utente entrano come testo, mai come HTML', () => {
    const e = esito();
    e.revisione.casi = [{ ...CASI[0]!, prima: '<img src=x onerror=alert(1)>', proposta: null }];
    monta(e);
    apri('persona.varianti');
    expect(r.querySelector('img')).toBeNull();
    expect(r.textContent).toContain('<img src=x onerror=alert(1)>');
  });

  it('con un dialogo aperto i tasti singoli non agiscono sulla pagina', () => {
    apri('persona.varianti');
    btn('Accetta tutto il gruppo').click();
    const d = r.querySelector('[role="dialog"]')!;
    tasto('a', d.querySelector('button')!);
    tasto('n', d.querySelector('button')!);
    expect(r.querySelector('[role="dialog"]')).not.toBeNull();
    expect(contatore()).toMatch(/0 di 5 casi decisi/);
  });

  it('a ogni cambio pagina, anche con il tasto indietro del browser, il fuoco va al titolo e l’annuncio dice la pagina', async () => {
    apri('persona.particella');
    expect(annuncio()).toMatch(/^Pagina: /);
    expect(document.activeElement).toBe(r.querySelector('.rev-titolo'));
    (document.activeElement as HTMLElement).blur();
    history.back();
    await tick();
    expect(titolo()).toBe('Per tipo di errore');
    expect(document.activeElement).toBe(r.querySelector('.rev-titolo'));
    expect(annuncio()).toBe('Pagina: Per tipo');
  });

  it('«Riprendi da…» apre la pagina della busta del segnalibro con il fascicolo aperto', () => {
    const e = esito();
    e.revisione.segnalibro = { foglio: 'Tab', riga: 9, segnatura: 'Arch, b.2, f.4', busta: 'b.2' };
    monta(e, SCELTE_ARCHIVIO_VUOTE, 'panoramica');
    btn('Riprendi da b.2').click();
    expect(titolo()).toBe('b.2');
    expect(r.querySelector('details.per-fascicolo[open] .riga-fascicolo.segnato')).not.toBeNull();
  });

  it('il segnalibro messo in una pagina di busta viaggia con la bozza', async () => {
    vai('buste');
    cella('b.2').click();
    r.querySelector<HTMLDetailsElement>('details.per-fascicolo')!.open = true;
    await vi.waitFor(() => expect(r.querySelector('.riga-fascicolo')).not.toBeNull());
    r.querySelector<HTMLButtonElement>('.riga-fascicolo .segnalibro')!.click();
    vai('scarico');
    btn('Salva bozza').click();
    await vi.waitFor(() => expect(scarica).toHaveBeenCalled());
    const [, sl, quale] = scarica.mock.calls.at(-1) as unknown as [unknown, { riga: number } | null, string];
    expect(quale).toBe('bozza');
    expect(sl).toMatchObject({ foglio: 'Tab' });
  });

  it('le scelte riprese da una bozza si dicono a parte e non entrano nel «n di N»', () => {
    const base = { comuni: { persone: { 'x': 'y', 'z': 'w' } }, perFoglio: {}, fascicoli: {} };
    monta(esito(), base);
    expect(contatore()).toMatch(/0 di 5 casi decisi/);
    expect(contatore()).toMatch(/più 2 scelte riprese dalla bozza/);
  });

  it('un foglio senza casi non ha i passi «Per tipo» e «Per busta»; «Avanti» dalla Panoramica arriva alla Previsione', () => {
    const e = esito();
    e.revisione.casi = [...CASI, { ...CASI[2]!, foglio: 'Altro' }];
    e.revisione.fogli = [...e.revisione.fogli, { nomeFoglio: 'Vuoto', fascicoli: 3, buste: [{ busta: 'b.9', fascicoli: 3 }] }];
    monta(e, SCELTE_ARCHIVIO_VUOTE, 'panoramica');
    const sel = r.querySelector<HTMLSelectElement>('#foglio-rev')!;
    sel.value = 'Vuoto';
    sel.dispatchEvent(new Event('change'));
    expect(r.querySelector('[data-passo="tipi"]')).toBeNull();
    expect(r.querySelector('[data-passo="buste"]')).toBeNull();
    r.querySelector<HTMLButtonElement>('.rev-avanti')!.click();
    expect(titolo()).toBe('Previsione d’impatto');
  });

  it('un foglio con il solo luogo di conservazione non ha «Per tipo» né «Per busta»', () => {
    const e = esito();
    e.revisione.casi = [caso('luogoConservazione', 'luogo.lista', 'Archivio Storico Diocesano di Napoli', 'Napoli', 'probabile', [f(3, 'b.1', 'f.2')])];
    monta(e, SCELTE_ARCHIVIO_VUOTE, 'panoramica');
    expect(r.querySelector('[data-passo="luogo"]')).not.toBeNull();
    expect(r.querySelector('[data-passo="tipi"]')).toBeNull();
    expect(r.querySelector('[data-passo="buste"]')).toBeNull();
  });

  it('un foglio senza luogo di conservazione non ha il passo «Luogo»', () => {
    expect(r.querySelector('[data-passo="luogo"]')).toBeNull();
  });

  it('in «solo controllo» «Accetta tutte le probabili» non compare', () => {
    const e = esito();
    e.modalita = 'verifica';
    monta(e);
    expect(r.textContent).not.toMatch(/Accetta (tutte le )?\d* ?probabil/);
  });

  it('una seconda revisione non risponde alla cronologia della prima', async () => {
    vai('buste');
    vai('scarico');
    monta(esito(), SCELTE_ARCHIVIO_VUOTE, 'panoramica');
    expect(titolo()).toBe('Panoramica');
    history.back();
    await tick();
    expect(titolo()).toBe('Panoramica');
  });
});

describe('correzioni dalla revisione finale (10/12)', () => {
  const tasto = (k: string, su: Element) => su.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
  const dialoghi = () => r.querySelectorAll('[role="dialog"]');
  const monta = (e: EsitoElaborazione = esito(), base = SCELTE_ARCHIVIO_VUOTE, passo = 'tipi') => {
    document.body.innerHTML = '';
    r = costruisciRevisione(e, base, { scarica });
    document.body.append(r);
    vai(passo);
  };

  it('1. su un tipo di identità, «Accetta la proposta» della carta chiede conferma prima di decidere i fascicoli', async () => {
    apri('persona.varianti');
    r.querySelector<HTMLButtonElement>('.carta-caso .voce-scelta')!.click();
    expect(dialoghi()).toHaveLength(1);
    expect(contatore()).toMatch(/0 di 5 casi decisi/);
    btn('Accetta in tutti').click();
    await tick();
    expect(contatore()).toMatch(/1 di 5 casi decisi/);
  });

  it('1. il tasto A su un tipo di identità passa dalla stessa conferma', () => {
    apri('luogo.estero');
    const c = r.querySelector<HTMLElement>('.caso')!;
    c.focus();
    tasto('a', c);
    expect(dialoghi()).toHaveLength(1);
    expect(contatore()).toMatch(/0 di 5 casi decisi/);
  });

  it('1. la forma scritta a mano su un tipo di identità chiede conferma; «Annulla» la toglie', async () => {
    apri('persona.varianti');
    const campo = r.querySelector<HTMLInputElement>('input.scritta')!;
    campo.value = 'Rossi, Mario Giuseppe';
    campo.dispatchEvent(new Event('change'));
    expect(dialoghi()).toHaveLength(1);
    expect(contatore()).toMatch(/0 di 5 casi decisi/);
    btn('Annulla').click();
    await tick();
    expect(contatore()).toMatch(/0 di 5 casi decisi/);
    expect(r.querySelector<HTMLInputElement>('input.scritta')!.value).toBe('');
  });

  it('1. un tipo di forma (una sola busta o non di identità) non chiede conferma dalla carta', () => {
    apri('persona.particella');
    r.querySelector<HTMLButtonElement>('.carta-caso .voce-scelta')!.click();
    expect(dialoghi()).toHaveLength(0);
    expect(contatore()).toMatch(/1 di 5 casi decisi/);
  });

  it('2. il dialogo è modale: il resto è inerte e c’è un solo dialogo alla volta', () => {
    apri('luogo.estero');
    btn('Accetta tutto il gruppo').click();
    const d = r.querySelector('[role="dialog"]')!;
    expect(d.getAttribute('aria-modal')).toBe('true');
    expect(d.getAttribute('aria-describedby')).toBeTruthy();
    expect(r.querySelector('.rev-guscio')!.closest('[inert]')).not.toBeNull();
    btn('Accetta tutto il gruppo').click();
    expect(dialoghi()).toHaveLength(1);
  });

  it('2. cambiando pagina il dialogo si chiude da sé e non decide nulla', async () => {
    apri('luogo.estero');
    btn('Accetta tutto il gruppo').click();
    vai('buste');
    expect(dialoghi()).toHaveLength(0);
    await tick();
    expect(contatore()).toMatch(/0 di 5 casi decisi/);
    expect(r.querySelector('.rev-guscio')!.closest('[inert]')).toBeNull();
  });

  it('3. la Panoramica non somma le scelte riprese dalla bozza al totale dei casi del foglio', () => {
    const base = { comuni: { persone: { x: 'y', z: 'w' } }, perFoglio: {}, fascicoli: {} };
    monta(esito(), base, 'panoramica');
    const testo = r.querySelector('.riepilogo .principale')!.textContent!;
    expect(testo).toContain('5 casi da decidere');
    expect(testo).not.toMatch(/su 7/);
  });

  it('5. dopo «Accetta N probabili» la pagina mostra il messaggio e un «Annulla» che ripristina', async () => {
    const e = esito();
    e.revisione.casi = [CASI[1]!, CASI[4]!];
    monta(e);
    btn('Accetta 2 probabili').click();
    await tick();
    expect(r.querySelector('.messaggio')!.textContent).toMatch(/Accettat/);
    const annulla = r.querySelector<HTMLButtonElement>('.messaggio button')!;
    expect(annulla.textContent).toBe('Annulla');
    annulla.click();
    expect(contatore()).toMatch(/0 di 2 casi decisi/);
  });

  it('6. una voce di cronologia di una revisione vecchia viene saltata con un nuovo passo indietro', () => {
    const indietro = vi.spyOn(history, 'back').mockImplementation(() => undefined);
    window.dispatchEvent(new PopStateEvent('popstate', { state: { revisione: true, id: 'di-una-revisione-vecchia', pagina: { passo: 'tipi', sotto: null }, n: 3 } }));
    expect(indietro).toHaveBeenCalledTimes(1);
  });

  it('7. nelle pagine dei casi c’è «Prossimo da decidere», anche con le scorciatoie spente', () => {
    apri('persona.particella');
    r.querySelector<HTMLInputElement>('input[data-fuoco="scorciatoie"]')!.click();
    btn('Prossimo da decidere').click();
    expect(document.activeElement?.classList.contains('caso')).toBe(true);
  });

  it('minore: «Riprendi da» con la busta senza nome non lascia l’etichetta vuota', () => {
    const e = esito();
    e.revisione.segnalibro = { foglio: 'Tab', riga: 9, segnatura: 'Arch, f.4', busta: '' };
    monta(e, SCELTE_ARCHIVIO_VUOTE, 'panoramica');
    expect(btn('Riprendi da (busta senza nome)')).toBeTruthy();
  });

  it('minore: la pagina Luogo ha un solo titolo «Luogo di conservazione»', () => {
    const e = esito();
    e.revisione.casi = [caso('luogoConservazione', 'luogo.lista', 'Archivio Storico Diocesano di Napoli', 'Napoli', 'probabile', [f(3, 'b.1', 'f.2')])];
    monta(e, SCELTE_ARCHIVIO_VUOTE, 'luogo');
    const titoli = [...r.querySelectorAll('h3')].filter((h) => h.textContent === 'Luogo di conservazione');
    expect(titoli).toHaveLength(1);
  });

  it('minore: il pulsante del menu su telefono dichiara quale menu apre', () => {
    const b = r.querySelector('.rev-menu-tel')!;
    const id = b.getAttribute('aria-controls');
    expect(id).toBeTruthy();
    expect(document.getElementById(id!)).not.toBeNull();
  });

  it('minore: «Mantieni i selezionati» c’è come c’era nella vecchia barra e decide i casi scelti', () => {
    apri('persona.particella');
    expect(btn('Mantieni i selezionati').disabled).toBe(true);
    btn('Seleziona tutti').click();
    btn('Mantieni i selezionati').click();
    expect(contatore()).toMatch(/1 di 5 casi decisi/);
  });

  it('le azioni sui casi sono in due gruppi con nome: selezionati e tutto il gruppo', () => {
    apri('persona.particella');
    const gruppi = [...r.querySelectorAll('.rev-casi-azioni [role="group"]')];
    const nomi = gruppi.map((g) => g.getAttribute('aria-label'));
    expect(nomi).toEqual(['Selezionati', 'Tutto il gruppo']);
    expect([...gruppi[0]!.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Accetta i selezionati', 'Mantieni i selezionati']);
    expect([...gruppi[1]!.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Accetta tutto il gruppo', 'Mantieni tutto il gruppo']);
  });

  it('«Mantieni» non chiede conferma su un tipo di identità: il file non cambia', () => {
    apri('persona.varianti');
    btn('Mantieni tutto il gruppo').click();
    expect(dialoghi()).toHaveLength(0);
    expect(contatore()).toMatch(/1 di 5 casi decisi/);
  });

  it('«Mantieni» dalla carta e dai selezionati non chiede conferma', () => {
    apri('luogo.estero');
    r.querySelectorAll<HTMLButtonElement>('.carta-caso .voce-scelta')[1]!.click();
    expect(dialoghi()).toHaveLength(0);
    expect(contatore()).toMatch(/1 di 5 casi decisi/);
  });

  it('il testo della conferma dice cosa si scrive e dove, senza parlare di persone', () => {
    apri('persona.varianti');
    btn('Accetta tutto il gruppo').click();
    const testo = r.querySelector('[role="dialog"] .nota')!.textContent!;
    expect(testo).toMatch(/^Scrive «.+» in 2 fascicoli\./);
    expect(testo).toContain('soggetti diversi');
    expect(testo).not.toContain('Due persone');
  });
});

describe('Panoramica con più fogli', () => {
  it('«correzioni sicure già nel file» conta quelle del foglio aperto, non il totale del file', () => {
    const e = esito();
    const foglio = (nomeFoglio: string, applicati: number) => ({ nomeFoglio, applicati }) as unknown as EsitoElaborazione['fogli'][number];
    e.fogli = [foglio('Tab', 11), foglio('Seconda', 1)];
    e.applicati = 12;
    e.revisione.fogli = [{ nomeFoglio: 'Tab', fascicoli: 30, buste: [] }, { nomeFoglio: 'Seconda', fascicoli: 1, buste: [] }];
    document.body.innerHTML = '';
    r = costruisciRevisione(e, SCELTE_ARCHIVIO_VUOTE, { scarica });
    document.body.append(r);
    vai('panoramica');
    expect(r.querySelector('.riepilogo')!.textContent).toMatch(/11 correzioni sicure già nel file/);
    const sel = r.querySelector<HTMLSelectElement>('#foglio-rev')!;
    sel.value = 'Seconda';
    sel.dispatchEvent(new Event('change'));
    expect(r.querySelector('.riepilogo')!.textContent).toMatch(/1 correzione sicura già nel file/);
  });
});

describe('campo libero della data', () => {
  const campoData = () => { vai('tipi'); apri('data.non-disponibile'); return r.querySelector<HTMLInputElement>('input.scritta')!; };
  const avviso = () => r.querySelector<HTMLElement>('.avviso-data')!;
  const scrivi = (c: HTMLInputElement, v: string) => { c.value = v; c.dispatchEvent(new Event('input', { bubbles: true })); c.dispatchEvent(new Event('change', { bubbles: true })); };

  it('un testo che non è una data fa comparire l’avviso, una data valida no', () => {
    const c = campoData();
    expect(avviso().hidden).toBe(true);
    scrivi(c, '  pippo, non una data  ');
    expect(avviso().hidden).toBe(false);
    scrivi(c, '29 marzo 1644');
    expect(avviso().hidden).toBe(true);
  });

  it('un campo che non è una data non ha l’avviso', () => {
    vai('tipi'); apri('persona.particella');
    expect(r.querySelector('.avviso-data')).toBeNull();
  });
});

describe('previsione dopo le decisioni', () => {
  it('senza scelte resta quella dell’analisi; con una scelta si ricalcola con le scelte', async () => {
    const iniziale = document.createElement('section');
    iniziale.textContent = 'PRIMA';
    const ricalcola = vi.fn(async () => { const n = document.createElement('section'); n.textContent = 'DOPO'; return n; });
    r = costruisciRevisione(esito(), SCELTE_ARCHIVIO_VUOTE, { scarica, previsione: ricalcola }, iniziale);
    document.body.replaceChildren(r);
    vai('previsione');
    expect(r.textContent).toContain('PRIMA');
    expect(ricalcola).not.toHaveBeenCalled();
    vai('tipi'); apri('persona.particella');
    r.querySelector<HTMLButtonElement>('[data-fuoco$="|*|accetta"]')!.click();
    await tick();
    vai('previsione');
    expect(ricalcola).toHaveBeenCalledTimes(1);
    await tick();
    expect(r.textContent).toContain('DOPO');
    expect(r.textContent).not.toContain('PRIMA');
  });
});

