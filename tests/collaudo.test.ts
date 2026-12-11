import { beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { caricaRegoleDaCartella } from '../src/core/regole-node';
import type { Regole } from '../src/core/regole';
import { elabora } from '../src/core/motore';
import { allinea, chiaveSegnatura, confrontabile, confrontaTabelle, statisticheOrdine } from '../strumenti/collaudo/collaudo';
import type { Campo, Riga, Tabella } from '../src/core/tipi';
import { riga, tabella } from './fixtures/tabelle';
import campione from './fixtures/modena-campione.json';

let regole: Regole;
beforeAll(async () => {
  regole = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
});

const PREFISSO = "Archivio di Stato di Modena, Tribunale dell'Inquisizione di Modena, Processi";

describe('chiaveSegnatura', () => {
  it('ignora maiuscole, spazi e punteggiatura', () => {
    expect(chiaveSegnatura(`${PREFISSO}, b. 2, fasc. 1 `)).toBe(chiaveSegnatura(`${PREFISSO.toUpperCase()},b.2 ,  fasc.1`));
    expect(chiaveSegnatura('b. 226, fasc. 16-bis')).toBe(chiaveSegnatura('b. 226, fasc. 16 bis'));
    expect(chiaveSegnatura('Dell’Inquisizione')).toBe(chiaveSegnatura("dell'Inquisizione"));
  });
  it('non confonde numeri vicini', () => {
    expect(chiaveSegnatura('b. 2, fasc. 11')).not.toBe(chiaveSegnatura('b. 21, fasc. 1'));
  });
});

describe('allinea', () => {
  it('abbina la b. 226, fasc. 16-bis alla riga del normalizzato (fixture sintetica)', () => {
    const grezze = [
      riga({ segnatura: `${PREFISSO}, b. 226, fasc. 16` }),
      riga({ segnatura: `${PREFISSO}, b. 226, fasc. 16-bis ` }),
    ];
    const normalizzate = [
      riga({ segnatura: `${PREFISSO}, b. 226, fasc. 16-bis` }),
      riga({ segnatura: `${PREFISSO}, b. 226, fasc. 16` }),
      riga({ segnatura: `${PREFISSO}, b. 226, fasc. 17` }),
    ];
    const a = allinea(grezze, normalizzate);
    expect(a.coppie).toEqual([
      [0, 1],
      [1, 0],
    ]);
    expect(a.soloGrezzo).toEqual([]);
    expect(a.soloNormalizzato).toEqual([2]);
  });

  it('con segnature ripetute abbina nell’ordine di comparsa; le eccedenti restano non abbinate', () => {
    const grezze = [riga({ segnatura: 'b. 1' }), riga({ segnatura: 'B. 1' }), riga({ segnatura: 'b. 2' })];
    const normalizzate = [riga({ segnatura: 'b. 2' }), riga({ segnatura: 'b. 1' })];
    const a = allinea(grezze, normalizzate);
    expect(a.coppie).toEqual([
      [0, 1],
      [2, 0],
    ]);
    expect(a.soloGrezzo).toEqual([1]);
    expect(a.soloNormalizzato).toEqual([]);
    expect(a.ripetute).toBe(1);
  });

  it('tra segnature ripetute preferisce la riga con lo stesso titolo', () => {
    const grezze = [riga({ segnatura: 'b. 213, fasc. 13', titolo: 'Vecchi' }), riga({ segnatura: 'b. 213, fasc. 13', titolo: 'Raffaelli' })];
    const normalizzate = [riga({ segnatura: 'b. 213, fasc. 13', titolo: 'Raffaelli' })];
    const a = allinea(grezze, normalizzate);
    expect(a.coppie).toEqual([[1, 0]]);
    expect(a.soloGrezzo).toEqual([0]);
  });

  it('una segnatura vuota non si abbina mai', () => {
    const a = allinea([riga({ titolo: 'x' })], [riga({ titolo: 'x' })]);
    expect(a.coppie).toEqual([]);
    expect(a.soloGrezzo).toEqual([0]);
    expect(a.soloNormalizzato).toEqual([0]);
  });
});

describe('confrontabile', () => {
  it('toglie solo differenze di spazi agli estremi, a capo e forma Unicode', () => {
    expect(confrontabile(' Modena\r\n')).toBe('Modena');
    expect(confrontabile('Città'.normalize('NFD'))).toBe('Città');
    expect(confrontabile('a b')).toBe('a b');
    expect(confrontabile('a  b')).toBe('a  b');
    expect(confrontabile('Eresia*')).toBe('Eresia*');
  });
});

describe('confrontaTabelle', () => {
  it('classifica ritrovate, discordanti, mancate e falsi positivi', () => {
    const grezza = tabella([
      riga({ segnatura: 'b. 1', lingua: 'Italiano|Latino', luogoConservazione: '', persone: 'Beatrice da Vicenza' }),
      riga({ segnatura: 'b. 2', soggettario: 'Eresia*', lingua: 'Latino' }),
    ]);
    const normalizzata = tabella([
      riga({ segnatura: 'b. 1', lingua: 'italiano; latino', luogoConservazione: 'Modena', persone: 'Beatrice da Vicenza' }),
      riga({ segnatura: 'b. 2', soggettario: 'Eresia|Magia', lingua: 'Latino' }),
    ]);
    const c = confrontaTabelle(grezza, normalizzata, { ...regole, politiche: { ...regole.politiche, nomeLuogo: 'sicura' } });
    expect(c.righeAbbinate).toBe(2);
    expect(c.righeNonAbbinate).toBe(0);
    expect(c.perCampo.lingua).toEqual({ cambiateDaUmano: 1, ritrovate: 1, discordanti: 0, mancate: 0 });
    expect(c.perCampo.luogoConservazione).toEqual({ cambiateDaUmano: 1, ritrovate: 0, discordanti: 0, mancate: 1 });
    expect(c.perCampo.soggettario).toEqual({ cambiateDaUmano: 1, ritrovate: 0, discordanti: 1, mancate: 0 });
    // l'uomo ha lasciato «Beatrice da Vicenza» e «Latino»: le correzioni sicure lì sono falsi positivi
    const fp = c.falsiPositiviSicure.map((f) => [f.campo, f.regola, f.prima, f.dopo]);
    expect(fp).toContainEqual(['persone', 'persona.nome-luogo', 'Beatrice da Vicenza', 'Vicenza, Beatrice da']);
    expect(fp).toContainEqual(['lingua', 'testo.iniziale', 'Latino', 'latino']);
    expect(c.falsiPositiviSicure.every((f) => f.riga >= 2)).toBe(true);
  });

  it('una cella cambiata dallo strumento senza nessun esito è un falso positivo «(nessuna regola)»', () => {
    const t = tabella([riga({ segnatura: 'B. 1', titolo: 'Abc' })]);
    const c = confrontaTabelle(t, t, regole, (g) => {
      const r = elabora(g, regole, 'correggi');
      return { ...r, tabella: { ...r.tabella, righe: r.tabella.righe.map((x) => ({ ...x, titolo: 'Cambiato' })) } };
    });
    expect(c.falsiPositiviSicure).toEqual([{ campo: 'titolo', regola: '(nessuna regola)', prima: 'Abc', dopo: 'Cambiato', riga: 2 }]);
    expect(c.perRegola['(nessuna regola)']).toMatchObject({ falsiPositivi: 1 });
  });

  it('elenca le righe non abbinate dei due lati senza scartarle', () => {
    const c = confrontaTabelle(
      tabella([riga({ segnatura: 'b. 1' }), riga({ segnatura: 'b. 9', titolo: 'solo grezzo' })]),
      tabella([riga({ segnatura: 'b. 1' }), riga({ segnatura: 'b. 8' })]),
      regole,
    );
    expect(c.righeAbbinate).toBe(1);
    expect(c.righeNonAbbinate).toBe(2);
    expect(c.nonAbbinate.map((n) => [n.lato, n.segnatura])).toEqual([
      ['grezzo', 'b. 9'],
      ['normalizzato', 'b. 8'],
    ]);
  });
});

describe('statisticheOrdine', () => {
  it('conta le celle con più voci e quelle già in ordine alfabetico', () => {
    const t = tabella([
      riga({ persone: 'Bianchi, Anna|Rossi, Carlo', luoghiCitati: 'Roma|Modena', soggettario: 'Magia' }),
      riga({ persone: 'Rossi, Carlo|Bianchi, Anna', luoghiCitati: 'Bologna', soggettario: 'Eresia|Magia' }),
    ]);
    const o = statisticheOrdine(t.righe, regole);
    expect(o.persone).toEqual({ celleConPiuVoci: 2, giaOrdinate: 1 });
    expect(o.luoghiCitati).toEqual({ celleConPiuVoci: 1, giaOrdinate: 0 });
    expect(o.soggettario).toEqual({ celleConPiuVoci: 1, giaOrdinate: 1 });
  });
});

/* ---------- campione reale (senza corpus) ---------- */

interface RigaCampione {
  origine: string;
  riga: number;
  regole: string[];
  grezzo: Partial<Riga>;
  normalizzato: Partial<Riga>;
  attesi: Partial<Record<Campo, 'ritrovata' | 'discordante' | 'mancata' | 'invariata'>>;
}

const RIGHE = (campione as { righe: RigaCampione[] }).righe;

function tabellaDa(righe: RigaCampione[], lato: 'grezzo' | 'normalizzato', nomeFile: string): Tabella {
  return { ...tabella(righe.map((r) => riga(r[lato])), nomeFile), numeriRiga: righe.map((r) => r.riga) };
}

describe('campione reale', () => {
  const gruppi = new Map<string, RigaCampione[]>();
  for (const r of RIGHE) gruppi.set(r.origine, [...(gruppi.get(r.origine) ?? []), r]);

  it('ha al massimo 30 righe e copre ogni regola sicura che cambia celle a Modena', () => {
    expect(RIGHE.length).toBeLessThanOrEqual(30);
    const coperte = new Set(RIGHE.flatMap((r) => r.regole));
    for (const r of ['testo.punto', 'testo.ordine', 'vocabolario.forma', 'persona.nome-luogo', 'testo.separatore', 'testo.spazi', 'persona.virgola']) {
      expect(coperte).toContain(r);
    }
  });

  it.each([...gruppi.keys()])('%s: nessun falso positivo delle regole sicure e ogni cella come attesa', (origine) => {
    const righe = gruppi.get(origine) as RigaCampione[];
    const c = confrontaTabelle(tabellaDa(righe, 'grezzo', origine), tabellaDa(righe, 'normalizzato', origine), regole);
    expect(c.righeAbbinate).toBe(righe.length);
    expect(c.falsiPositiviSicure).toEqual([]);
    for (const r of righe) {
      for (const [campo, atteso] of Object.entries(r.attesi)) {
        const trova = (celle: { riga: number; campo: string }[]) => celle.some((x) => x.riga === r.riga && x.campo === campo);
        const classe = trova(c.ritrovate) ? 'ritrovata' : trova(c.discordanti) ? 'discordante' : trova(c.mancate) ? 'mancata' : 'invariata';
        expect(`${r.riga} ${campo}: ${classe}`).toBe(`${r.riga} ${campo}: ${atteso}`);
      }
    }
  });
});
