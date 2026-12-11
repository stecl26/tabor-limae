import { CAMPI, type Campo, type Riga, type Tabella } from './tipi';

// ---- Alias di intestazione (dato, non logica). Chiavi già normalizzate. ----

type Alias = Record<string, Campo>;

const COMUNI: Alias = {
  'segnatura': 'segnatura',
  'altra segnatura': 'altraSegnatura',
  'titolo': 'titolo',
  'estremo remoto': 'estremoRemoto',
  'estremo recente': 'estremoRecente',
  'definizione.tipologia': 'tipologiaSupporto',
  'supporto (materiale)': 'supportoMateriale',
  'dimensioni/altezza': 'altezza',
  'dimensioni/larghezza': 'larghezza',
  'tipo di numerazione': 'tipoNumerazione',
  'numerazione': 'numerazione',
  'epoca numerazione': 'epocaNumerazione',
  'tipologia documentaria': 'tipologiaDocumentaria',
  'regesto o descrizione sintetica': 'regesto',
  'luogo di conservazione': 'luogoConservazione',
  'soggetto produttore': 'soggettoProduttore',
  'soggettario': 'soggettario',
  'eventi': 'eventi',
  'note libere': 'noteLibere',
  'lingua': 'lingua',
};

const NUOVO: Alias = {
  ...COMUNI,
  'consistenza.quantità': 'consistenzaQuantita',
  'consistenza.unitàmisura': 'consistenzaUnita',
  'persone citate o indicizzate': 'persone',
  'luogo di produzione (data topica)': 'luogoProduzione',
  'luoghi citati o indicizzati': 'luoghiCitati',
  'soggetti citati o indicizzati': 'soggettiCitati',
  'manifest iiif': 'manifestIIIF',
  'identificativo immagine o cartella': 'idImmagine',
};

const TORINO_BOLOGNA: Alias = {
  ...COMUNI,
  'persone citate': 'persone',
  'personaggi indicizzati': 'persone',
  'luogo di produzione (data topica ove presente)': 'luogoProduzione',
  'luoghi citati': 'luoghiCitati',
  'altro soggetto (citato o indicizzato)': 'soggettiCitati',
  'indicazione immagini jpeg tiff': 'idImmagine',
  // 'soggetto conservatore' non ha campo: finisce in extra.
};

const VECCHIO_MODENA: Alias = {
  ...COMUNI,
  'vecchia segnatura': 'altraSegnatura',
  'supporto (tipologia)': 'tipologiaSupporto',
  'altezza': 'altezza',
  'larghezza': 'larghezza',
  'consistenza (quantità)': 'consistenzaQuantita',
  'consistenza (unità di misura)': 'consistenzaUnita',
  'regesto o descrizione sintetica del documento': 'regesto',
  'persone citate': 'persone',
  'organizzazioni citate': 'soggettiCitati',
  'data topica': 'luogoProduzione',
  'luoghi citati': 'luoghiCitati',
};

const FAMIGLIE: [Tabella['generazione'], Alias][] = [
  ['nuovo', NUOVO],
  ['torino-bologna', TORINO_BOLOGNA],
  ['vecchio-modena', VECCHIO_MODENA],
];

const TUTTI: Alias = Object.assign({}, ...FAMIGLIE.map(([, a]) => a));
const SOGLIA = 0.6 * CAMPI.length;

// ---- Logica ----

export const normalizza = (s: string): string => s.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');

function inTesto(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return isNaN(v.getTime()) ? '' : v.toISOString().slice(0, 10);
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  if (typeof v === 'string') return v;
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if ('result' in o) return inTesto(o.result);
    if (Array.isArray(o.richText)) return o.richText.map((p) => inTesto((p as { text?: unknown }).text)).join('');
    if ('text' in o) return inTesto(o.text);
    return '';
  }
  return String(v);
}

/** Vero se tra le intestazioni c'è una colonna «Segnatura»: è ciò che distingue un foglio Tab. */
export const haColonnaSegnatura = (intestazioni: (string | null)[]): boolean =>
  intestazioni.some((h) => h != null && normalizza(h) === 'segnatura');

/** Prima colonna del vecchio Modena: la «intestazione» è in realtà una segnatura. */
function primaColonnaSegnatura(inte: (string | null)[]): boolean {
  const a = inte[0];
  return !!a && a.trim().length > 30 && !(normalizza(a) in TUTTI) && normalizza(inte[1] ?? '') === 'segnatura';
}

function unisci(a: string, b: string): string {
  const visti = new Set<string>();
  const out: string[] = [];
  for (const p of `${a}|${b}`.split('|')) {
    const t = p.trim();
    if (t && !visti.has(t)) { visti.add(t); out.push(t); }
  }
  return out.join('|');
}

export function adattaTabella(
  nomeFile: string,
  intestazioni: (string | null)[],
  celle: unknown[][],
  nomeFoglio = '',
): Tabella {
  const avvisi: string[] = [];
  const larghezza = Math.max(intestazioni.length, ...celle.map((r) => r.length));
  intestazioni = Array.from({ length: larghezza }, (_, i) => intestazioni[i] ?? null);
  const modenaPrima = primaColonnaSegnatura(intestazioni);
  const norm = intestazioni.map((h) => (h == null ? '' : normalizza(h)));

  // Generazione: famiglia con più alias riconosciuti.
  let generazione: Tabella['generazione'] = 'sconosciuta';
  let migliore = 0;
  for (const [nome, alias] of FAMIGLIE) {
    let n = norm.filter((h) => h in alias).length;
    if (nome === 'vecchio-modena' && modenaPrima) n++;
    if (n > migliore) { migliore = n; generazione = nome; }
  }
  if (migliore <= SOGLIA) {
    generazione = 'sconosciuta';
    avvisi.push(`Generazione non riconosciuta: ${migliore} intestazioni note su ${CAMPI.length}.`);
  }

  // Colonna -> campo (o null = extra).
  const campoDi: (Campo | null)[] = intestazioni.map((_, i) => {
    if (i === 0 && modenaPrima) return 'segnatura';
    return TUTTI[norm[i] ?? ''] ?? null;
  });

  // Righe: scarto delle completamente vuote, con numero di riga sul foglio.
  const testo = celle.map((r) => intestazioni.map((_, c) => inTesto(r[c])));
  const conflitti = new Set<Campo>();
  const righe: Riga[] = [];
  const numeriRiga: number[] = [];
  const tenute: string[][] = [];
  testo.forEach((r, i) => {
    if (r.every((v) => v.trim() === '')) return;
    const riga = Object.fromEntries(CAMPI.map((c) => [c, ''])) as Riga;
    r.forEach((v, c) => {
      const campo = campoDi[c];
      if (!campo || v === '') return;
      const attuale = riga[campo];
      if (attuale === '') riga[campo] = v;
      else if (campo === 'persone') riga[campo] = unisci(attuale, v);
      else if (attuale !== v && !conflitti.has(campo)) {
        conflitti.add(campo);
        avvisi.push(`Colonna «${intestazioni[c]?.trim() || `colonna ${c + 1}`}» ignorata perché il campo ${campo} è già valorizzato con un valore diverso.`);
      }
    });
    righe.push(riga);
    numeriRiga.push(i + 2);
    tenute.push(r);
  });

  const extra: Tabella['extra'] = [];
  const nonMappate: string[] = [];
  intestazioni.forEach((h, c) => {
    if (campoDi[c]) return;
    const valori = tenute.map((r) => r[c] ?? '');
    if (valori.every((v) => v === '')) return;
    const nome = h && h.trim() ? h.trim() : `(senza nome, colonna ${c + 1})`;
    extra.push({ intestazione: nome, valori });
    nonMappate.push(nome);
  });
  if (nonMappate.length) avvisi.push(`Colonne fuori modello, non incluse nel file corretto: ${nonMappate.join(', ')}. I valori restano nel rapporto.`);

  return { nomeFile, generazione, nomeFoglio, righe, numeriRiga, extra, avvisi };
}
