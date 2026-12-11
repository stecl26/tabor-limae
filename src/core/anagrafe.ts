// Anagrafe dei luoghi: forma accettata, varianti e coordinate. Generata offline (scripts/genera-anagrafe.mjs)
// da Wikidata; l'app non interroga mai la rete.

/** Un altro luogo con lo stesso nome (omonimo): serve a scegliere quello vicino al luogo di produzione. */
interface Omonimo {
  descrizione?: string;
  /** Quanto è noto il luogo (collegamenti Wikipedia di Wikidata): serve a ignorare gli omonimi trascurabili. */
  collegamenti?: number;
  paese: string;
  lat: number;
  lon: number;
  fonte: string;
}

export interface LuogoAnagrafe {
  /** Forma da scrivere nelle schede, secondo la Guida (lingua del paese di riferimento). */
  forma: string;
  /** Altre forme che si riconoscono e si riportano alla forma accettata. */
  varianti: string[];
  /** Codice ISO 3166-1 alpha-2 del paese. */
  paese: string;
  provincia?: string;
  lat: number;
  lon: number;
  /** Da dove viene il dato, per esempio `wikidata:Q3919`. */
  fonte: string;
  /** Breve descrizione del luogo (per distinguere gli omonimi). */
  descrizione?: string;
  collegamenti?: number;
  /** Altri luoghi con lo stesso nome, dal più noto al meno noto. Il luogo principale è quello descritto sopra. */
  omonimi?: Omonimo[];
}

export interface Anagrafe {
  luoghi: LuogoAnagrafe[];
}

const piega = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

function validoNumero(v: unknown, min: number, max: number): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
}

/** Legge l'anagrafe (JSON). Un testo vuoto è un'anagrafe vuota: nessun luogo sarà riconosciuto. */
export function caricaAnagrafe(testo: string): Anagrafe {
  if (testo.trim() === '') return { luoghi: [] };
  let dati: unknown;
  try {
    dati = JSON.parse(testo);
  } catch {
    throw new Error('L’anagrafe dei luoghi non è un file JSON valido.');
  }
  const elenco = (dati as { luoghi?: unknown } | null)?.luoghi;
  if (!Array.isArray(elenco)) throw new Error('L’anagrafe dei luoghi deve avere una chiave «luoghi» con l’elenco dei luoghi.');
  const luoghi = elenco.map((x, i): LuogoAnagrafe => {
    const o = (x ?? {}) as Record<string, unknown>;
    const nome = typeof o['forma'] === 'string' && o['forma'].trim() !== '' ? o['forma'] : null;
    if (nome === null) throw new Error(`Anagrafe dei luoghi: il luogo n. ${i + 1} non ha una forma.`);
    if (!validoNumero(o['lat'], -90, 90) || !validoNumero(o['lon'], -180, 180)) {
      throw new Error(`Anagrafe dei luoghi: «${nome}» non ha coordinate valide (latitudine tra -90 e 90, longitudine tra -180 e 180).`);
    }
    const varianti = Array.isArray(o['varianti']) ? o['varianti'].filter((v): v is string => typeof v === 'string') : [];
    const luogo: LuogoAnagrafe = {
      forma: nome, varianti, paese: typeof o['paese'] === 'string' ? o['paese'] : '',
      lat: o['lat'], lon: o['lon'], fonte: typeof o['fonte'] === 'string' ? o['fonte'] : '',
    };
    if (typeof o['provincia'] === 'string') luogo.provincia = o['provincia'];
    if (typeof o['descrizione'] === 'string') luogo.descrizione = o['descrizione'];
    if (typeof o['collegamenti'] === 'number') luogo.collegamenti = o['collegamenti'];
    if (Array.isArray(o['omonimi'])) {
      luogo.omonimi = o['omonimi'].map((y, j): Omonimo => {
        const q = (y ?? {}) as Record<string, unknown>;
        if (!validoNumero(q['lat'], -90, 90) || !validoNumero(q['lon'], -180, 180)) {
          throw new Error(`Anagrafe dei luoghi: l'omonimo n. ${j + 1} di «${nome}» non ha coordinate valide.`);
        }
        const om: Omonimo = { paese: typeof q['paese'] === 'string' ? q['paese'] : '', lat: q['lat'], lon: q['lon'], fonte: typeof q['fonte'] === 'string' ? q['fonte'] : '' };
        if (typeof q['descrizione'] === 'string') om.descrizione = q['descrizione'];
        if (typeof q['collegamenti'] === 'number') om.collegamenti = q['collegamenti'];
        return om;
      });
    }
    return luogo;
  });
  return { luoghi: unisciDuplicati(luoghi) };
}

/**
 * Due voci con la stessa forma (per esempio «Lyon» in Francia e «Lyon» nel Mississippi) non sono due luoghi
 * distinti per chi cerca: l'indice le riterrebbe ambigue e non risolverebbe nessuna. Si uniscono in una sola voce:
 * principale è la più nota (più collegamenti Wikipedia), le altre diventano omonimi e le loro varianti si sommano.
 */
export function unisciDuplicati(luoghi: LuogoAnagrafe[]): LuogoAnagrafe[] {
  const gruppi = new Map<string, LuogoAnagrafe[]>();
  for (const l of luoghi) gruppi.set(l.forma, [...(gruppi.get(l.forma) ?? []), l]);
  const comeOmonimo = (l: LuogoAnagrafe | Omonimo): Omonimo => ({
    paese: l.paese, lat: l.lat, lon: l.lon, fonte: l.fonte,
    ...(l.descrizione ? { descrizione: l.descrizione } : {}), ...(l.collegamenti !== undefined ? { collegamenti: l.collegamenti } : {}),
  });
  const fuori: LuogoAnagrafe[] = [];
  const visti = new Set<string>();
  for (const l of luoghi) {
    if (visti.has(l.forma)) continue;
    visti.add(l.forma);
    const g = gruppi.get(l.forma)!;
    if (g.length === 1) { fuori.push(l); continue; }
    const ordinati = [...g].sort((a, b) => (b.collegamenti ?? 0) - (a.collegamenti ?? 0));
    const [principale, ...altri] = ordinati;
    if (!principale) continue;
    const omonimi: Omonimo[] = [];
    const fonti = new Set<string>([principale.fonte]);
    for (const x of [...(principale.omonimi ?? []), ...altri.flatMap((a) => [comeOmonimo(a), ...(a.omonimi ?? [])])]) {
      if (fonti.has(x.fonte)) continue;
      fonti.add(x.fonte);
      omonimi.push(x);
    }
    omonimi.sort((a, b) => (b.collegamenti ?? 0) - (a.collegamenti ?? 0));
    const varianti = [...new Set(ordinati.flatMap((x) => x.varianti))].filter((v) => v !== principale.forma);
    fuori.push({ ...principale, varianti, ...(omonimi.length > 0 ? { omonimi } : {}) });
  }
  return fuori;
}

const AREA = new Set(['IT', 'FR', 'DE', 'ES', 'CH', 'AT', 'BE', 'NL', 'LU', 'SM', 'VA', 'MC', 'GB', 'PT', 'SI', 'HR', 'CZ', 'PL', 'HU', 'IE', 'LI', 'SK', 'GR', 'MT', 'RO', 'BA', 'RS', 'ME', 'AL', 'MK', 'BG', 'DK', 'SE', 'NO', 'FI', 'LT', 'LV', 'EE', 'TR', 'CY', 'UA', 'BY', 'RU', 'MD', 'DZ', 'TN', 'MA', 'EG', 'LY', 'SY', 'LB', 'IL', 'JO', 'PS']);

/**
 * Toglie i luoghi che quasi certamente sono un omonimo sbagliato: fuori dall'Europa e dal Mediterraneo, con una descrizione
 * (le voci senza descrizione sono gli Stati) e poco noti («Germania» come paese dell'Ohio, «Krakow» come località del Wisconsin),
 * oppure di un genere che non è un luogo di cui si parla nelle schede (lingua, fiume, lago, Stato federato: «Georgia» USA).
 * Meglio un luogo «da aggiungere» che coordinate sbagliate proposte in silenzio.
 */
export function scartaFuoriArea(luoghi: LuogoAnagrafe[]): LuogoAnagrafe[] {
  return luoghi.filter((l) => {
    if (l.paese === '' || AREA.has(l.paese) || !l.descrizione) return true;
    if (/\b(lingua|fiume|lago|stato federato)\b/i.test(l.descrizione)) return false;
    return (l.collegamenti ?? 0) >= 150;
  });
}

/**
 * Per un luogo italiano la forma è quella italiana: Wikidata dà spesso il nome nella lingua locale («Zena» per Genova,
 * «Castéddu» per Cagliari), che nelle schede non va. Se tra le varianti c'è una forma canonica delle regole (una sola),
 * diventa la forma del luogo e la vecchia passa tra le varianti.
 */
export function formaItaliana(luoghi: LuogoAnagrafe[], canoniche: ReadonlySet<string>): LuogoAnagrafe[] {
  return luoghi.map((l) => {
    if (l.paese !== 'IT' || canoniche.has(l.forma)) return l;
    const candidate = l.varianti.filter((v) => canoniche.has(v));
    if (candidate.length !== 1) return l;
    const forma = candidate[0] as string;
    return { ...l, forma, varianti: [l.forma, ...l.varianti.filter((v) => v !== forma)] };
  });
}

const indici = new WeakMap<Anagrafe, Map<string, LuogoAnagrafe | null>>();

function indice(a: Anagrafe): Map<string, LuogoAnagrafe | null> {
  let m = indici.get(a);
  if (m) return m;
  m = new Map();
  // la forma di un luogo vince sulle varianti degli altri («Liège» è la città, anche se è variante della provincia «Luuk»)
  const daForma = new Set<string>();
  for (const l of a.luoghi) {
    const k = piega(l.forma);
    const gia = m.get(k);
    m.set(k, gia === undefined || gia === l ? l : null);
    daForma.add(k);
  }
  for (const l of a.luoghi) {
    for (const nome of l.varianti) {
      const k = piega(nome);
      if (daForma.has(k)) continue;
      const gia = m.get(k);
      if (gia === undefined || gia === l) { m.set(k, l); continue; }
      // lo stesso nome per due luoghi diversi è ambiguo: non si risolve, salvo che uno sia molto più noto dell'altro
      // («Liegi» è la città e non la provincia): almeno il doppio dei collegamenti e un minimo di notorietà
      const [a1, b1] = [gia?.collegamenti ?? 0, l.collegamenti ?? 0];
      if (gia === null || (b1 < 2 * a1 && a1 < 2 * b1) || Math.max(a1, b1) < 50) m.set(k, null);
      else if (b1 > a1) m.set(k, l);
    }
  }
  indici.set(a, m);
  return m;
}

/** Il luogo con questa forma o variante, o `null` se manca o è ambiguo. Non spezza le parentesi: «Antignano (Asti)» è un nome intero. */
export function trovaLuogo(a: Anagrafe, citato: string): LuogoAnagrafe | null {
  const k = piega(citato);
  return k === '' ? null : (indice(a).get(k) ?? null);
}

/** Distanza in km sulla sfera (formula di haversine). */
export function distanzaKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}
