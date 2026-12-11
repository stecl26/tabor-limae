import { beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { caricaRegoleDaCartella } from '../src/core/regole-node';
import type { Regole } from '../src/core/regole';
import type { Campo } from '../src/core/tipi';
import { controllaTesto, ordinaVoci } from '../src/core/controlli/testo';
import { CASI_REALI, VALORI_DISORDINATI } from './fixtures/casi-reali';

let regole: Regole;
beforeAll(async () => {
  regole = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
});
const ct = (campo: Campo, v: string) => controllaTesto(v, regole.campi[campo]);
const ids = (campo: Campo, v: string) => ct(campo, v).esiti.map((e) => e.regola);

describe('controllaTesto: separatori e iniziali', () => {
  it('lingua: Italiano|Latino → italiano; latino con separatore e iniziale', () => {
    const r = ct('lingua', 'Italiano|Latino');
    expect(r.valore).toBe('italiano; latino');
    expect(r.esiti.map((e) => e.regola)).toEqual(['testo.separatore', 'testo.iniziale']);
    expect(r.esiti.every((e) => e.certezza === 'sicura' && e.campo === 'lingua')).toBe(true);
  });
  it('lingua già corretta: nessun esito', () => {
    const r = ct('lingua', 'italiano; latino');
    expect(r.valore).toBe('italiano; latino');
    expect(r.esiti).toHaveLength(0);
  });
  it('soggettario: "Eresia ; Magia" → "Eresia|Magia"', () => {
    expect(ct('soggettario', 'Eresia ; Magia').valore).toBe('Eresia|Magia');
  });
  it('persone: spazio prima della virgola', () => {
    const r = ct('persone', 'Narro , Giovanni|Narro, Oddone');
    expect(r.valore).toBe('Narro, Giovanni|Narro, Oddone');
    expect(ids('persone', 'Narro , Giovanni|Narro, Oddone')).toEqual(['testo.spazi']);
  });
  it('parentesi: ; dentro resta, | dentro diventa "; "', () => {
    expect(ct('persone', 'Pius VII (Pio VII; Chiaramonti, Barnaba; papa)').esiti).toHaveLength(0);
    expect(ct('luoghiCitati', 'Solignano Vecchio (Solignano Nuovo|Castelvetro di Modena)').valore).toBe(
      'Solignano Vecchio (Solignano Nuovo; Castelvetro di Modena)',
    );
  });
  it('parentesi annidate e non chiuse non rompono', () => {
    expect(ct('persone', 'Z (a (b|c); d) ; W').valore).toBe('Z (a (b; c); d)|W');
    expect(ct('persone', 'Y (d;e').valore).toBe('Y (d;e');
  });
  it('voci vuote e duplicate: ordine mantenuto', () => {
    expect(ct('soggettario', 'Magia|Magia').valore).toBe('Magia');
    expect(ct('soggettario', 'B|A|').valore).toBe('B|A');
  });
  it('campo senza separatore: ; non viene toccato', () => {
    expect(ct('titolo', 'Uno; due').valore).toBe('Uno; due');
  });
});

describe('controllaTesto: spazi e punto', () => {
  it('conserva le a-capo interne e aggiunge il punto', () => {
    const r = ct('regesto', 'Nome del luogo: Modena\nTipo di reato: Magia');
    expect(r.valore).toBe('Nome del luogo: Modena\nTipo di reato: Magia.');
    expect(r.esiti.map((e) => e.regola)).toEqual(['testo.punto']);
  });
  it('spazio non interrompibile e spazi multipli', () => {
    expect(ct('regesto', 'Abc def  ghi.').valore).toBe('Abc def ghi.');
  });
  it.each(['Davvero?', 'Basta!', 'Così…', 'Disse "no"', 'Già finito.'])('nessun punto dopo %s', (v) => {
    expect(ct('regesto', v).valore).toBe(v);
  });
  it('lo spazio prima dei puntini di omissione resta (descrizione bibliografica, Mantova)', () => {
    // collaudo sul corpus: «Peruš Dani'el ... Ḥavaṣṣelet» diventava «Peruš Dani'el... Ḥavaṣṣelet»
    for (const v of ["Peruš Dani'el ... Ḥavaṣṣelet ha-Šaron", 'Y. Caro, Šulḥan \'aruk ... Ḥošen ha-mišpaṭ, Praga', 'A .. b']) {
      const r = ct('titolo', v);
      expect(r.valore).toBe(v);
      expect(r.esiti).toEqual([]);
    }
    expect(ct('titolo', 'Abc  ... def').valore).toBe('Abc ... def');
    expect(ct('titolo', 'Abc , def .').valore).toBe('Abc, def.');
  });
  it('una nota che finisce con un URL non riceve il punto', () => {
    expect(ct('noteLibere', 'Vedi https://w3id.org/x').valore).toBe('Vedi https://w3id.org/x');
  });
  it('vuoto resta vuoto, senza esiti', () => {
    expect(ct('regesto', '')).toEqual({ valore: '', esiti: [] });
  });
});

describe('controllaTesto: correzioni di revisione', () => {
  it('una nota che inizia con un URL resta identica', () => {
    expect(ct('noteLibere', 'https://w3id.org/x').esiti).toHaveLength(0);
    expect(ct('noteLibere', 'www.x.it').valore).toBe('www.x.it');
  });
  it('«vedi https://…» cambia solo l\'iniziale', () => {
    const r = ct('noteLibere', 'vedi https://w3id.org/x');
    expect(r.valore).toBe('Vedi https://w3id.org/x');
    expect(r.esiti.map((e) => e.regola)).toEqual(['testo.iniziale']);
  });
  it('parentesi sbilanciate: nessuna riscrittura, esito dubbia', () => {
    const r = ct('persone', 'A (b|C|D');
    expect(r.valore).toBe('A (b|C|D');
    expect(r.esiti.map((e) => [e.regola, e.certezza, e.dopo])).toEqual([['testo.separatore', 'dubbia', null]]);
    expect(ct('persone', 'A b)|C').valore).toBe('A b)|C');
    expect(ordinaVoci('B (x|A', regole.campi.persone).valore).toBe('B (x|A');
  });
  it.each(['Magia;', 'Magia,', 'Vedi (a)', 'Citato »', 'Dice ’', 'mail a@b.it', 'sito www.x.it'])(
    'nessun punto dopo %s',
    (v) => {
      expect(ct('noteLibere', v.replace(/^./, (c) => c.toUpperCase())).valore.endsWith('.')).toBe(v.endsWith('.'));
    },
  );
  it('"Magia ;" non diventa "Magia;."', () => {
    expect(ct('regesto', 'Magia ;').valore).toBe('Magia;');
  });
  it.each(['[5', '5]', '1-[5', '[1]-5]'])('quadre sbilanciate %s non valide', (v) => {
    expect(ct('numerazione', v).esiti[0]).toMatchObject({ certezza: 'dubbia' });
  });
});

describe('controllaTesto: URL e identificativi', () => {
  it('manifestIIIF: solo trim', () => {
    const r = ct('manifestIIIF', 'https://w3id.org/vhmml/readingRoom/view/175857 ');
    expect(r.valore).toBe('https://w3id.org/vhmml/readingRoom/view/175857');
    expect(r.esiti.map((e) => e.regola)).toEqual(['testo.spazi']);
  });
  it('idImmagine: niente altro oltre al trim', () => {
    expect(ct('idImmagine', '  abc  ;  d ').valore).toBe('abc  ;  d');
  });
});

describe('controllaTesto: numerazione', () => {
  it.each(['1-141', '1r-141v', '3v-12r', '3v', '1rv', '1r-[51v]', '271-287; 9-155', '584-801; 1-207'])(
    '%s è valida',
    (v) => {
      const r = ct('numerazione', v);
      expect(r.esiti).toHaveLength(0);
      expect(r.valore).toBe(v);
    },
  );
  it.each([
    ['1-104|1-72', '1-104; 1-72'],
    ['1rv, 3v', '1rv; 3v'],
  ])('%s → %s (sicura)', (v, atteso) => {
    const r = ct('numerazione', v);
    expect(r.valore).toBe(atteso);
    expect(r.esiti.map((e) => [e.regola, e.certezza])).toEqual([['testo.numerazione', 'sicura']]);
  });
  it.each(['2026-02-01', '2026-02-01 00:00:00'])('data Excel %s → probabile 1-2', (v) => {
    const r = ct('numerazione', v);
    expect(r.valore).toBe(v);
    expect(r.esiti).toHaveLength(1);
    expect(r.esiti[0]).toMatchObject({ regola: 'testo.numerazione', certezza: 'probabile', dopo: '1-2' });
    expect(r.esiti[0]?.messaggio).toMatch(/Excel ha convertito in data/);
  });
  it('altro → dubbia senza proposta', () => {
    const r = ct('numerazione', 'cc. 1-5 ca.');
    expect(r.valore).toBe('cc. 1-5 ca.');
    expect(r.esiti[0]).toMatchObject({ regola: 'testo.numerazione', certezza: 'dubbia', dopo: null });
  });
});

describe('controllaTesto: zero e numerico', () => {
  it.each(['0', '0.0'])('noteLibere %s → dubbia, valore invariato', (v) => {
    const r = ct('noteLibere', v);
    expect(r.valore).toBe(v);
    expect(r.esiti.map((e) => [e.regola, e.certezza, e.dopo])).toEqual([['testo.zero', 'dubbia', null]]);
  });
  it('regesto 0 → dubbia', () => {
    expect(ids('regesto', '0')).toEqual(['testo.zero']);
  });
  it('altezza: "297 mm" → "297"', () => {
    const r = ct('altezza', '297 mm');
    expect(r.valore).toBe('297');
    expect(r.esiti.map((e) => [e.regola, e.certezza])).toEqual([['testo.numerico', 'sicura']]);
  });
  it('altezza: "circa 30" → dubbia, dopo null', () => {
    const r = ct('altezza', 'circa 30');
    expect(r.valore).toBe('circa 30');
    expect(r.esiti).toHaveLength(1);
    expect(r.esiti[0]).toMatchObject({ regola: 'testo.numerico', certezza: 'dubbia', dopo: null });
  });
  it('altezza: unità diversa da mm → dubbia con proposta ×10 (non applicata)', () => {
    const r = ct('altezza', '30 cm');
    expect(r.valore).toBe('30 cm');
    expect(r.esiti[0]).toMatchObject({ regola: 'testo.dimensione-cm', certezza: 'dubbia', dopo: '300' });
  });
});

describe('casi reali dal corpus', () => {
  it.each(CASI_REALI)('$campo: $input', ({ campo, input, atteso }) => {
    expect(ct(campo, input).valore).toBe(atteso);
  });
});

describe('idempotenza', () => {
  const tutti = [...CASI_REALI, ...VALORI_DISORDINATI];
  it.each(tutti.map((c) => [c.campo, c.input] as const))('%s: %j', (campo, input) => {
    const uno = ct(campo, input);
    const due = ct(campo, uno.valore);
    expect(due.valore).toBe(uno.valore);
    // le correzioni sicure non si ripresentano; restano solo le segnalazioni non applicate
    expect(due.esiti.filter((e) => e.certezza === 'sicura')).toEqual([]);
    if (uno.esiti.every((e) => e.certezza === 'sicura')) expect(due.esiti).toEqual([]);
  });
});

describe('idempotenza: esiti non sicuri e fuzz', () => {
  const casi: [Campo, string][] = [
    ['numerazione', '2026-02-01'],
    ['numerazione', 'cc. 1-5 ca.'],
    ['noteLibere', '0'],
    ['regesto', '0.0'],
    ['altezza', 'circa 30'],
    ['persone', 'A (b|C|D'],
  ];
  it.each(casi)('%s %j: valore stabile', (campo, input) => {
    const uno = ct(campo, input);
    expect(ct(campo, uno.valore).valore).toBe(uno.valore);
    expect(uno.esiti.some((e) => e.certezza !== 'sicura')).toBe(true);
  });

  it('fuzz con seme fisso: valore stabile e nessun esito sicura alla seconda passata', () => {
    let seme = 12345;
    const rnd = () => (seme = (seme * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    const alfabeto = ['|', ';', '(', ')', ',', ' ', '\n', 'a', 'B', 'è', 'z', '.', '1'];
    const campiProva: Campo[] = ['persone', 'soggettario', 'lingua', 'regesto', 'noteLibere', 'luogoProduzione', 'altezza', 'numerazione'];
    for (let i = 0; i < 200; i++) {
      let x = '';
      for (let n = Math.floor(rnd() * 14); n >= 0; n--) x += alfabeto[Math.floor(rnd() * alfabeto.length)];
      for (const campo of campiProva) {
        const uno = ct(campo, x);
        const due = ct(campo, uno.valore);
        expect(due.valore, `${campo} ${JSON.stringify(x)}`).toBe(uno.valore);
        expect(due.esiti.filter((e) => e.certezza === 'sicura'), `${campo} ${JSON.stringify(x)}`).toEqual([]);
      }
    }
  });
});

describe('ordinaVoci', () => {
  const ov = (campo: Campo, v: string) => ordinaVoci(v, regole.campi[campo]);
  it('ordina alfabeticamente', () => {
    const r = ov('soggettario', 'Magia|Eresia|Censura');
    expect(r.valore).toBe('Censura|Eresia|Magia');
    expect(r.esiti).toHaveLength(1);
    expect(r.esiti[0]).toMatchObject({ regola: 'testo.ordine', certezza: 'sicura', campo: 'soggettario' });
  });
  it('lettera base: Èrcole dopo Alfa', () => {
    expect(ov('soggettario', 'Èrcole|Alfa').valore).toBe('Alfa|Èrcole');
    expect(ov('soggettario', 'Zeta|Èrcole|Ercole|Dante').valore).toBe('Dante|Ercole|Èrcole|Zeta');
  });
  it('apostrofi: ordinamento italiano', () => {
    expect(ov('luoghiCitati', "Roma|L'Aquila|Bologna").valore).toBe("Bologna|L'Aquila|Roma");
  });
  it('rispetta le parentesi', () => {
    expect(ov('persone', 'Rossi, Mario (a; b)|Bianchi, Luca').valore).toBe('Bianchi, Luca|Rossi, Mario (a; b)');
  });
  it('luogoProduzione non viene mai riordinato', () => {
    const r = ov('luogoProduzione', 'Modena|Bologna');
    expect(r.valore).toBe('Modena|Bologna');
    expect(r.esiti).toHaveLength(0);
  });
  it('già ordinato: nessun esito; idempotente', () => {
    const uno = ov('soggettario', 'Magia|Eresia|Censura|eresia');
    const due = ov('soggettario', uno.valore);
    expect(due.valore).toBe(uno.valore);
    expect(due.esiti).toHaveLength(0);
  });
  it('controllaTesto non riordina', () => {
    expect(ct('soggettario', 'Magia|Eresia').valore).toBe('Magia|Eresia');
  });
});

describe('controllaTesto: forme della Guida per numerazione e dimensioni', () => {
  it.each([['1 - 141', '1-141'], ['1–141', '1-141'], ['1r – 141v', '1r-141v']])('numerazione %s → %s (sicura)', (v, atteso) => {
    const r = ct('numerazione', v);
    expect(r.valore).toBe(atteso);
    expect(r.esiti.map((e) => [e.regola, e.certezza])).toEqual([['testo.numerazione-trattino', 'sicura']]);
  });
  it.each([['cc. 1-141', '1-141'], ['pp. 3-9', '3-9']])('numerazione %s → proposta %s (probabile)', (v, dopo) => {
    const r = ct('numerazione', v);
    expect(r.valore).toBe(v);
    expect(r.esiti).toEqual([expect.objectContaining({ regola: 'testo.numerazione-sigla', certezza: 'probabile', dopo })]);
  });
  it.each(['1r-141v', '141', '3v-12r', '1r-[51v]'])('numerazione %s invariata', (v) => {
    expect(ct('numerazione', v)).toEqual({ valore: v, esiti: [] });
  });
  it.each([['128 cc.', '128'], ['128 carte', '128']])('quantità %s → %s (probabile)', (v, dopo) => {
    const r = ct('consistenzaQuantita', v);
    expect(r.valore).toBe(v);
    expect(r.esiti).toEqual([expect.objectContaining({ regola: 'testo.quantita-unita', certezza: 'probabile', dopo })]);
  });
  it.each([['30,5', '305'], ['30 cm', '300'], ['29.7', '297']])('altezza %s → %s (dubbia)', (v, dopo) => {
    expect(ct('altezza', v).esiti).toEqual([expect.objectContaining({ regola: 'testo.dimensione-cm', certezza: 'dubbia', dopo })]);
  });
  it.each(['300', '1200', '0'])('altezza %s: nessuna proposta ×10', (v) => {
    expect(ct('altezza', v).esiti.some((e) => e.regola === 'testo.dimensione-cm')).toBe(false);
  });
  it('altezza 300 mm resta sicura', () => {
    expect(ct('altezza', '300 mm')).toMatchObject({ valore: '300' });
  });
});

describe('controllaTesto: virgolette del regesto', () => {
  it('coppia di virgolette dritte → apicali (probabile)', () => {
    const r = ct('regesto', 'Contiene "Il Principe".');
    expect(r.valore).toBe('Contiene "Il Principe".');
    expect(r.esiti).toEqual([expect.objectContaining({ regola: 'testo.virgolette', certezza: 'probabile', dopo: 'Contiene “Il Principe”.' })]);
  });
  it('più coppie', () => {
    expect(ct('regesto', 'Cita "A" e "B".').esiti[0]).toMatchObject({ dopo: 'Cita “A” e “B”.' });
  });
  it('numero dispari → dubbia senza proposta', () => {
    expect(ct('regesto', 'Contiene "Il Principe.').esiti).toEqual([expect.objectContaining({ regola: 'testo.virgolette', certezza: 'dubbia', dopo: null })]);
  });
  it.each(['Contiene “Il Principe”.', "Contiene l'Utopia."])('%s: nessun esito', (v) => {
    expect(ct('regesto', v).esiti.some((e) => e.regola === 'testo.virgolette')).toBe(false);
  });
  it('solo nel regesto', () => {
    expect(ct('noteLibere', 'Dice "ciao".').esiti.some((e) => e.regola === 'testo.virgolette')).toBe(false);
  });
});
