import { describe, expect, it } from 'vitest';
import { posizioneDaSegnatura } from '../src/core/segnatura';
import { elabora } from '../src/core/motore';
import { caricaRegoleDaCartella } from '../src/core/regole-node';
import { resolve } from 'node:path';
import { riga, tabella } from './fixtures/tabelle';

const p = posizioneDaSegnatura;

describe('posizioneDaSegnatura: busta e fascicolo dalla segnatura', () => {
  it('Napoli: «b.1, f.1» dopo istituto e fondo', () => {
    expect(p("Archivio Storico Diocesano di Napoli, Sant'Ufficio, b.1, f.1")).toEqual({
      segnatura: "Archivio Storico Diocesano di Napoli, Sant'Ufficio, b.1, f.1",
      busta: 'b.1',
      fascicolo: 'f.1',
    });
  });

  it('busta e fascicolo con la dicitura dell’archivio', () => {
    expect(p('b. 2, fasc. 1')).toMatchObject({ busta: 'b. 2', fascicolo: 'fasc. 1' });
    expect(p('b. 55, fasc. 1/1')).toMatchObject({ busta: 'b. 55', fascicolo: 'fasc. 1/1' });
    expect(p('aa. 164, fasc. 1')).toMatchObject({ busta: 'aa. 164', fascicolo: 'fasc. 1' });
  });

  it('la parte dopo la busta resta intera, anche se ha più livelli', () => {
    expect(p('b. 2, vol. 5 (1597), fasc. 1')).toMatchObject({ busta: 'b. 2', fascicolo: 'vol. 5 (1597), fasc. 1' });
    expect(p('Cause civili, b. 51, reg. 9 "Quinternus"')).toMatchObject({ busta: 'b. 51', fascicolo: 'reg. 9 "Quinternus"' });
  });

  it('le parentesi non spezzano la busta', () => {
    expect(p('b. 1 (1461-1558), cc. 1-6')).toMatchObject({ busta: 'b. 1 (1461-1558)', fascicolo: 'cc. 1-6' });
    expect(p('b. 3 (1500, 1501), f. 2')).toMatchObject({ busta: 'b. 3 (1500, 1501)', fascicolo: 'f. 2' });
  });

  it('segnatura che indica solo la busta: fascicolo assente', () => {
    expect(p('b. 6')).toMatchObject({ busta: 'b. 6', fascicolo: null });
    expect(p('Busta 1.A+')).toMatchObject({ busta: 'Busta 1.A+', fascicolo: null });
  });

  it('busta con lettere o senza numero (Brindisi, Capua, Ferrara, Mondovì)', () => {
    expect(p('Curia Arcivescovile, Cause Santo Officio, b. SO1, fasc. 1/1')).toMatchObject({ busta: 'b. SO1', fascicolo: 'fasc. 1/1' });
    expect(p('Santo Officio, cart. I, fasc. 001')).toMatchObject({ busta: 'cart. I', fascicolo: 'fasc. 001' });
    expect(p("Fondo Sant'Ufficio, Busta Q")).toMatchObject({ busta: 'Busta Q', fascicolo: null });
    expect(p('Carte di storia monregalese, busta non numerata')).toMatchObject({ busta: 'busta non numerata', fascicolo: null });
  });

  it('spazi doppi e maiuscole non contano', () => {
    expect(p('b.  1860')).toMatchObject({ busta: 'b. 1860', fascicolo: null });
    expect(p('B. 4 , F. 2')).toMatchObject({ busta: 'B. 4', fascicolo: 'F. 2' });
  });

  it('«m.» vale come busta solo se segue altro: da sola può essere un manoscritto', () => {
    expect(p('m.1, inv., f.1')).toMatchObject({ busta: 'm.1', fascicolo: 'inv., f.1' });
    expect(p('m.1')).toMatchObject({ busta: null, fascicolo: null });
  });

  it('manoscritti e collocazioni senza busta: nessuna busta, segnatura intatta', () => {
    for (const s of ['ms. 1243', 'VII.G.4', 'V.A.13/2', '1401', 'MS 235', 'Fondo Inquisizione 1, doc. 1', 'Scarrone 1bis, Marchesato del Finale 4']) {
      expect(p(s)).toEqual({ segnatura: s, busta: null, fascicolo: null });
    }
  });

  it('un nome che contiene «b» o «m» senza cifra non è una busta', () => {
    expect(p('Biblioteca comunale, Benincasa, ms. 74')).toMatchObject({ busta: null });
    expect(p('Archivio, Mazzini, fasc. 3')).toMatchObject({ busta: null });
    expect(p('Biblioteca, Bibliotheca Hertziana, ms. 3')).toMatchObject({ busta: null });
  });

  it('segnatura vuota', () => {
    expect(p('')).toEqual({ segnatura: '', busta: null, fascicolo: null });
    expect(p('   ')).toEqual({ segnatura: '', busta: null, fascicolo: null });
  });
});

describe('gli esiti portano segnatura, busta e fascicolo', () => {
  it('ogni esito ha la posizione della sua riga', async () => {
    const regole = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
    const t = tabella([
      riga({ segnatura: 'X, b. 1, f. 1', soggettario: 'Magia|Eresia' }),
      riga({ segnatura: 'X, b. 1, f. 2', soggettario: 'Eresia|Magia' }),
      riga({ segnatura: 'X, ms. 7', soggettario: 'Magia|Eresia' }),
    ]);
    const r = elabora(t, regole, 'correggi');
    const esiti = [...r.applicati, ...r.daDecidere].filter((e) => e.regola === 'testo.ordine');
    expect(esiti.map((e) => [e.riga, e.busta, e.fascicolo, e.segnatura])).toEqual([
      [2, 'b. 1', 'f. 1', 'X, b. 1, f. 1'],
      [5, null, null, 'X, ms. 7'],
    ]);
  });
});

describe('regole per archivio', () => {
  it('una sigla in più vale come busta solo con le regole dell’archivio', () => {
    expect(posizioneDaSegnatura('cassetta 4, f. 2').busta).toBeNull();
    expect(posizioneDaSegnatura('cassetta 4, f. 2', { buste: ['cassetta'] })).toMatchObject({ busta: 'cassetta 4', fascicolo: 'f. 2' });
  });
  it('una sigla breve con il punto, come «m.»', () => {
    expect(posizioneDaSegnatura('m.1', { buste: ['m'] }).busta).toBe('m.1');
  });
  it('le sigle sono testo, non espressioni', () => {
    expect(posizioneDaSegnatura('a(b 3', { buste: ['a(b'] }).busta).toBe('a(b 3');
  });
});

import { archivioPortale, chiaveSegnatura } from '../src/core/segnatura';

describe('chiaveSegnatura (nel nucleo)', () => {
  it('forme diverse della stessa segnatura Bologna → stessa chiave', () => {
    const file = "Archivio Arcivescovile di Bologna, Sant'Officio, Cause e Abiure, aa. 168, fasc. 28";
    const portale = "Bologna, Archivio Generale Arcivescovile, Sant'Uffizio, Cause e abiure, b. AA 168, fasc. 28";
    expect(chiaveSegnatura(file)).toBe(chiaveSegnatura(portale));
    expect(chiaveSegnatura(file)).toBe('168|28');
  });
  it('«inv.» e «non inv.» hanno chiavi diverse; «b. 232-bis» non è «b. 232»', () => {
    expect(chiaveSegnatura('A, m.1, inv., f.1')).not.toBe(chiaveSegnatura('A, m.1, non inv., f.1'));
    expect(chiaveSegnatura('A, b. 232-bis, fasc. 1')).not.toBe(chiaveSegnatura('A, b. 232, fasc. 1'));
  });
  it('fascicoli fusi mantengono il separatore; senza busta si usa la segnatura intera', () => {
    expect(chiaveSegnatura('Archivio, b. 31, fasc. 12;13')).toBe('31|12;13');
    expect(chiaveSegnatura('Trinity College Dublin, ms. 1261')).toMatch(/^s:/);
  });
});

describe('archivioPortale', () => {
  const archivi = [
    { archivio: 'agabo', buste: [], senzaBuste: false, portale: 'Bologna, Archivio Generale Arcivescovile' },
    { archivio: 'asmo', buste: [], senzaBuste: false },
  ];
  it('dà il nome del portale della voce che combacia con il nome del file', () => {
    expect(archivioPortale('Tab Bologna - AGABo, aa.164-168.xlsx', archivi)).toBe('Bologna, Archivio Generale Arcivescovile');
  });
  it('senza «portale:» o senza voce che combacia dà null', () => {
    expect(archivioPortale('Tab ASMo.xlsx', archivi)).toBeNull();
    expect(archivioPortale('Altro.xlsx', archivi)).toBeNull();
    expect(archivioPortale('Tab ASMo.xlsx', undefined)).toBeNull();
  });
});
