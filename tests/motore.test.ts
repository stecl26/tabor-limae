import { beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { caricaRegoleDaCartella } from '../src/core/regole-node';
import type { Regole } from '../src/core/regole';
import { CAMPI, type EsitoRiga, type Tabella } from '../src/core/tipi';
import { elabora, senzaDoppioni } from '../src/core/motore';
import { raggruppaCasi } from '../src/core/casi';
import { generatore, riga, rigaCasuale, tabella, tabellaBrief } from './fixtures/tabelle';

let regole: Regole;
beforeAll(async () => {
  regole = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
});

/** Regole piccole fatte a mano: quelle reali con una lista di luoghi minima. */
const piccole = (altro: Partial<Regole> = {}): Regole => ({
  ...regole,
  politiche: { ...regole.politiche, nomeLuogo: 'sicura' },
  luoghi: { Fiorenza: 'Firenze', Firenze: 'Firenze', Modena: 'Modena', Bologna: 'Bologna', Vicenza: 'Vicenza' },
  ...altro,
});

const tutti = (r: { applicati: EsitoRiga[]; daDecidere: EsitoRiga[] }) => [...r.applicati, ...r.daDecidere];
const una = (valori: Parameters<typeof riga>[0], nomeFile?: string) => tabella([riga(valori)], nomeFile);

function congela<T>(o: T): T {
  if (o && typeof o === 'object') {
    for (const v of Object.values(o)) congela(v);
    Object.freeze(o);
  }
  return o;
}

describe('fixture del brief (regole reali)', () => {
  it('correggi: lingua corretta, soggettario con la proposta probabile applicata', () => {
    const t = tabellaBrief();
    const r = elabora(t, regole, 'correggi');
    expect(r.tabella.righe[0]?.lingua).toBe('italiano; latino');
    expect(r.applicati.some((e) => e.campo === 'lingua' && e.riga === t.numeriRiga[0])).toBe(true);
    expect(r.tabella.righe[1]?.soggettario).toBe('Amministrazione');
    const p = r.daDecidere.find((e) => e.campo === 'soggettario');
    expect(p).toMatchObject({ certezza: 'probabile', dopo: 'Amministrazione', riga: t.numeriRiga[1] });
    expect(t.numeriRiga[1]).toBe(4); // numero di riga reale, non indice + 2
  });

  it('soggetto produttore di Genova: nota di eccezione e nessun errore', () => {
    const r = elabora(tabellaBrief(), regole, 'correggi');
    const sp = tutti(r).filter((e) => e.campo === 'soggettoProduttore');
    expect(sp).toHaveLength(1);
    expect(sp[0]).toMatchObject({
      regola: 'eccezione.giunta-giurisdizione-genova',
      certezza: 'dubbia',
      dopo: null,
      messaggio: expect.stringMatching(/non inquisitoriale/),
    });
    expect(r.riepilogo['eccezione.giunta-giurisdizione-genova']).toBe(1);
    expect(r.tabella.righe[2]?.soggettoProduttore).toBe('Giunta di giurisdizione (Genova)');
  });

  it('luogo di conservazione: «Archivio di Stato di Modena» diventa la città', () => {
    const r = elabora(tabellaBrief(), regole, 'correggi');
    expect(r.daDecidere.find((e) => e.campo === 'luogoConservazione')).toMatchObject({ certezza: 'probabile', dopo: 'Modena' });
    expect(r.tabella.righe[3]?.luogoConservazione).toBe('Modena');
  });

  it('verifica: nessun valore cambia, applicati elenca la correzione di lingua', () => {
    const t = tabellaBrief();
    const r = elabora(t, regole, 'verifica');
    expect(r.tabella).toEqual(t);
    expect(r.applicati.find((e) => e.campo === 'lingua')).toMatchObject({ prima: 'Italiano|Latino', certezza: 'sicura' });
    const c = elabora(t, regole, 'correggi');
    expect(r.applicati).toEqual(c.applicati);
    expect(r.daDecidere).toEqual(c.daDecidere);
  });

  it('idempotenza', () => {
    const r = elabora(tabellaBrief(), regole, 'correggi');
    const due = elabora(r.tabella, regole, 'correggi');
    expect(due.applicati).toEqual([]);
    expect(due.tabella).toEqual(r.tabella);
  });

  it('decisione: il refuso diventa sicura con regola «decisione»', () => {
    const conDecisione = { ...regole, decisioni: { soggettario: { Amminisrazione: 'Amministrazione' } } };
    const r = elabora(tabellaBrief(), conDecisione, 'correggi');
    expect(r.tabella.righe[1]?.soggettario).toBe('Amministrazione');
    const s = tutti(r).filter((e) => e.campo === 'soggettario');
    expect(s).toEqual([expect.objectContaining({ regola: 'decisione', certezza: 'sicura', prima: 'Amminisrazione', dopo: 'Amministrazione' })]);
    expect(elabora(r.tabella, conDecisione, 'correggi').applicati).toEqual([]);
  });

  it('prestazione: 5300 righe × 28 campi in meno di 10 s (lista reale dei luoghi)', () => {
    expect(Object.keys(regole.luoghi).length).toBeGreaterThan(10000);
    const rnd = generatore(7);
    const righe = Array.from({ length: 5300 }, () => rigaCasuale(rnd));
    const t0 = performance.now();
    const r = elabora(tabella(righe), regole, 'correggi');
    const ms = performance.now() - t0;
    expect(r.tabella.righe).toHaveLength(5300);
    expect(ms).toBeLessThan(10_000);
  }, 30_000);
});

describe('ordine dei passi', () => {
  it('controllaTesto, poi vocabolario, poi ordine alfabetico', () => {
    const r = elabora(una({ soggettario: ' magia ;  Eresia*' }), regole, 'correggi');
    expect(r.tabella.righe[0]?.soggettario).toBe('Eresia|Magia');
    const regoleUsate = r.applicati.map((e) => e.regola);
    expect(regoleUsate.at(-1)).toBe('testo.ordine');
    expect(regoleUsate).toContain('vocabolario.forma');
    expect(regoleUsate[0]).toMatch(/^testo\./);
  });

  it('persone: «Beatrice da Vicenza|Alfa, Bruno» → «Alfa, Bruno|Vicenza, Beatrice da», poi stabile', () => {
    const sicure = piccole();
    const r = elabora(una({ persone: 'Beatrice da Vicenza|Alfa, Bruno' }), sicure, 'correggi');
    expect(r.tabella.righe[0]?.persone).toBe('Alfa, Bruno|Vicenza, Beatrice da');
    expect(r.applicati.map((e) => e.regola)).toEqual(['persona.nome-luogo', 'testo.ordine']);
    const due = elabora(r.tabella, sicure, 'correggi');
    expect(due.applicati).toEqual([]);
    expect(due.tabella.righe[0]?.persone).toBe('Alfa, Bruno|Vicenza, Beatrice da');
  });

  it('luoghi citati: forma normalizzata dalla lista, poi riordino', () => {
    const r = elabora(una({ luoghiCitati: 'Modena|Fiorenza' }), piccole(), 'correggi');
    expect(r.tabella.righe[0]?.luoghiCitati).toBe('Firenze|Modena');
    expect(r.applicati.map((e) => e.regola)).toEqual(['luogo.lista', 'testo.ordine']);
  });

  it('luogo di produzione: controllato ma mai riordinato', () => {
    const r = elabora(una({ luogoProduzione: 'Modena|Fiorenza' }), piccole(), 'correggi');
    expect(r.tabella.righe[0]?.luogoProduzione).toBe('Modena|Firenze');
    expect(tutti(r).some((e) => e.regola === 'testo.ordine')).toBe(false);
    expect(tutti(r).every((e) => e.campo === 'luogoProduzione')).toBe(true);
  });

  it('nessun riordino se già in ordine o con parentesi sbilanciate', () => {
    const r = elabora(una({ soggettario: 'Eresia|Magia', persone: 'Zeta, Ugo|Alfa (frate' }), regole, 'correggi');
    expect(r.tabella.righe[0]?.persone).toBe('Zeta, Ugo|Alfa (frate');
    expect(tutti(r).some((e) => e.regola === 'testo.ordine')).toBe(false);
  });

  it('parentesi sbilanciate: una sola segnalazione anche se più controlli la vedono', () => {
    for (const [campo, v] of [
      ['luoghiCitati', 'Roma (Lazio'],
      ['persone', 'Rossi, Mario (frate'],
      ['persone', 'A (b|C|D'],
    ] as const) {
      const r = elabora(una({ [campo]: v }), piccole(), 'correggi');
      const par = tutti(r).filter((e) => /parentesi|separatore/.test(e.regola) && e.dopo === null);
      expect(par, `${campo} ${v}`).toHaveLength(1);
      expect(par[0]?.messaggio, `${campo} ${v}`).toMatch(/voci del campo non sono state controllate/);
    }
  });

  it('doppioni tra controlli: stesso campo, prima, dopo e significato → uno solo', () => {
    const base = { campo: 'lingua', prima: 'a|b', dopo: 'a; b', certezza: 'sicura', messaggio: 'x' } as const;
    const esiti = [
      { ...base, regola: 'testo.separatore' },
      { ...base, regola: 'vocabolario.separatore' },
      { ...base, regola: 'vocabolario.forma' },
      { ...base, regola: 'testo.separatore', dopo: 'a;b' },
    ];
    expect(senzaDoppioni(esiti).map((e) => e.regola)).toEqual(['testo.separatore', 'vocabolario.forma', 'testo.separatore']);
  });

  it('date: estremo remoto con secolo corretto; intervallo nel recente propone l’estremo recente', () => {
    const r = elabora(
      tabella([
        riga({ estremoRemoto: 'Sec. xv', estremoRecente: '1600-1650' }),
        riga({ estremoRemoto: '1600-1650', estremoRecente: '1620-03-01|1599' }),
      ]),
      regole,
      'correggi',
    );
    expect(r.tabella.righe[0]?.estremoRemoto).toBe('sec. XV');
    expect(r.tabella.righe[0]?.estremoRecente).toBe('1600-1650');
    expect(r.tabella.righe[1]?.estremoRecente).toBe('1620-03-01|1599');
    const d = r.daDecidere;
    expect(d.find((e) => e.campo === 'estremoRecente' && e.prima === '1600-1650')).toMatchObject({ dopo: '1650', certezza: 'probabile' });
    expect(d.find((e) => e.campo === 'estremoRemoto' && e.prima === '1600-1650')).toMatchObject({ dopo: '1600', certezza: 'probabile' });
    const doppia = d.find((e) => e.campo === 'estremoRecente' && e.prima === '1620-03-01|1599');
    expect(doppia).toMatchObject({ dopo: '1620-03-01', certezza: 'probabile' });
    expect(doppia?.messaggio).toMatch(/estremoRecente 1620-03-01/);
  });

  describe('arco di date in «Estremo remoto» con recente vuoto', () => {
    const arco = (valori: Parameters<typeof riga>[0], modo: 'correggi' | 'verifica' = 'correggi') => elabora(una(valori), regole, modo);
    it('correggi: due celle e due esiti data.arco', () => {
      const r = arco({ estremoRemoto: '1600-1650' });
      expect(r.tabella.righe[0]).toMatchObject({ estremoRemoto: '1600', estremoRecente: '1650' });
      const e = tutti(r).filter((x) => x.regola === 'data.arco');
      expect(e.map((x) => [x.campo, x.prima, x.dopo, x.certezza])).toEqual([
        ['estremoRemoto', '1600-1650', '1600', 'probabile'],
        ['estremoRecente', '', '1650', 'probabile'],
      ]);
    });
    it('verifica: la tabella non cambia, gli esiti ci sono', () => {
      const r = arco({ estremoRemoto: '1600-1650' }, 'verifica');
      expect(r.tabella.righe[0]).toMatchObject({ estremoRemoto: '1600-1650', estremoRecente: '' });
      expect(tutti(r).filter((x) => x.regola === 'data.arco')).toHaveLength(2);
    });
    it('secoli: sec. XV-XVI diventa sec. XV e sec. XVI', () => {
      expect(arco({ estremoRemoto: 'sec. XV-XVI' }).tabella.righe[0]).toMatchObject({ estremoRemoto: 'sec. XV', estremoRecente: 'sec. XVI' });
    });
    it('una data sola non riempie mai il recente', () => {
      for (const v of ['1644', 'sec. XVI', 'fine sec. XV', 'marzo 1644']) {
        const r = arco({ estremoRemoto: v });
        expect(r.tabella.righe[0]?.estremoRecente, v).toBe('');
        expect(tutti(r).filter((x) => x.campo === 'estremoRecente'), v).toEqual([]);
      }
    });
    it('recente già compilato: nessuna distribuzione, resta data.intervallo', () => {
      const r = arco({ estremoRemoto: '1600-1650', estremoRecente: '1700' });
      expect(tutti(r).some((x) => x.regola === 'data.arco')).toBe(false);
      expect(tutti(r).some((x) => x.regola === 'data.intervallo')).toBe(true);
      expect(r.tabella.righe[0]?.estremoRecente).toBe('1700');
    });
    it('una decisione sul valore vince sulla distribuzione', () => {
      const r = elabora(una({ estremoRemoto: '1600-1650' }), { ...regole, decisioni: { estremoRemoto: { '1600-1650': '1625' } } }, 'correggi');
      expect(r.tabella.righe[0]).toMatchObject({ estremoRemoto: '1625', estremoRecente: '' });
      expect(tutti(r).some((x) => x.regola === 'data.arco')).toBe(false);
    });
    it('idempotente: l’output rielaborato non dà data.arco', () => {
      const una1 = arco({ estremoRemoto: '1600-1650' });
      const due = elabora(una1.tabella, regole, 'correggi');
      expect(tutti(due).filter((x) => x.regola === 'data.arco')).toEqual([]);
    });
  });

  it('epocaNumerazione: il testo libero dopo «; » non viene minuscolato', () => {
    expect(regole.campi.epocaNumerazione.iniziale).toBeUndefined();
    const r = elabora(una({ epocaNumerazione: 'per 1-103; XVII sec.' }), regole, 'correggi');
    expect(r.tabella.righe[0]?.epocaNumerazione).toBe('per 1-103; XVII sec.');
    expect(r.applicati).toEqual([]);
    const m = elabora(una({ epocaNumerazione: 'Originale per 1-103 ; Moderna per 104-107' }), regole, 'correggi');
    expect(m.tabella.righe[0]?.epocaNumerazione).toBe('originale per 1-103; moderna per 104-107');
  });
});

describe('eccezioni', () => {
  const conEccezione = () =>
    piccole({
      eccezioni: [{ id: 'senato', campo: 'soggettoProduttore', valore: 'Senato di Nizza', archivio: 'Tòrino', nota: 'Nota del Senato.' }],
    });

  it('archivio come frammento del nome file, senza maiuscole né accenti', () => {
    const r = elabora(una({ soggettoProduttore: 'Senato di Nizza' }, 'ASTO_TORINO_2.xlsx'), conEccezione(), 'correggi');
    expect(tutti(r)).toEqual([
      expect.objectContaining({ regola: 'eccezione.senato', certezza: 'dubbia', dopo: null, messaggio: 'Nota del Senato.', prima: 'Senato di Nizza' }),
    ]);
    expect(r.riepilogo).toEqual({ 'eccezione.senato': 1 });
  });

  it('archivio diverso: l’errore resta', () => {
    const r = elabora(una({ soggettoProduttore: 'Senato di Nizza' }, 'Modena.xlsx'), conEccezione(), 'correggi');
    expect(tutti(r).map((e) => e.regola)).toEqual(['vocabolario.soggetto']);
  });

  it('confronto sul valore dopo la pulizia del testo (spazi), anche come singola voce', () => {
    const r = elabora(una({ soggettoProduttore: ' Senato  di Nizza|Inquisizione di Torino' }, 'torino.xlsx'), conEccezione(), 'correggi');
    const regoleUsate = tutti(r).map((e) => e.regola);
    expect(regoleUsate).toContain('eccezione.senato');
    expect(regoleUsate).not.toContain('vocabolario.soggetto');
    expect(r.tabella.righe[0]?.soggettoProduttore).toBe('Senato di Nizza|Inquisizione di Torino');
  });
});

describe('decisioni', () => {
  it('anche una forma dubbia diventa sicura', () => {
    const d = piccole({ decisioni: { soggettario: { Protestantesimo: 'Protestanti' } } });
    const r = elabora(una({ soggettario: 'Protestantesimo' }), d, 'correggi');
    expect(r.tabella.righe[0]?.soggettario).toBe('Protestanti');
    expect(tutti(r)).toEqual([expect.objectContaining({ regola: 'decisione', certezza: 'sicura' })]);
  });

  it('per voce: «Montespesulano» → «Montpellier», poi riordino; la forma decisa non viene segnalata', () => {
    const d = piccole({ decisioni: { luoghiCitati: { Montespesulano: 'Montpellier' } } });
    const r = elabora(una({ luoghiCitati: 'Montespesulano|Modena' }), d, 'correggi');
    expect(r.tabella.righe[0]?.luoghiCitati).toBe('Modena|Montpellier');
    expect(tutti(r).map((e) => e.regola)).toEqual(['decisione', 'testo.ordine']);
    expect(r.applicati[0]).toMatchObject({ prima: 'Montespesulano', dopo: 'Montpellier' });
    const due = elabora(r.tabella, d, 'correggi');
    expect(due.applicati).toEqual([]);
    expect(due.daDecidere).toEqual([]);
  });

  it('decisione identità in un campo a voci: la voce decisa non viene riscritta dal controllo', () => {
    const d = piccole({ decisioni: { persone: { 'Beatrice da Vicenza': 'Beatrice da Vicenza' } } });
    const r = elabora(una({ persone: 'Beatrice da Vicenza|Alfa, Bruno' }), d, 'correggi');
    expect(r.tabella.righe[0]?.persone).toBe('Alfa, Bruno|Beatrice da Vicenza');
    expect(tutti(r).some((e) => e.regola === 'persona.nome-luogo')).toBe(false);
    expect(r.applicati).toEqual([
      expect.objectContaining({ regola: 'testo.ordine', prima: 'Beatrice da Vicenza|Alfa, Bruno', dopo: 'Alfa, Bruno|Beatrice da Vicenza' }),
    ]);
    const due = elabora(r.tabella, d, 'correggi');
    expect(due.applicati).toEqual([]);
    expect(due.tabella).toEqual(r.tabella);
  });

  it('decisione su una voce verso una forma che il controllo riscriverebbe: resta, con esito visibile', () => {
    const d = piccole({ decisioni: { persone: { 'Bea V.': 'Beatrice da Vicenza' } } });
    const r = elabora(una({ persone: 'Bea V.|Zeta da Modena|Alfa, Bruno' }), d, 'correggi');
    expect(r.tabella.righe[0]?.persone).toBe('Alfa, Bruno|Beatrice da Vicenza|Modena, Zeta da');
    expect(r.applicati.map((e) => [e.regola, e.prima, e.dopo])).toEqual([
      ['decisione', 'Bea V.', 'Beatrice da Vicenza'],
      ['persona.nome-luogo', 'Zeta da Modena', 'Modena, Zeta da'],
      ['testo.ordine', 'Beatrice da Vicenza|Modena, Zeta da|Alfa, Bruno', 'Alfa, Bruno|Beatrice da Vicenza|Modena, Zeta da'],
    ]);
    const due = elabora(r.tabella, d, 'correggi');
    expect(due.applicati).toEqual([]);
    expect(due.tabella).toEqual(r.tabella);
  });

  it('valore intero prima della pulizia; catene risolte; nessun ciclo infinito', () => {
    const d = piccole({ decisioni: { titolo: { ' vecchio ': 'Medio', Medio: 'Nuovo', A: 'B', B: 'A' } } });
    const r = elabora(tabella([riga({ titolo: ' vecchio ' }), riga({ titolo: 'A' })]), d, 'correggi');
    expect(r.tabella.righe[0]?.titolo).toBe('Nuovo');
    expect(r.tabella.righe[1]?.titolo).toBe('A'); // ciclo A→B→A: si ferma, «A» è una forma decisa e resta
    expect(elabora(r.tabella, d, 'correggi').applicati.filter((e) => e.riga === r.tabella.numeriRiga[0])).toEqual([]);
  });
});

describe('modalità e immutabilità', () => {
  it('l’ingresso non viene mai modificato (righe congelate)', () => {
    const t = congela(tabellaBrief());
    const copia = structuredClone(t);
    for (const m of ['correggi', 'verifica'] as const) {
      const r = elabora(t, regole, m);
      expect(r.tabella).not.toBe(t);
      expect(r.tabella.righe).not.toBe(t.righe);
      r.tabella.righe.forEach((x, i) => expect(x).not.toBe(t.righe[i]));
      expect(r.tabella.numeriRiga).not.toBe(t.numeriRiga);
      expect(r.tabella.extra).not.toBe(t.extra);
    }
    expect(t).toEqual(copia);
  });

  it('extra mai toccato; campo senza regola passato com’è', () => {
    const t = tabellaBrief();
    const senzaRegola = { ...regole, campi: { ...regole.campi } };
    delete (senzaRegola.campi as Partial<typeof regole.campi>).lingua;
    const r = elabora(t, senzaRegola, 'correggi');
    expect(r.tabella.righe[0]?.lingua).toBe('Italiano|Latino');
    expect(tutti(r).some((e) => e.campo === 'lingua')).toBe(false);
    expect(r.tabella.extra).toEqual(t.extra);
  });

  it('riepilogo: conteggio per regola di tutti gli esiti', () => {
    const r = elabora(tabellaBrief(), regole, 'correggi');
    const atteso: Record<string, number> = {};
    for (const e of tutti(r)) atteso[e.regola] = (atteso[e.regola] ?? 0) + 1;
    expect(r.riepilogo).toEqual(atteso);
  });
});

describe('varianti di persona', () => {
  it('propone di unire le forme in una sola, ma non lo applica mai', () => {
    const t = tabella([
      riga({ persone: 'Bianchi, Luca' }),
      riga({ persone: 'Rossi, Mario' }),
      riga({ persone: 'Bianchi, Luca|Mario Rossi' }),
      riga({ persone: 'Rossi Mario' }),
    ]);
    const r = elabora(t, regole, 'correggi');
    const v = tutti(r).filter((e) => e.regola === 'persona.varianti');
    // una proposta per ogni forma diversa dalla scelta («Rossi, Mario»), sulle righe dove compare
    expect(v.map((e) => [e.prima, e.dopo, e.riga])).toEqual(
      expect.arrayContaining([['Mario Rossi', 'Rossi, Mario', t.numeriRiga[2]], ['Rossi Mario', 'Rossi, Mario', t.numeriRiga[3]]]),
    );
    expect(v.every((e) => e.campo === 'persone' && e.certezza === 'dubbia')).toBe(true);
    expect(v[0]?.messaggio).toContain('unirle in «Rossi, Mario»');
    expect(v[0]?.messaggio).toContain('Rossi Mario');
    expect(r.applicati.some((e) => e.regola === 'persona.varianti')).toBe(false);
    expect(r.tabella.righe.map((x) => x.persone)).toEqual(['Bianchi, Luca', 'Rossi, Mario', 'Bianchi, Luca|Mario Rossi', 'Rossi Mario']);
  });
});

describe('varianti di persona: dopo la revisione finale', () => {
  const tab = () => tabella([riga({ persone: 'Rossi, Mario' }), riga({ persone: 'Rossi Mario' })]);
  it('«mantieni» (decisione sulla stessa forma) spegne la proposta', () => {
    const r = elabora(tab(), { ...regole, decisioni: { persone: { 'Rossi Mario': 'Rossi Mario' } } }, 'correggi');
    expect(tutti(r).filter((e) => e.regola === 'persona.varianti')).toEqual([]);
  });
  it('senza nessuna forma «Cognome, Nome» non si propone una forma fuori Guida: solo segnalazione, dopo null', () => {
    const r = elabora(tabella([riga({ persone: 'Mario Rossi' }), riga({ persone: 'Rossi Mario' })]), regole, 'correggi');
    const v = tutti(r).filter((e) => e.regola === 'persona.varianti');
    expect(v).toHaveLength(1);
    expect(v[0]?.dopo).toBeNull();
  });
  it('il messaggio non promette che nel portale resti una sola persona', () => {
    const v = tutti(elabora(tab(), regole, 'correggi')).filter((e) => e.regola === 'persona.varianti');
    expect(v[0]?.messaggio).not.toMatch(/nel portale resta/);
    expect(v[0]?.messaggio).toContain('unirle in «Rossi, Mario»');
  });
});

describe('robustezza e idempotenza (fuzz)', () => {
  it('righe vuote, campi mancanti, valori lunghissimi, unicode', () => {
    const mancante = riga({ titolo: 'x' }) as Partial<ReturnType<typeof riga>>;
    delete mancante.persone;
    delete mancante.lingua;
    const lungo = 'Magia|'.repeat(5000) + 'Modena (' + 'a'.repeat(20000);
    const t = tabella([
      riga(),
      mancante as ReturnType<typeof riga>,
      riga(Object.fromEntries(CAMPI.map((c) => [c, lungo]))),
      riga(Object.fromEntries(CAMPI.map((c) => [c, '👍 Ελληνικά|漢字; ǅ (ß)']))),
    ]);
    const r = elabora(t, regole, 'correggi');
    expect(r.tabella.righe[0]).toEqual(riga());
    expect('persone' in (r.tabella.righe[1] as object)).toBe(false);
    expect(elabora(r.tabella, regole, 'correggi').applicati).toEqual([]);
  });

  it('fuzz con seme fisso su tutti i 28 campi: secondo passaggio senza correzioni', () => {
    const rnd = generatore(20261201);
    const righe = Array.from({ length: 400 }, () => rigaCasuale(rnd));
    for (const reg of [regole, piccole()]) {
      const uno = elabora(tabella(righe), reg, 'correggi');
      const due = elabora(uno.tabella, reg, 'correggi');
      const resti = due.applicati.map((e) => `${e.campo} ${JSON.stringify(e.prima)} → ${JSON.stringify(e.dopo)} (${e.regola})`);
      expect(resti).toEqual([]);
      expect(due.tabella).toEqual(uno.tabella);
    }
  });

  it.each([
    ['persone', 'Atti,.Fiorenza'],
    ['persone', 'Rossi,'],
    ['persone', 'Rossi ,|Bianchi, Luca'],
    ['tipologiaSupporto', 'volumi\n.'],
    ['tipologiaSupporto', 'Rossi, Mario|; .'],
    ['lingua', '|Bologna(ßModena'],
    ['soggettario', '|magia (x'],
  ] as const)('casi trovati dal fuzz: %s %j stabile al secondo passaggio', (campo, v) => {
    const uno = elabora(una({ [campo]: v }), regole, 'correggi');
    const due = elabora(uno.tabella, regole, 'correggi');
    expect(due.applicati).toEqual([]);
  });

  it('la tabella restituita ha la stessa forma dell’ingresso', () => {
    const t: Tabella = tabellaBrief();
    const r = elabora(t, regole, 'correggi');
    expect(Object.keys(r.tabella).sort()).toEqual(Object.keys(t).sort());
    expect(r.tabella.numeriRiga).toEqual(t.numeriRiga);
  });
});

describe('eccezioni d’ordine', () => {
  const conOrdine = () =>
    piccole({ eccezioniOrdine: [{ id: 'ruoli', archivio: 'Teresiana', campo: 'persone', ordine: 'nessuno', motivo: 'Voci ordinate per ruolo.' }] });
  const valori = { persone: 'Rossi , Carlo (Autore)|Bianchi, Anna (Censore)', soggettario: 'Magia|Ebraismo' };

  it('salta solo l’ordine alfabetico di quel campo in quell’archivio; gli altri controlli restano', () => {
    const r = elabora(una(valori, 'Biblioteca Teresiana - X.xlsx'), conOrdine(), 'correggi');
    expect(r.tabella.righe[0]?.persone).toBe('Rossi, Carlo (Autore)|Bianchi, Anna (Censore)');
    expect(r.tabella.righe[0]?.soggettario).toBe('Ebraismo|Magia');
    expect(tutti(r).some((e) => e.campo === 'persone' && e.regola === 'testo.ordine')).toBe(false);
    expect(r.tabella.avvisi.join(' ')).toMatch(/eccezione\.ruoli/);
  });
  it('in un altro archivio l’ordine si applica', () => {
    const r = elabora(una(valori, 'Modena.xlsx'), conOrdine(), 'correggi');
    expect(r.tabella.righe[0]?.persone).toBe('Bianchi, Anna (Censore)|Rossi, Carlo (Autore)');
    expect(r.tabella.avvisi).toEqual([]);
  });
  it('idempotente', () => {
    const a = elabora(una(valori, 'Biblioteca Teresiana - X.xlsx'), conOrdine(), 'correggi');
    const b = elabora(a.tabella, conOrdine(), 'correggi');
    expect(b.applicati).toEqual([]);
    expect(b.tabella.righe).toEqual(a.tabella.righe);
  });
});

describe('virgolette del regesto: idempotenza', () => {
  it('rielaborato due volte non dà più testo.virgolette', () => {
    const uno = elabora(tabella([riga({ segnatura: 'a', regesto: 'Contiene "Il Principe".' })], 'x.xlsx'), regole, 'correggi');
    expect(uno.tabella.righe[0]?.regesto).toBe('Contiene “Il Principe”.');
    const due = elabora(uno.tabella, regole, 'correggi');
    expect([...due.applicati, ...due.daDecidere].some((x) => x.regola === 'testo.virgolette')).toBe(false);
  });
});

describe('sinonimi del soggettario nel motore', () => {
  it('«Magia|Stregoneria» in correggi dà un solo «Magia»', () => {
    const r = elabora(tabella([riga({ segnatura: 'a', soggettario: 'Magia|Stregoneria' })], 'x.xlsx'), regole, 'correggi');
    expect(r.tabella.righe[0]?.soggettario).toBe('Magia');
  });
});

describe('controlli tra campi nel motore', () => {
  const filza = () => una({ segnatura: 'a', titolo: 't', estremoRemoto: '1600', tipologiaSupporto: 'filza', supportoMateriale: 'cartaceo' });
  it('correggi: il supporto diventa cartacea con esito probabile; idempotente', () => {
    const r = elabora(filza(), regole, 'correggi');
    expect(r.tabella.righe[0]?.supportoMateriale).toBe('cartacea');
    expect(tutti(r).find((x) => x.regola === 'supporto.concordanza')).toMatchObject({ certezza: 'probabile', prima: 'cartaceo', dopo: 'cartacea' });
    const due = elabora(r.tabella, regole, 'correggi');
    expect(tutti(due).some((x) => x.regola === 'supporto.concordanza')).toBe(false);
  });
  it('verifica: il supporto resta cartaceo, l’esito c’è', () => {
    const r = elabora(filza(), regole, 'verifica');
    expect(r.tabella.righe[0]?.supportoMateriale).toBe('cartaceo');
    expect(tutti(r).some((x) => x.regola === 'supporto.concordanza')).toBe(true);
  });
  it('128 cc.: quantità 128 e unità per carte in correggi', () => {
    const r = elabora(una({ segnatura: 'a', titolo: 't', estremoRemoto: '1600', consistenzaQuantita: '128 cc.' }), regole, 'correggi');
    expect(r.tabella.righe[0]).toMatchObject({ consistenzaQuantita: '128', consistenzaUnita: 'per carte' });
    const due = elabora(r.tabella, regole, 'correggi');
    expect(tutti(due).filter((x) => x.regola.startsWith('incrocio.consistenza'))).toEqual([]);
  });
});

describe('varianti quasi identiche nel foglio', () => {
  const foglio = () => {
    const righe = Array.from({ length: 11 }, (_, i) => riga({ segnatura: `s${i}`, titolo: 't', estremoRemoto: '1600', soggettiCitati: 'Diocesi di Modena' }));
    righe.push(riga({ segnatura: 'rara', titolo: 't', estremoRemoto: '1600', soggettiCitati: 'Diocesi di Módena' }));
    return tabella(righe, 'x.xlsx');
  };
  it('un esito variante.refuso dubbio sulla riga della rara, mai applicato', () => {
    const r = elabora(foglio(), regole, 'correggi');
    const e = tutti(r).filter((x) => x.regola === 'variante.refuso');
    expect(e).toHaveLength(1);
    expect(e[0]).toMatchObject({ campo: 'soggettiCitati', prima: 'Diocesi di Módena', dopo: 'Diocesi di Modena', certezza: 'dubbia', riga: r.tabella.numeriRiga[11] });
    expect(r.tabella.righe[11]?.soggettiCitati).toBe('Diocesi di Módena');
  });
  it('se la rara è la forma canonica del luogo, il sospetto va sulla comune («Nürnberg» contro «Nurnberg»)', () => {
    const righe = Array.from({ length: 5 }, (_, i) => riga({ segnatura: `s${i}`, titolo: 't', estremoRemoto: '1600', luogoProduzione: 'Nurnberg' }));
    righe.push(riga({ segnatura: 'r', titolo: 't', estremoRemoto: '1600', luogoProduzione: 'Nürnberg' }));
    const r = elabora(tabella(righe, 'x.xlsx'), { ...regole, luoghi: { ...regole.luoghi, 'Nürnberg': 'Nürnberg' } }, 'correggi');
    const e = tutti(r).filter((x) => x.regola === 'variante.refuso');
    expect(e.length).toBeGreaterThan(0);
    expect(e.every((x) => x.prima === 'Nurnberg' && x.dopo === 'Nürnberg')).toBe(true);
  });
  it('un solo caso in raggruppaCasi', () => {
    const r = elabora(foglio(), regole, 'correggi');
    const { casi } = raggruppaCasi([r], 'correggi');
    expect(casi.filter((c) => c.regola === 'variante.refuso')).toHaveLength(1);
  });
  it('la decisione sulla voce la applica e il caso sparisce', () => {
    const r = elabora(foglio(), { ...regole, decisioni: { soggettiCitati: { 'Diocesi di Módena': 'Diocesi di Modena' } } }, 'correggi');
    expect(r.tabella.righe[11]?.soggettiCitati).toBe('Diocesi di Modena');
    expect(tutti(r).some((x) => x.regola === 'variante.refuso')).toBe(false);
  });
});

describe('politica di progetto: nomeLuogo proposta', () => {
  it('«Beatrice da Vicenza»: la riscrittura è «solo proposta» (dubbia, con la forma proposta), non «sicura»', () => {
    expect(regole.politiche.nomeLuogo).toBe('proposta');
    const r = elabora(una({ persone: 'Beatrice da Vicenza' }), regole, 'correggi');
    expect(r.applicati).toEqual([]);
    expect(r.daDecidere.map((e) => [e.regola, e.certezza, e.dopo])).toContainEqual(['persona.nome-luogo', 'dubbia', 'Vicenza, Beatrice da']);
  });
});

describe('terzo livello «solo proposta» (9/12): il file resta com’è, la proposta va tra i casi da decidere', () => {
  it('«Beatrice da Vicenza» con la politica «sicura» ma non stretta («Andrea da Santa Maria»): non si applica da sola', () => {
    const r = elabora(una({ persone: 'Beatrice da Vicenza' }), regole, 'correggi');
    expect(r.tabella.righe[0]?.persone).toBe('Beatrice da Vicenza');
    const e = r.daDecidere.find((x) => x.regola === 'persona.nome-luogo');
    expect(e?.dopo).toBe('Vicenza, Beatrice da');
    expect(e?.certezza).toBe('dubbia');
  });
  it('con nomeLuogo «sicura» la forma stretta si applica, quella non stretta («Geminiano da Roma», luogo religioso) resta solo proposta', () => {
    const sicura = { ...regole, politiche: { ...regole.politiche, nomeLuogo: 'sicura' as const, luoghiReligiosi: ['Roma'] } };
    expect(elabora(una({ persone: 'Beatrice da Vicenza' }), sicura, 'correggi').tabella.righe[0]?.persone).toBe('Vicenza, Beatrice da');
    const larga = elabora(una({ persone: 'Geminiano da Roma' }), sicura, 'correggi');
    expect(larga.tabella.righe[0]?.persone).toBe('Geminiano da Roma');
    expect(larga.daDecidere.find((x) => x.regola === 'persona.nome-luogo')?.certezza).toBe('dubbia');
  });
  it('«luogo.estero»: «Londra» non è riscritto da solo e la proposta è tra i casi, non «probabile»', () => {
    const r = elabora(una({ luoghiCitati: 'Londra' }), regole, 'correggi');
    expect(r.tabella.righe[0]?.luoghiCitati).toBe('Londra');
    const e = r.daDecidere.find((x) => x.regola === 'luogo.estero');
    expect(e?.certezza).toBe('dubbia');
    expect(e?.dopo).toBe('London (Londra)');
    const caso = raggruppaCasi([r], 'correggi').casi.find((c) => c.regola === 'luogo.estero');
    expect(caso?.applicata).toBe(false);
    expect(caso?.proposta).toBe(e?.dopo);
  });
});

describe('intervallo di anni in un solo campo e scelta del curatore', () => {
  const t = () => tabella([riga({ segnatura: 'B. 4', titolo: 'Atti', estremoRemoto: '1644-1650' })]);
  const arco = (r: ReturnType<typeof elabora>) => r.daDecidere.filter((e) => e.regola === 'data.arco');

  it('senza scelte: il caso c\'è (due esiti probabili) e la riga è già distribuita in «correggi»', () => {
    const r = elabora(t(), regole, 'correggi');
    expect(arco(r)).toHaveLength(2);
    expect(r.tabella.righe[0]).toMatchObject({ estremoRemoto: '1644', estremoRecente: '1650' });
  });

  it('con «accetta» salvata (1644-1650 → 1644): distribuisce ma non lo ripropone come caso', () => {
    const r = elabora(t(), regole, 'correggi', { valori: { estremoRemoto: { '1644-1650': '1644' } }, fascicoli: [] });
    expect(arco(r)).toEqual([]);
    expect(r.tabella.righe[0]).toMatchObject({ estremoRemoto: '1644', estremoRecente: '1650' });
  });

  it('con «mantieni» salvata (1644-1650 → 1644-1650): il valore resta e nessun caso', () => {
    const r = elabora(t(), regole, 'correggi', { valori: { estremoRemoto: { '1644-1650': '1644-1650' } }, fascicoli: [] });
    expect(arco(r)).toEqual([]);
    expect(r.tabella.righe[0]).toMatchObject({ estremoRemoto: '1644-1650', estremoRecente: '' });
  });
});

describe('stabilità: ciò che il tool ha scritto non si segnala al secondo passaggio', () => {
  it('«Sant’Uffizio» proposto al posto di «Inquisizione di Roma» ripassa senza eccezioni né dubbi', () => {
    const primo = elabora(una({ soggettoProduttore: 'Inquisizione di Roma' }, 'Roma.xlsx'), regole, 'correggi');
    expect(primo.tabella.righe[0]?.soggettoProduttore).toBe("Sant'Uffizio");
    const secondo = elabora(primo.tabella, regole, 'correggi');
    expect(tutti(secondo).filter((e) => e.campo === 'soggettoProduttore')).toEqual([]);
  });

  it('«Più produttori» resta anche quando una voce della cella è già decisa', () => {
    const t = una({ soggettoProduttore: 'Inquisizione di Napoli|Inquisizione di Roma' }, 'Napoli.xlsx');
    const decisa = elabora(t, { ...regole, decisioni: { ...regole.decisioni, soggettoProduttore: { 'Inquisizione di Roma': "Sant'Uffizio" } } }, 'correggi');
    expect(decisa.tabella.righe[0]?.soggettoProduttore).toBe("Inquisizione di Napoli|Sant'Uffizio");
    expect(decisa.daDecidere.filter((e) => e.campo === 'soggettoProduttore').map((e) => e.regola)).toEqual(['vocabolario.produttore-multiplo']);
  });
  it('«Più produttori» non si moltiplica al secondo passaggio', () => {
    const primo = elabora(una({ soggettoProduttore: 'Inquisizione di Napoli|Inquisizione di Roma' }, 'Napoli.xlsx'), regole, 'correggi');
    const secondo = elabora(primo.tabella, regole, 'correggi');
    const regoleDi = (r: typeof primo) => r.daDecidere.filter((e) => e.campo === 'soggettoProduttore').map((e) => e.regola);
    expect(regoleDi(secondo)).toEqual(regoleDi(primo).filter((x) => x === 'vocabolario.produttore-multiplo'));
  });
});
