// Tabelle di prova per il motore.
import { CAMPI, type Campo, type Riga, type Tabella } from '../../src/core/tipi';

/** Riga con tutti i 28 campi vuoti, salvo quelli indicati. */
export function riga(valori: Partial<Riga> = {}): Riga {
  const r = Object.fromEntries(CAMPI.map((c) => [c, ''])) as Riga;
  return { ...r, ...valori };
}

export function tabella(righe: Riga[], nomeFile = 'Prova.xlsx', extra: Tabella['extra'] = []): Tabella {
  return {
    nomeFile,
    generazione: 'nuovo',
    nomeFoglio: 'Tab',
    righe,
    // righe del foglio non consecutive: la 3 era vuota ed è stata scartata
    numeriRiga: righe.map((_, i) => (i < 1 ? i + 2 : i + 3)),
    extra,
    avvisi: [],
  };
}

/** La tabella di 4 righe del brief (Task 9, Step 1). */
export function tabellaBrief(): Tabella {
  return tabella(
    [
      riga({ segnatura: 'b. 1', lingua: 'Italiano|Latino' }),
      riga({ segnatura: 'b. 2', soggettario: 'Amminisrazione' }),
      riga({ segnatura: 'b. 3', soggettoProduttore: 'Giunta di giurisdizione (Genova)' }),
      riga({ segnatura: 'b. 4', luogoConservazione: 'Archivio di Stato di Modena' }),
    ],
    'ASGe_Genova_Tab.xlsx',
    [{ intestazione: 'Colonna in più', valori: ['x', '', 'y', 'z'] }],
  );
}

/** Generatore pseudo-casuale con seme fisso. */
export function generatore(seme: number): () => number {
  let s = seme >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
}

const PEZZI = [
  '|', ';', '; ', '(', ')', ',', ' ', '  ', '\n', '.', '*', '!', '-', '/',
  'a', 'B', 'è', 'z', '1', '1600', '1650', '12/03/1620', 'sec. XV', 'Sec. xvi', 'XVII sec.', 'gennaio',
  'Magia', 'eresia', 'Amminisrazione', 'Crimini Sessuali', 'Italiano', 'latino', 'cartaceo', 'Atti', 'atto',
  'Beatrice da Vicenza', 'Rossi, Mario', 'Narro , Giovanni', 'von Trapp', "Marco d'Aviano", 'Tomaso da Bologna (frate)',
  'Modena', 'Bologna', 'S. Maria', 'S. Uffizio', 'Fiorenza', 'Borgo San Donnino', 'Archivio di Stato di Modena',
  'Inquisizione di Modena', 'inquisizione di bologna', "Sant'Uffizio", 'Curia di Roma', 'Giunta di giurisdizione (Genova)',
  'originale', 'Moderna', 'per 1-103', 'Per carte', 'volumi', 'Fascicolo.', '297 mm', '1r-[51v]', '2026-02-01', '0',
  'https://w3id.org/x', 'Ελληνικά', '漢字', '👍', 'ǅ', 'ß',
];

/** Una riga «sporca» su tutti i 28 campi. */
export function rigaCasuale(rnd: () => number): Riga {
  const r = riga();
  for (const c of CAMPI) {
    let v = '';
    const n = Math.floor(rnd() * 6);
    for (let k = 0; k < n; k++) v += PEZZI[Math.floor(rnd() * PEZZI.length)];
    r[c as Campo] = v;
  }
  return r;
}
