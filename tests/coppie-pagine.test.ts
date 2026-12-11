// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { esempi, type MemoriaMappa } from '../src/ui/revisione-mappa';

const coppie = (n: number) => Array.from({ length: n }, (_, i) => ({ prima: `a${i}`, dopo: `b${i}`, volte: 1 }));
const memoria = (): MemoriaMappa => ({ esempi: new Set(), coppie: new Map() });
const bottone = (r: HTMLElement, testo: RegExp) => [...r.querySelectorAll('button')].find((b) => testo.test(b.textContent ?? ''))!;
const dati = (n: number, omesse = 0) => ({ coppie: coppie(n), omesse }) as unknown as Parameters<typeof esempi>[0];

describe('«Vedi le N coppie»', () => {
  it('con 120 coppie pagina a 50: 3 pagine, Indietro spento sulla prima e Avanti sull’ultima', () => {
    const r = esempi(dati(120), 'k', memoria());
    bottone(r, /Vedi le 120 coppie/).click();
    const righe = () => r.querySelectorAll('.coppie ul li').length;
    const posizione = () => r.querySelector('.pagine .nota')!.textContent;
    expect([righe(), posizione()]).toEqual([50, '1 di 3']);
    expect((bottone(r, /^Indietro$/) as HTMLButtonElement).disabled).toBe(true);
    bottone(r, /^Avanti$/).click();
    bottone(r, /^Avanti$/).click();
    expect([righe(), posizione()]).toEqual([20, '3 di 3']);
    expect((bottone(r, /^Avanti$/) as HTMLButtonElement).disabled).toBe(true);
    bottone(r, /^Indietro$/).click();
    expect(posizione()).toBe('2 di 3');
  });
  it('con poche coppie non c’è la navigazione; un secondo clic chiude l’elenco', () => {
    const r = esempi(dati(10), 'k', memoria());
    bottone(r, /Vedi le 10 coppie/).click();
    expect(r.querySelectorAll('.coppie ul li').length).toBe(10);
    expect(r.querySelector('.pagine')).toBeNull();
    bottone(r, /Vedi le 10 coppie/).click();
    expect(r.querySelectorAll('.coppie li').length).toBe(0);
  });
});
