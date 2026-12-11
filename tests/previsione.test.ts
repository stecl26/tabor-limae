import { describe, expect, it } from 'vitest';
import { creaIndice } from '../src/core/riconciliazione';
import { prevedi, type OpzioniPrevisione } from '../src/core/previsione';
import type { Riferimento, TipoEntita, VoceRiferimento } from '../src/core/riferimento';
import { riga } from './fixtures/tabelle';

const v = (forma: string, schede = 1, entita = 1): VoceRiferimento => ({ forma, schede, entita });
const rif = (entita: Partial<Record<TipoEntita, VoceRiferimento[]>> = {}, archivi: Riferimento['archivi'] = []): Riferimento => ({
  versione: 1,
  data: '2026-12-07',
  entita: { persona: [], luogo: [], organizzazione: [], soggettario: [], evento: [], ...entita },
  archivi,
});
const opzioni = (r: Riferimento, archivio: string | null = null, attendibilita: OpzioniPrevisione['attendibilita'] = {}): OpzioniPrevisione => ({
  indice: creaIndice(r),
  riferimento: r,
  archivio,
  attendibilita,
});
const entita = (p: ReturnType<typeof prevedi>, tipo: TipoEntita) => p.entita.find((e) => e.tipo === tipo)!;

describe('prevedi', () => {
  it('(a) persone nuove, esistenti e un refuso → classi e liste', () => {
    const r = rif({ persona: [v('Rossignoli, Mario', 5)] });
    const p = prevedi(
      [riga({ persone: 'Rossignoli, Mario|Bianchi, Luigi' }), riga({ persone: 'Rosignoli, Mario' }), riga({ persone: 'Rossignoli, Mario' })],
      opzioni(r),
    );
    const e = entita(p, 'persona');
    expect(e.distinte).toBe(3);
    expect(e.classi).toEqual({ identico: 1, 'uguale-a-meno-di': 0, simile: 1, nuovo: 1 });
    expect(e.nuove.map((x) => [x.voce, x.schede])).toEqual([['Bianchi, Luigi', 1]]);
    expect(e.simili.map((x) => x.voce)).toEqual(['Rosignoli, Mario']);
    expect(p.entita.map((x) => x.tipo)).toEqual(['persona', 'luogo', 'organizzazione', 'soggettario', 'evento']);
  });
  it('(b) «Samoggia» pulita con solo «Samoggia » nel portale → rischio doppione; sporca con la pulita presente → no', () => {
    const solo = prevedi([riga({ luoghiCitati: 'Samoggia' })], opzioni(rif({ luogo: [v('Samoggia ')] })));
    expect(entita(solo, 'luogo').rischioDoppione.map((x) => x.voce)).toEqual(['Samoggia']);
    expect(entita(solo, 'luogo').classi['uguale-a-meno-di']).toBe(1);
    const pulita = prevedi([riga({ luoghiCitati: 'Camposanto ' })], opzioni(rif({ luogo: [v('Camposanto')] })));
    expect(entita(pulita, 'luogo').classi['uguale-a-meno-di']).toBe(1);
    expect(entita(pulita, 'luogo').rischioDoppione).toEqual([]);
    const identica = prevedi([riga({ luoghiCitati: 'Samoggia ' })], opzioni(rif({ luogo: [v('Samoggia ')] })));
    expect(entita(identica, 'luogo').classi.identico).toBe(1);
  });
  it('(c) «Clero» → ambigue', () => {
    const p = prevedi([riga({ soggettario: 'Clero' })], opzioni(rif({ soggettario: [v('Clero', 39, 2)] })));
    expect(entita(p, 'soggettario').ambigue.map((x) => x.voce)).toEqual(['Clero']);
  });
  it('(d) archivio sconosciuto → giaPresenti null e un avviso', () => {
    const p = prevedi([riga({ segnatura: 'A, b. 1, fasc. 1' })], opzioni(rif()));
    expect(p.schede).toEqual({ totale: 1, giaPresenti: null, nuove: null, senzaChiave: 0 });
    expect(p.avvisi.length).toBe(1);
    const q = prevedi([riga({ segnatura: 'A, b. 1, fasc. 1' })], opzioni(rif(), 'Archivio Inesistente'));
    expect(q.schede.giaPresenti).toBeNull();
    expect(q.avvisi.join(' ')).toMatch(/Archivio Inesistente/);
  });
  it('(e) schede già presenti: la chiave è nel riferimento; senza busta/fascicolo non si confronta', () => {
    const r = rif({}, [{ nome: 'Modena', schede: 2, chiavi: ['1|1', '1|2'] }]);
    const p = prevedi(
      [riga({ segnatura: 'Modena, b. 1, fasc. 1' }), riga({ segnatura: 'Modena, b. 1, fasc. 9' }), riga({ segnatura: 'Modena, ms. 12' })],
      opzioni(r, 'Modena'),
    );
    expect(p.schede).toEqual({ totale: 3, giaPresenti: 1, nuove: 1, senzaChiave: 1 });
    expect(p.avvisi).toEqual([]);
  });
  it('(f) celle vuote, di soli spazi e voci vuote → nessuna voce', () => {
    const p = prevedi([riga({ persone: '   ', luoghiCitati: 'Modena||  |' }), riga()], opzioni(rif()));
    expect(entita(p, 'persona').distinte).toBe(0);
    expect(entita(p, 'luogo').distinte).toBe(1);
  });
  it('(g) il tipo luogo porta l\'attendibilità più prudente tra i suoi campi', () => {
    const att: OpzioniPrevisione['attendibilita'] = {
      luogoConservazione: { livello: 'non-verificata', nota: 'x' },
      luoghiCitati: { livello: 'plausibile', nota: 'y' },
      luogoProduzione: { livello: 'plausibile', nota: 'z' },
      soggettario: { livello: 'verificata', nota: 'w' },
    };
    const p = prevedi([riga()], opzioni(rif(), null, att));
    expect(entita(p, 'luogo').attendibilita.livello).toBe('non-verificata');
    expect(entita(p, 'soggettario').attendibilita.livello).toBe('verificata');
    expect(entita(p, 'evento').attendibilita.livello).toBe('non-verificata'); // campo senza voce = non verificato
    expect(entita(p, 'luogo').campi).toEqual(['luogoConservazione', 'luogoProduzione', 'luoghiCitati']);
  });
  it('(h) stesso input → stessa previsione', () => {
    const righe = [riga({ persone: 'B, b|A, a', luoghiCitati: 'Z|Y' }), riga({ persone: 'A, a' })];
    const r = rif({ persona: [v('A, a')] });
    expect(JSON.stringify(prevedi(righe, opzioni(r)))).toBe(JSON.stringify(prevedi([...righe], opzioni(r))));
  });
  it('un «|» dentro una parentesi non divide; una voce compare una volta per scheda; campi e schede contati', () => {
    const p = prevedi(
      [riga({ luoghiCitati: 'Zakynthos (Zante|Zacinto)|Modena', luogoProduzione: 'Modena' }), riga({ luoghiCitati: 'Modena|Modena' })],
      opzioni(rif()),
    );
    const e = entita(p, 'luogo');
    expect(e.distinte).toBe(2);
    const modena = e.nuove.find((x) => x.voce === 'Modena')!;
    expect(modena.schede).toBe(2);
    expect(modena.campi).toEqual(['luogoProduzione', 'luoghiCitati']);
  });
});

describe('prevedi: dopo la revisione finale', () => {
  it('archivio senza buste (solo chiavi «s:»): giaPresenti e nuove restano null, con un avviso', () => {
    const r = rif({}, [{ nome: 'Trinity College Dublin', schede: 2, chiavi: ['s:ms1224', 's:ms1225'] }]);
    const p = prevedi([riga({ segnatura: 'Trinity, Manoscritti, MS 1224' })], opzioni(r, 'Trinity College Dublin'));
    expect(p.schede).toMatchObject({ totale: 1, giaPresenti: null, nuove: null, senzaChiave: 1 });
    expect(p.avvisi.join(' ')).toMatch(/busta e fascicolo/);
  });
  it('uguali a meno di maiuscole/punteggiatura compaiono in un elenco con il motivo', () => {
    const p = prevedi([riga({ persone: 'rossi, mario' })], opzioni(rif({ persona: [v('Rossi, Mario')] })));
    const e = entita(p, 'persona');
    expect(e.ugualiAMenoDi.map((x) => [x.voce, x.riconciliazione.motivo])).toEqual([['rossi, mario', 'maiuscole-accenti']]);
    expect(e.rischioDoppione).toEqual([]);
  });
  it('una voce «rischio doppione» (spazi, forma pulita assente) non è ripetuta in ugualiAMenoDi', () => {
    const p = prevedi([riga({ luoghiCitati: 'Samoggia' })], opzioni(rif({ luogo: [v('Samoggia ')] })));
    expect(entita(p, 'luogo').rischioDoppione).toHaveLength(1);
    expect(entita(p, 'luogo').ugualiAMenoDi).toEqual([]);
  });
});
