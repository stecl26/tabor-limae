import { expect } from 'vitest';
import { gen, property } from '@anomaly/tear/pbt';
import { propTest } from '@anomaly/tear/pbt/vitest';
import { controllaData, periodoData } from '../src/core/controlli/data';

const MESI = ['gennaio', 'marzo', 'Marzo', 'DICEMBRE', 'febbraio'];
const SECOLI = ['XV', 'XVII', 'XIX', 'xvi'];

/** Date plausibili e sbagliate: numeri piccoli, così confini e collisioni (29 febbraio, mese 13, anno 1900) capitano spesso. */
const dataQualsiasi = gen.oneOf(
  gen.int({ min: 1395, max: 1905 }).map(String),
  gen.tuple(gen.int({ min: 1395, max: 1905 }), gen.int({ min: 0, max: 13 }), gen.int({ min: 0, max: 32 }))
    .map(([a, m, g]) => `${a}-${String(m).padStart(2, '0')}-${String(g).padStart(2, '0')}`),
  gen.tuple(gen.int({ min: 0, max: 32 }), gen.int({ min: 0, max: 13 }), gen.int({ min: 1395, max: 1905 }), gen.constantFrom('/', '-'))
    .map(([g, m, a, s]) => `${g}${s}${m}${s}${a}`),
  gen.tuple(gen.int({ min: 1, max: 31 }), gen.constantFrom(...MESI), gen.int({ min: 1395, max: 1905 })).map(([g, m, a]) => `${g} ${m} ${a}`),
  gen.tuple(gen.constantFrom(...MESI), gen.int({ min: 1395, max: 1905 })).map(([m, a]) => `${m} ${a}`),
  gen.tuple(gen.constantFrom('sec', 'sec.', 'Sec.', 'secolo', 'fine sec.', 'inizio sec.', 'prima metà del sec.'), gen.constantFrom(...SECOLI)).map(([p, s]) => `${p} ${s}`),
  gen.constantFrom(...SECOLI).map((s) => `${s} sec.`),
  gen.tuple(gen.int({ min: 1395, max: 1905 }), gen.int({ min: 1395, max: 1905 })).map(([a, b]) => `${a}-${b}`),
  gen.tuple(gen.int({ min: 1395, max: 1905 }), gen.int({ min: 1395, max: 1905 })).map(([a, b]) => `${a}|${b}`),
  gen.string({ maxLength: 12 }),
);

propTest(
  'controllaData: riapplicarla al valore corretto non cambia più nulla',
  property(dataQualsiasi, (v, cx) => {
    const r1 = controllaData(v);
    cx.collect(r1.esiti.length === 0 ? 'valida' : r1.esiti[0]!.certezza);
    const r2 = controllaData(r1.valore);
    expect(r2.valore, 'stabile').toBe(r1.valore);
    // dopo una correzione sicura la forma deve essere già quella della Guida: nessun'altra correzione sicura
    expect(r2.esiti.filter((e) => e.certezza === 'sicura'), 'nessuna-sicura-ripetuta').toEqual([]);
  }),
);

propTest(
  'controllaData: una forma senza esiti ha un periodo, e il periodo è un intervallo ordinato',
  property(dataQualsiasi, (v) => {
    const r = controllaData(v);
    if (v.trim() === '' || r.esiti.length > 0) return;
    const p = periodoData(r.valore);
    expect(p, 'valida-ha-periodo').not.toBeNull();
    expect(p!.da <= p!.a, 'da-prima-di-a').toBe(true);
  }),
);
