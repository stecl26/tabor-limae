// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import type { Caso } from '../src/core/casi';
import { chiediConferma } from '../src/ui/revisione-conferma';
import { impostaLingua } from '../src/i18n/lingua';

const caso = (buste: string[]): Caso => ({
  foglio: 'Tab', campo: 'persone', prima: 'A', proposta: 'B', certezza: 'probabile', regola: 'persona.varianti', messaggio: 'm', celle: buste.length, applicata: true,
  fascicoli: buste.map((b, i) => ({ riga: i + 2, segnatura: `S ${b}`, busta: b, fascicolo: `f.${i}` })),
});
let radice: HTMLElement;
const bottone = (t: string) => [...radice.querySelectorAll('button')].find((b) => b.textContent?.trim() === t)!;
const tick = () => new Promise((ok) => setTimeout(ok, 0));

beforeEach(() => {
  impostaLingua('it');
  document.body.innerHTML = '<div id="r"><button data-fuoco="origine">x</button></div>';
  radice = document.getElementById('r') as HTMLElement;
});

describe('chiediConferma', () => {
  it('dice in quante buste e in quanti fascicoli si decide, con il nome delle buste', () => {
    void chiediConferma(radice, { casi: [caso(['b.1', 'b.7', 'b.15', 'b.7'])], buste: new Set(), verbo: 'accetta', tornaFuoco: 'origine' });
    const d = radice.querySelector('[role="dialog"]')!;
    expect(d.textContent).toContain('Accetta in 3 buste: b.1, b.7, b.15 · 4 fascicoli');
    expect(d.getAttribute('aria-labelledby')).toBeTruthy();
    expect(document.getElementById(d.getAttribute('aria-labelledby')!)).not.toBeNull();
    expect(d.getAttribute('aria-modal')).toBe('true'); // revisione finale: il dialogo è modale
  });

  it('«Accetta in tutti» risolve «tutti» e chiude il dialogo', async () => {
    const p = chiediConferma(radice, { casi: [caso(['b.1', 'b.2'])], buste: new Set(), verbo: 'accetta', tornaFuoco: 'origine' });
    bottone('Accetta in tutti').click();
    expect(await p).toBe('tutti');
    expect(radice.querySelector('[role="dialog"]')).toBeNull();
  });

  it('«Decidi uno per uno» risolve «uno-per-uno»', async () => {
    const p = chiediConferma(radice, { casi: [caso(['b.1', 'b.2'])], buste: new Set(), verbo: 'accetta', tornaFuoco: 'origine' });
    bottone('Decidi uno per uno').click();
    expect(await p).toBe('uno-per-uno');
  });

  it('Esc e «Annulla» risolvono «annulla»; il fuoco torna dove era', async () => {
    const p = chiediConferma(radice, { casi: [caso(['b.1'])], buste: new Set(), verbo: 'mantieni', tornaFuoco: 'origine' });
    expect(radice.querySelector('[role="dialog"]')!.textContent).toContain('Mantieni in 1 busta: b.1 · 1 fascicolo');
    radice.querySelector('[role="dialog"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(await p).toBe('annulla');
    expect(document.activeElement).toBe(radice.querySelector('[data-fuoco="origine"]'));
    const q = chiediConferma(radice, { casi: [caso(['b.1'])], buste: new Set(), verbo: 'accetta', tornaFuoco: 'origine' });
    bottone('Annulla').click();
    expect(await q).toBe('annulla');
  });

  it('con più di 6 buste ne elenca 6 e dice «e altre N»', () => {
    const nomi = Array.from({ length: 9 }, (_, i) => `b.${i + 1}`);
    void chiediConferma(radice, { casi: [caso(nomi)], buste: new Set(), verbo: 'accetta', tornaFuoco: 'origine' });
    const t = radice.querySelector('[role="dialog"]')!.textContent!;
    expect(t).toContain('Accetta in 9 buste: b.1, b.2, b.3, b.4, b.5, b.6 e altre 3');
    expect(t).not.toContain('b.7');
  });

  it('se il curatore ha scritto una forma sua, il dialogo dice quella e non la proposta', () => {
    void chiediConferma(radice, { casi: [caso(['b.1', 'b.2'])], buste: new Set(), verbo: 'accetta', tornaFuoco: 'origine', scritta: 'Forma mia' });
    const testo = radice.querySelector('[role="dialog"]')!.textContent!;
    expect(testo).toContain('Scrive «Forma mia» in 2 fascicoli');
    expect(testo).not.toContain('«B»');
  });

  it('il fuoco entra nel dialogo, sul pulsante più prudente («Decidi uno per uno»)', async () => {
    void chiediConferma(radice, { casi: [caso(['b.1', 'b.2'])], buste: new Set(), verbo: 'accetta', tornaFuoco: 'origine' });
    await tick();
    expect(document.activeElement).toBe(bottone('Decidi uno per uno'));
  });

  it('il filtro per buste restringe l’effetto', () => {
    void chiediConferma(radice, { casi: [caso(['b.1', 'b.2', 'b.3'])], buste: new Set(['b.2']), verbo: 'accetta', tornaFuoco: 'origine' });
    expect(radice.querySelector('[role="dialog"]')!.textContent).toContain('Accetta solo in b.2 · 1 fascicolo');
  });
});
