import { beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { caricaRegoleDaCartella } from '../src/core/regole-node';
import type { Regole } from '../src/core/regole';
import { controllaLuoghi } from '../src/core/controlli/luogo';

let base: Regole;
beforeAll(async () => {
  base = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
});
const conLuoghi = (luoghi: Record<string, string>): Regole => ({ ...base, luoghi });

const L = conLuoghi({
  'Borgo San Donnino': 'Fidenza (Borgo San Donnino)',
  'San Pietro in Casale': 'San Pietro in Casale',
  'Santa Maria Capua Vetere': 'Santa Maria Capua Vetere',
  "Sant'Agata Bolognese": "Sant'Agata Bolognese",
  Modena: 'Modena',
  Bologna: 'Bologna',
  Fiorenza: 'Firenze',
  Firenze: 'Firenze',
});

describe('controllaLuoghi: lista dei luoghi', () => {
  it('forma citata → normalizzata: sicura', () => {
    const r = controllaLuoghi('Fiorenza', L);
    expect(r.valore).toBe('Firenze');
    expect(r.esiti).toHaveLength(1);
    expect(r.esiti[0]).toMatchObject({ campo: 'luoghiCitati', prima: 'Fiorenza', dopo: 'Firenze', certezza: 'sicura' });
  });
  it('luogo già normalizzato o canonico: nessun esito', () => {
    expect(controllaLuoghi('Modena|Bologna', L)).toEqual({ valore: 'Modena|Bologna', esiti: [] });
    expect(controllaLuoghi('', L)).toEqual({ valore: '', esiti: [] });
  });
  it('campo indicato dal chiamante', () => {
    expect(controllaLuoghi('Fiorenza', L, 'luogoProduzione').esiti[0]?.campo).toBe('luogoProduzione');
  });
  it('forma sconosciuta: dubbia, senza proposta', () => {
    const r = controllaLuoghi('Castroveteri', L);
    expect(r.valore).toBe('Castroveteri');
    expect(r.esiti).toHaveLength(1);
    expect(r.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null, prima: 'Castroveteri' });
    expect(r.esiti[0]?.messaggio).toMatch(/non è nella lista dei luoghi/);
  });
  it('più voci: solo quella da correggere cambia', () => {
    const r = controllaLuoghi('Modena|Fiorenza|Bologna', L);
    expect(r.valore).toBe('Modena|Firenze|Bologna');
  });
});

describe('controllaLuoghi: abbreviazione S.', () => {
  it('Borgo S. Donnino: sicura, passa dalla lista', () => {
    const r = controllaLuoghi('Borgo S. Donnino', L);
    expect(r.valore).toBe('Fidenza (Borgo San Donnino)');
    expect(r.esiti[0]).toMatchObject({ certezza: 'sicura', prima: 'Borgo S. Donnino', dopo: 'Fidenza (Borgo San Donnino)' });
  });
  it('genere: San, Santa, Sant\'', () => {
    expect(controllaLuoghi('S. Pietro in Casale', L).valore).toBe('San Pietro in Casale');
    expect(controllaLuoghi('S. Maria Capua Vetere', L).valore).toBe('Santa Maria Capua Vetere');
    expect(controllaLuoghi("S. Agata Bolognese", L).valore).toBe("Sant'Agata Bolognese");
    expect(controllaLuoghi('s. Pietro in Casale', L).valore).toBe('San Pietro in Casale');
  });
  it('risultato non in lista: probabile, valore invariato', () => {
    const r = controllaLuoghi('S. Giovanni in Persiceto', L);
    expect(r.valore).toBe('S. Giovanni in Persiceto');
    expect(r.esiti).toHaveLength(1);
    expect(r.esiti[0]).toMatchObject({ certezza: 'probabile', dopo: 'San Giovanni in Persiceto' });
    expect(controllaLuoghi('S. Lucia', L).esiti[0]).toMatchObject({ certezza: 'probabile', dopo: 'Santa Lucia' });
  });
  it('S. Offizio / Uffizio / Ufficio: istituzioni, dubbia e mai toccate', () => {
    for (const v of ['S. Offizio', 'S. Uffizio', 'S. Ufficio', 'Inquisizione del S. Offizio']) {
      const r = controllaLuoghi(v, L);
      expect(r.valore).toBe(v);
      expect(r.esiti).toHaveLength(1);
      expect(r.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
    }
  });
});

describe('controllaLuoghi: segnalazioni di struttura', () => {
  it('parentesi non chiusa: dubbia, valore invariato', () => {
    const r = controllaLuoghi('Baggiovara (Modena', L);
    expect(r.valore).toBe('Baggiovara (Modena');
    expect(r.esiti).toHaveLength(1);
    expect(r.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
  });
  it('un `|` dentro la parentesi non divide la voce', () => {
    const l = conLuoghi({ 'Nonantola (Modena; Italia)': 'Nonantola (Modena; Italia)' });
    expect(controllaLuoghi('Nonantola (Modena|Italia)', l).esiti).toEqual([]);
  });
  it('più di 40 voci: un solo esito di riepilogo', () => {
    const v = Array.from({ length: 45 }, (_, i) => `Luogo${i}`).join('|');
    const r = controllaLuoghi(v, L);
    expect(r.valore).toBe(v);
    expect(r.esiti).toHaveLength(1);
    expect(r.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
    expect(r.esiti[0]?.messaggio).toMatch(/campo con 45 luoghi/);
  });
  it('esattamente 40 voci: controllo normale', () => {
    const v = Array.from({ length: 40 }, (_, i) => `Luogo${i}`).join('|');
    expect(controllaLuoghi(v, L).esiti).toHaveLength(40);
  });
});

describe('controllaLuoghi: ordine e duplicati', () => {
  it('luogoProduzione non viene mai riordinato né deduplicato', () => {
    const r = controllaLuoghi('Modena|Bologna|Modena|Fiorenza', L, 'luogoProduzione');
    expect(r.valore).toBe('Modena|Bologna|Modena|Firenze');
  });
  it('luoghiCitati: l\'ordine non è toccato da questo modulo', () => {
    expect(controllaLuoghi('Modena|Bologna', L).valore).toBe('Modena|Bologna');
    expect(controllaLuoghi('Modena|Fiorenza|Bologna', L).valore).toBe('Modena|Firenze|Bologna');
  });
});

describe('controllaLuoghi: idempotenza', () => {
  it('un secondo passaggio non produce esiti sicuri e lascia il valore', () => {
    for (const v of ['Fiorenza|Borgo S. Donnino|Castroveteri', 'S. Maria Capua Vetere|S. Offizio', 'Modena|Modena']) {
      const uno = controllaLuoghi(v, L);
      const due = controllaLuoghi(uno.valore, L);
      expect(due.valore).toBe(uno.valore);
      expect(due.esiti.filter((e) => e.certezza === 'sicura')).toEqual([]);
    }
  });
  it('catena di correzioni: si arriva alla forma finale in un passo', () => {
    const l = conLuoghi({ A: 'B', B: 'C' });
    const uno = controllaLuoghi('A', l);
    expect(uno.valore).toBe('C');
    expect(controllaLuoghi('C', l)).toEqual({ valore: 'C', esiti: [] });
  });
});

describe('regole reali', () => {
  it('la lista caricata riconosce luoghi comuni', () => {
    expect(controllaLuoghi('Modena', base).esiti).toEqual([]);
  });
});

describe('toponimi esteri nella lingua del paese (la Guida vince)', () => {
  it('Paris, London e le forme «Paris (Parigi)» / «London (Londra)»: nessun rilievo', () => {
    for (const v of ['Paris', 'London', 'Paris (Parigi)', 'London (Londra)']) expect(controllaLuoghi(v, base).esiti, v).toEqual([]);
  });
  it('Parigi → Paris e Londra → London: proposta probabile, valore invariato', () => {
    for (const [v, dopo] of [['Parigi', 'Paris (Parigi)'], ['Londra', 'London (Londra)']] as const) {
      const r = controllaLuoghi(v, base);
      expect(r.valore, v).toBe(v);
      expect(r.esiti, v).toEqual([expect.objectContaining({ regola: 'luogo.estero', certezza: 'dubbia', dopo })]);
    }
  });
  it('Modena resta com’è', () => {
    expect(controllaLuoghi('Modena', base).esiti).toEqual([]);
  });
});

describe('toponimi esteri: elenco completo e casi ambigui', () => {
  const reali = () => base;
  it.each([['Berlino', 'Berlin (Berlino)'], ['Vienna', 'Wien (Vienna)'], ['Colonia', 'Köln (Colonia)'], ['Atene', 'Athína (Atene)'], ['Costantinopoli', 'Istanbul (Costantinopoli)'], ['Zurigo', 'Zürich (Zurigo)']])('%s → %s (probabile)', (v, dopo) => {
    expect(controllaLuoghi(v, reali()).esiti).toEqual([expect.objectContaining({ regola: 'luogo.estero', certezza: 'dubbia', dopo })]);
  });
  it.each([['Augusta', 'Augsburg (Augusta)'], ['Barcellona', 'Barcelona (Barcellona)'], ['Valenza', 'València (Valenza)'], ['Ragusa', 'Dubrovnik (Ragusa)'], ['Candia', 'Irákleio (Candia)']])('%s: ambiguo, solo proposta dubbia %s', (v, dopo) => {
    const r = controllaLuoghi(v, reali());
    expect(r.valore).toBe(v);
    expect(r.esiti).toEqual([expect.objectContaining({ regola: 'luogo.estero-ambiguo', certezza: 'dubbia', dopo })]);
  });
  it('le forme straniere già giuste non si toccano', () => {
    for (const v of ['Wien', 'Wien (Vienna)', 'Augsburg (Augusta)', 'Barcelona (Barcellona)']) expect(controllaLuoghi(v, reali()).esiti, v).toEqual([]);
  });
  it('«Barcellona Pozzo di Gotto» resta una città italiana, senza segnalazioni', () => {
    expect(controllaLuoghi('Barcellona Pozzo di Gotto', reali()).esiti).toEqual([]);
  });
});
