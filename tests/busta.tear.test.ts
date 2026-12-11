import { beforeAll, expect } from 'vitest';
import { resolve } from 'node:path';
import { gen, property } from '@anomaly/tear/pbt';
import { propTest } from '@anomaly/tear/pbt/vitest';
import { elaboraDati } from '../src/ui/elabora-diretto';
import { elabora } from '../src/core/motore';
import type { Regole } from '../src/core/regole';
import { caricaRegoleDaCartella } from '../src/core/regole-node';
import { riga, tabella } from './fixtures/tabelle';
import { xlsxDi } from './fixtures/xlsx';

let regole: Regole;
beforeAll(async () => { regole = await caricaRegoleDaCartella(resolve(__dirname, '../regole')); });

/** Poche segnature e pochi errori, così le collisioni (stessa busta, busta in minuscolo, nessuna busta) capitano spesso. */
const segnatura = gen.constantFrom('b. 1', 'B. 1', 'b. 2', 'B. 2, fasc. 1', 'b.3, f.2', '', '   ');
const remoto = gen.constantFrom('', '1625', '1644-1650', '31/02/1650', 'boh', 'XVII sec.', '09/01/1625');
const soggettario = gen.constantFrom('', 'Amminisrazione', 'Magia');
const rigaXlsx = gen.record({ s: segnatura, r: remoto, g: soggettario });

propTest(
  'Per busta: ogni caso sta sotto una busta della griglia, per ogni segnatura e in ogni modalità',
  { maxRuns: 40 }, // ogni prova legge e scrive un xlsx: poche, ma con segnature che si ripetono
  property(gen.array(rigaXlsx, { minLength: 1, maxLength: 4 }), gen.constantFrom('correggi', 'verifica'), async (righe, modalita, cx) => {
    const dati = await xlsxDi(righe.map((x, i) => ({ Segnatura: x.s, Titolo: 'T' + i, 'Estremo remoto': x.r, Soggettario: x.g })));
    const e = await elaboraDati(dati, 'prova.xlsx', modalita);
    cx.collect(e.revisione.casi.length === 0 ? 'nessun caso' : 'con casi');
    const griglia = new Set(e.revisione.fogli.flatMap((f) => f.buste.map((b) => b.busta)));
    for (const c of e.revisione.casi) {
      for (const f of c.fascicoli) expect(griglia.has(f.busta), 'caso-sotto-una-busta').toBe(true);
    }
  }),
);

/** Intervalli «a-b» con a < b, in anni piccoli: la distribuzione in due estremi è sempre possibile. */
const intervallo = gen.tuple(gen.int({ min: 1400, max: 1890 }), gen.int({ min: 1, max: 9 })).map(([a, d]) => [a, a + d] as const);

propTest(
  'bozza: «accetta» su un intervallo di anni lo distribuisce e non lo ripropone come caso',
  property(intervallo, (anni) => {
    const [a, b] = anni;
    const t = tabella([riga({ segnatura: 'B. 1', titolo: 'Atti', estremoRemoto: `${a}-${b}` })]);
    const r = elabora(t, regole, 'correggi', { valori: { estremoRemoto: { [`${a}-${b}`]: String(a) } }, fascicoli: [] });
    expect(r.daDecidere.filter((e) => e.regola === 'data.arco'), 'arco-non-riproposto').toEqual([]);
    expect(r.tabella.righe[0]!.estremoRemoto, 'remoto').toBe(String(a));
    expect(r.tabella.righe[0]!.estremoRecente, 'recente').toBe(String(b));
  }),
);
