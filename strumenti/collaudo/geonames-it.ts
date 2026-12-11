// Comuni e frazioni italiane da GeoNames (`IT.txt`, CC BY 4.0), per controllare le coordinate dell'anagrafe.
// Solo Node, da lanciare a mano. Per Arianna basta il comune: se la frazione non si trova, vale il comune tra parentesi.

const piega = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’'`]/g, ' ').replace(/[-–]/g, ' ').replace(/\s+/g, ' ').trim();

interface ComuneIT { codice: string; nome: string; provincia: string; lat: number; lon: number; popolazione: number }
interface LocalitaIT { nome: string; comune: string; provincia: string; lat: number; lon: number; popolazione: number }
interface DatiGeonamesIT {
  comuni: Map<string, ComuneIT>;
  /** Nome piegato (anche alternativo) → comuni con quel nome. */
  comuniPerNome: Map<string, ComuneIT[]>;
  /** Nome piegato → località (frazioni, centri abitati) con quel nome. */
  localitaPerNome: Map<string, LocalitaIT[]>;
  /** Nome piegato di una provincia («modena») → sigla («MO»). */
  provincePerNome: Map<string, string>;
}

const aggiungi = <T>(m: Map<string, T[]>, k: string, v: T) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };

/** Legge `IT.txt` (tabulazioni, tracciato GeoNames). */
export function leggiGeonamesIT(testo: string): DatiGeonamesIT {
  const comuni = new Map<string, ComuneIT>();
  const comuniPerNome = new Map<string, ComuneIT[]>();
  const localitaPerNome = new Map<string, LocalitaIT[]>();
  const provincePerNome = new Map<string, string>();
  const righe = testo.split('\n').map((r) => r.split('\t')).filter((c) => c.length >= 15);
  // prima i comuni (ADM3) e le province (ADM2), poi le località che vi si agganciano
  for (const c of righe) {
    const [, nome = '', , , lat = '', lon = '', , fcode = '', , , , adm2 = '', adm3 = '', , pop = ''] = c;
    if (fcode === 'ADM3' && adm3) {
      const comune: ComuneIT = { codice: adm3, nome, provincia: adm2, lat: Number(lat), lon: Number(lon), popolazione: Number(pop) || 0 };
      comuni.set(adm3, comune);
      // solo il nome ufficiale (e le sue due metà se bilingue, «San Candido/Innichen»): i nomi alternativi di GeoNames confondono (Lucerna → Luserna)
      for (const n of new Set([nome, ...nome.split('/')])) aggiungi(comuniPerNome, piega(n), comune);
    } else if (fcode === 'ADM2' && adm2) {
      provincePerNome.set(piega(nome.replace(/^(provincia|citta metropolitana|città metropolitana|libero consorzio comunale) di /i, '')), adm2);
    }
  }
  for (const c of righe) {
    const [, nome = '', ascii = '', alt = '', lat = '', lon = '', classe = '', fcode = '', , , , adm2 = '', adm3 = '', , pop = ''] = c;
    if (classe !== 'P' || !fcode.startsWith('PPL')) continue;
    const comune = comuni.get(adm3)?.nome ?? '';
    const l: LocalitaIT = { nome, comune, provincia: adm2, lat: Number(lat), lon: Number(lon), popolazione: Number(pop) || 0 };
    for (const n of new Set([nome, ascii, ...alt.split(',').filter(Boolean)])) aggiungi(localitaPerNome, piega(n), l);
  }
  return { comuni, comuniPerNome, localitaPerNome, provincePerNome };
}

export interface PuntoIT { lat: number; lon: number; livello: 'frazione' | 'comune'; nome: string; comune: string; /** Scelto tra più comuni dello stesso nome (il più popoloso): da verificare. */ incerto?: boolean }

const maggiore = <T extends { popolazione: number }>(l: T[]): T => l.reduce((a, b) => (b.popolazione > a.popolazione ? b : a));

/** I comuni il cui nome è «Y», o in mancanza comincia per «Y » («Fiorano» → «Fiorano Modenese», «Fiorano al Serio»). */
function comuniDi(d: DatiGeonamesIT, y: string): ComuneIT[] {
  const k = piega(y);
  const esatti = d.comuniPerNome.get(k);
  if (esatti && esatti.length > 0) return esatti;
  return [...d.comuni.values()].filter((c) => piega(c.nome).startsWith(`${k} `));
}

/**
 * Un luogo scritto «X (Y)» (frazione X del comune Y, o del comune di provincia Y): le coordinate della frazione se
 * si trova una località X nel comune Y (o nella provincia Y); altrimenti quelle del comune Y, se è uno solo e certo.
 */
export function risolviFrazione(d: DatiGeonamesIT, x: string, y: string): PuntoIT | null {
  const k = piega(y);
  const sigla = d.provincePerNome.get(k);
  const comuniY = comuniDi(d, y);
  const codici = new Set(comuniY.map((c) => c.nome));
  const candidate = (d.localitaPerNome.get(piega(x)) ?? []).filter((l) => (comuniY.length > 0 && codici.has(l.comune)) || (sigla !== undefined && l.provincia === sigla));
  if (candidate.length > 0) {
    const l = maggiore(candidate);
    return { lat: l.lat, lon: l.lon, livello: 'frazione', nome: l.nome, comune: l.comune };
  }
  // la «frazione» può essere un comune con quel nome nella provincia Y («Medolla (Modena)»)
  const comuniX = (d.comuniPerNome.get(piega(x)) ?? []).filter((c) => sigla !== undefined && c.provincia === sigla);
  if (comuniX.length === 1) { const c = comuniX[0] as ComuneIT; return { lat: c.lat, lon: c.lon, livello: 'comune', nome: c.nome, comune: c.nome }; }
  if (comuniY.length === 1) { const c = comuniY[0] as ComuneIT; return { lat: c.lat, lon: c.lon, livello: 'comune', nome: c.nome, comune: c.nome }; }
  // più comuni con quel nome («Fiorano»): il più popoloso, ma da verificare
  if (comuniY.length > 1) { const c = maggiore(comuniY); return { lat: c.lat, lon: c.lon, livello: 'comune', nome: c.nome, comune: c.nome, incerto: true }; }
  return null;
}

/** Un nome senza parentesi che è il nome esatto di un solo comune italiano. */
export function comuneEsatto(d: DatiGeonamesIT, nome: string): PuntoIT | null {
  const l = d.comuniPerNome.get(piega(nome));
  if (!l || l.length !== 1) return null;
  const c = l[0] as ComuneIT;
  return { lat: c.lat, lon: c.lon, livello: 'comune', nome: c.nome, comune: c.nome };
}
