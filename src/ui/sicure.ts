// Le correzioni sicure già applicate, riassunte per la pagina di revisione: per regola (con le coppie «prima → dopo»
// più frequenti) e per busta. Dati semplici, clonabili con postMessage.
import type { RisultatoElaborazione } from '../core/motore';
import type { Campo } from '../core/tipi';

/** Quante coppie distinte tenere per regola: le altre si contano soltanto. */
export const MAX_COPPIE = 200;

interface CoppiaSicura {
  prima: string;
  dopo: string;
  celle: number;
}

export interface SicureRegola {
  foglio: string;
  regola: string;
  campo: Campo;
  celle: number;
  fascicoli: number;
  /** Le più frequenti per prime, al massimo `MAX_COPPIE`. */
  coppie: CoppiaSicura[];
  /** Celle delle coppie non conservate. */
  omesse: number;
}

export interface SicurePerBusta {
  foglio: string;
  busta: string | null;
  celle: number;
}

export function riassumiSicure(risultati: RisultatoElaborazione[]): { sicure: SicureRegola[]; sicurePerBusta: SicurePerBusta[] } {
  const sicure: SicureRegola[] = [];
  const sicurePerBusta: SicurePerBusta[] = [];
  for (const r of risultati) {
    const foglio = r.tabella.nomeFoglio;
    const gruppi = new Map<string, { regola: string; campo: Campo; celle: number; righe: Set<number>; coppie: Map<string, CoppiaSicura> }>();
    const buste = new Map<string | null, number>();
    for (const e of r.applicati) {
      const chiave = `${e.regola}|${e.campo}`;
      let g = gruppi.get(chiave);
      if (!g) gruppi.set(chiave, (g = { regola: e.regola, campo: e.campo, celle: 0, righe: new Set(), coppie: new Map() }));
      g.celle++;
      g.righe.add(e.riga);
      if (e.dopo !== null) {
        const k = JSON.stringify([e.prima, e.dopo]);
        const c = g.coppie.get(k);
        if (c) c.celle++;
        else g.coppie.set(k, { prima: e.prima, dopo: e.dopo, celle: 1 });
      }
      buste.set(e.busta, (buste.get(e.busta) ?? 0) + 1);
    }
    for (const g of gruppi.values()) {
      const tutte = [...g.coppie.values()].sort((a, b) => b.celle - a.celle || a.prima.localeCompare(b.prima, 'it'));
      const tenute = tutte.slice(0, MAX_COPPIE);
      sicure.push({
        foglio,
        regola: g.regola,
        campo: g.campo,
        celle: g.celle,
        fascicoli: g.righe.size,
        coppie: tenute,
        omesse: tutte.slice(MAX_COPPIE).reduce((n, c) => n + c.celle, 0),
      });
    }
    for (const [busta, celle] of buste) sicurePerBusta.push({ foglio, busta, celle });
  }
  return { sicure, sicurePerBusta };
}
