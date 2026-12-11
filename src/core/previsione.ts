// Previsione d'impatto di un file rispetto al portale: schede già presenti, entità nuove, quasi-doppioni.
// Segnala e non riscrive. Ogni numero porta il livello di attendibilità della sua colonna.
import { riconcilia, type ClasseRiconciliazione, type Indice, type Riconciliazione } from './riconciliazione';
import { TIPI_ENTITA, type Riferimento, type TipoEntita } from './riferimento';
import type { LivelloAttendibilita, Regole, VoceAttendibilita } from './regole';
import { chiaveSegnatura } from './segnatura';
import { CAMPI, type Campo, type Riga } from './tipi';

export interface OpzioniPrevisione {
  indice: Indice;
  riferimento: Riferimento;
  /** Nome dell'archivio nel portale (`archivi.yaml`, chiave `portale:`), o `null` se non si conosce. */
  archivio: string | null;
  attendibilita: Regole['attendibilita'];
}

interface VocePrevista {
  voce: string;
  schede: number;
  campi: Campo[];
  riconciliazione: Riconciliazione;
}

export interface PrevisioneEntita {
  tipo: TipoEntita;
  campi: Campo[];
  /** Il più prudente tra i campi del tipo. */
  attendibilita: VoceAttendibilita;
  distinte: number;
  classi: Record<ClasseRiconciliazione, number>;
  nuove: VocePrevista[];
  simili: VocePrevista[];
  /** Uguali a meno degli spazi, e la forma pulita non esiste nel portale: l'import potrebbe creare un'entità in più. */
  rischioDoppione: VocePrevista[];
  /** Uguali a una voce del portale a meno di spazi, maiuscole, punteggiatura o ordine (esclusi i «rischio doppione»): l'import potrebbe non riconoscerle. */
  ugualiAMenoDi: VocePrevista[];
  ambigue: VocePrevista[];
}

export interface Previsione {
  /** Data della fotografia del portale. */
  data: string;
  archivio: string | null;
  schede: { totale: number; giaPresenti: number | null; nuove: number | null; senzaChiave: number };
  entita: PrevisioneEntita[];
  avvisi: string[];
}

export const CAMPI_PER_TIPO: Record<TipoEntita, Campo[]> = {
  persona: ['persone'],
  luogo: ['luogoConservazione', 'luogoProduzione', 'luoghiCitati'],
  organizzazione: ['soggettoProduttore', 'soggettiCitati'],
  soggettario: ['soggettario'],
  evento: ['eventi'],
};

const PRUDENZA: Record<LivelloAttendibilita, number> = { verificata: 0, plausibile: 1, 'non-verificata': 2 };
const NON_VERIFICATA: VoceAttendibilita = { livello: 'non-verificata', nota: 'Nessuna verifica per questa colonna.' };

/** Divide sul solo «|» fuori dalle parentesi, senza togliere gli spazi: servono come stanno nel file. */
function voci(cella: string): string[] {
  const out: string[] = [];
  let profondita = 0;
  let corrente = '';
  for (const c of cella) {
    if (c === '(') profondita++;
    else if (c === ')') profondita = Math.max(0, profondita - 1);
    if (c === '|' && profondita === 0) {
      out.push(corrente);
      corrente = '';
    } else corrente += c;
  }
  out.push(corrente);
  return out.filter((x) => x.trim() !== '');
}

const piuPrudente = (campi: Campo[], att: Regole['attendibilita']): VoceAttendibilita => {
  let peggiore: VoceAttendibilita | null = null;
  for (const c of campi) {
    const a = att[c] ?? NON_VERIFICATA;
    if (peggiore === null || PRUDENZA[a.livello] > PRUDENZA[peggiore.livello]) peggiore = a;
  }
  return peggiore ?? NON_VERIFICATA;
};

const confronta = (a: VocePrevista, b: VocePrevista) => b.schede - a.schede || (a.voce < b.voce ? -1 : a.voce > b.voce ? 1 : 0);
const pulita = (s: string) => s.trim().replace(/\s+/g, ' ');

function previsioneEntita(righe: Riga[], tipo: TipoEntita, o: OpzioniPrevisione): PrevisioneEntita {
  const campi = CAMPI_PER_TIPO[tipo];
  const viste = new Map<string, { schede: number; campi: Set<Campo> }>();
  for (const r of righe) {
    const nellaScheda = new Set<string>();
    for (const c of campi) {
      for (const voce of voci(r[c])) {
        const v = viste.get(voce) ?? { schede: 0, campi: new Set<Campo>() };
        v.campi.add(c);
        if (!nellaScheda.has(voce)) {
          v.schede++;
          nellaScheda.add(voce);
        }
        viste.set(voce, v);
      }
    }
  }
  const classi: Record<ClasseRiconciliazione, number> = { identico: 0, 'uguale-a-meno-di': 0, simile: 0, nuovo: 0 };
  const nuove: VocePrevista[] = [];
  const simili: VocePrevista[] = [];
  const rischio: VocePrevista[] = [];
  const uguali: VocePrevista[] = [];
  const ambigue: VocePrevista[] = [];
  for (const [voce, v] of viste) {
    const riconciliazione = riconcilia(o.indice, tipo, voce);
    classi[riconciliazione.classe]++;
    const p: VocePrevista = { voce, schede: v.schede, campi: CAMPI.filter((c) => v.campi.has(c)), riconciliazione };
    if (riconciliazione.classe === 'nuovo') nuove.push(p);
    if (riconciliazione.classe === 'simile') simili.push(p);
    if (riconciliazione.classe === 'uguale-a-meno-di') {
      if (riconciliazione.motivo === 'spazi' && !riconciliazione.trovate.some((t) => t.forma === pulita(voce))) rischio.push(p);
      else uguali.push(p);
    }
    if (riconciliazione.ambigua) ambigue.push(p);
  }
  return {
    tipo,
    campi,
    attendibilita: piuPrudente(campi, o.attendibilita),
    distinte: viste.size,
    classi,
    nuove: nuove.sort(confronta),
    simili: simili.sort(confronta),
    rischioDoppione: rischio.sort(confronta),
    ugualiAMenoDi: uguali.sort(confronta),
    ambigue: ambigue.sort(confronta),
  };
}

export function prevedi(righe: Riga[], o: OpzioniPrevisione): Previsione {
  const avvisi: string[] = [];
  const schede: Previsione['schede'] = { totale: righe.length, giaPresenti: null, nuove: null, senzaChiave: 0 };
  const chiavi = righe.map((r) => chiaveSegnatura(r.segnatura));
  schede.senzaChiave = chiavi.filter((k) => k.startsWith('s:')).length;
  const arch = o.archivio === null ? undefined : o.riferimento.archivi.find((a) => a.nome === o.archivio);
  if (arch && arch.chiavi.every((k) => k.startsWith('s:'))) {
    // archivio senza buste nel portale (manoscritti, collocazioni): non c'è una chiave busta+fascicolo per abbinare le schede
    avvisi.push(`Le schede dell'archivio «${arch.nome}» non si abbinano per busta e fascicolo: non si può dire quali ci sono già.`);
  } else if (arch) {
    const note = new Set(arch.chiavi);
    schede.giaPresenti = chiavi.filter((k) => !k.startsWith('s:') && note.has(k)).length;
    schede.nuove = schede.totale - schede.senzaChiave - schede.giaPresenti;
  } else if (o.archivio === null) {
    avvisi.push('Archivio non riconosciuto nel portale: non si può dire quali schede ci sono già.');
  } else {
    avvisi.push(`L'archivio «${o.archivio}» non è nel riferimento del portale: non si può dire quali schede ci sono già.`);
  }
  return { data: o.riferimento.data, archivio: o.archivio, schede, entita: TIPI_ENTITA.map((t) => previsioneEntita(righe, t, o)), avvisi };
}
