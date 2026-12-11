// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { creaPercorso } from '../src/ui/revisione-guscio';
import type { Pagina } from '../src/ui/revisione-navigazione';

const P = (passo: Pagina['passo']): Pagina => ({ passo, sotto: null });
const tick = () => new Promise((ok) => setTimeout(ok, 20));

describe('creaPercorso: le pagine sono voci della cronologia', () => {
  let radice: HTMLElement;
  let viste: Pagina[];
  beforeEach(() => {
    document.body.innerHTML = '';
    radice = document.createElement('div');
    document.body.append(radice);
    viste = [];
  });

  it('parte dalla pagina iniziale e non può tornare indietro', () => {
    const p = creaPercorso(radice, P('panoramica'), (x) => viste.push(x));
    expect(p.pagina().passo).toBe('panoramica');
    expect(p.puoiTornare()).toBe(false);
  });

  it('apri aggiunge una voce e disegna; indietro torna alla pagina di provenienza', async () => {
    const p = creaPercorso(radice, P('panoramica'), (x) => viste.push(x));
    p.apri(P('tipi'));
    p.apri(P('previsione'));
    expect(p.pagina().passo).toBe('previsione');
    expect(p.puoiTornare()).toBe(true);
    p.indietro();
    await tick();
    expect(p.pagina().passo).toBe('tipi');
    expect(viste.at(-1)!.passo).toBe('tipi');
    p.indietro();
    await tick();
    expect(p.pagina().passo).toBe('panoramica');
    expect(p.puoiTornare()).toBe(false);
  });

  it('indietro sulla prima pagina non fa nulla (nessuna trappola)', async () => {
    const p = creaPercorso(radice, P('panoramica'), (x) => viste.push(x));
    const prima = viste.length;
    p.indietro();
    await tick();
    expect(viste.length).toBe(prima);
    expect(p.pagina().passo).toBe('panoramica');
  });

  it('una sezione tolta dalla pagina smette di ascoltare la cronologia', async () => {
    const p = creaPercorso(radice, P('panoramica'), (x) => viste.push(x));
    p.apri(P('tipi'));
    radice.remove();
    const n = viste.length;
    history.back();
    await tick();
    expect(viste.length).toBe(n);
  });
});
