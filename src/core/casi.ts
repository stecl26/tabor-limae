// Casi distinti: le voci uguali (stesso campo, stessa forma, stessa proposta) diventano una sola decisione.
import { applicabile } from './applicabili';
import type { Modalita, RisultatoElaborazione } from './motore';
import type { Campo, Posizione } from './tipi';

/** Un fascicolo toccato da un caso: la riga del foglio, con segnatura, busta e fascicolo. */
export interface FascicoloToccato extends Posizione {
  riga: number;
}

export interface Caso {
  /** Il foglio (archivio) in cui compare: una scelta vale per quel foglio, non per gli altri. */
  foglio: string;
  campo: Campo;
  prima: string;
  /** `null` se la regola segnala senza proporre: il curatore scrive lui la forma giusta (o «mantieni»). */
  proposta: string | null;
  certezza: 'probabile' | 'dubbia';
  regola: string;
  /** La spiegazione della regola, in italiano, per chi compila il foglio. */
  messaggio: string;
  /** Quante celle tocca la decisione nel foglio. */
  celle: number;
  /** I fascicoli toccati, una volta ciascuno, nell'ordine del foglio. */
  fascicoli: FascicoloToccato[];
  /** Vera se la proposta è già nel file corretto: «probabili» applicabili in modalità «correggi». */
  applicata: boolean;
}

export interface Casi {
  casi: Caso[];
  /** Luoghi non in lista: vanno nel foglio «Località», non in «Decisioni». */
  luoghiSconosciuti: number;
}

const REGOLA_LUOGO_SCONOSCIUTO = 'luogo.sconosciuto';

export function raggruppaCasi(risultati: RisultatoElaborazione[], modalita: Modalita): Casi {
  const casi = new Map<string, Caso>();
  let luoghiSconosciuti = 0;
  for (const r of risultati) {
    for (const e of r.daDecidere) {
      if (e.regola === REGOLA_LUOGO_SCONOSCIUTO) { luoghiSconosciuti++; continue; }
      // una cella vuota non ha un valore da decidere (compagno dell'arco, controlli tra campi): resta nel Report, non tra i casi
      if (e.prima === '') continue;
      const foglio = r.tabella.nomeFoglio;
      const chiave = JSON.stringify([foglio, e.campo, e.prima, e.dopo]);
      const caso = casi.get(chiave);
      const toccato: FascicoloToccato = { riga: e.riga, segnatura: e.segnatura, busta: e.busta, fascicolo: e.fascicolo };
      if (caso) {
        caso.celle++;
        if (!caso.fascicoli.some((f) => f.riga === e.riga)) caso.fascicoli.push(toccato);
      } else casi.set(chiave, {
        foglio, fascicoli: [toccato], campo: e.campo, prima: e.prima, proposta: e.dopo, regola: e.regola, messaggio: e.messaggio,
        certezza: e.certezza === 'probabile' ? 'probabile' : 'dubbia', celle: 1, applicata: modalita === 'correggi' && applicabile(e),
      });
    }
  }
  const ordinati = [...casi.values()].sort(
    (a, b) => b.celle - a.celle || a.campo.localeCompare(b.campo) || a.prima.localeCompare(b.prima),
  );
  return { casi: ordinati, luoghiSconosciuti };
}
