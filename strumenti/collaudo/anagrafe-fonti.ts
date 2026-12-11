// Fonti di riserva dell'anagrafe: GeoNames e Nominatim (OpenStreetMap). Parti pure, senza rete, testate.
// Si usano a cascata dopo Wikidata: una fonte successiva interviene solo se la precedente non ha dato il luogo.
import type { LuogoAnagrafe } from '../../src/core/anagrafe';

export const piega = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Riga di `cities500.txt` di GeoNames (campi separati da tabulazione) già spezzata. */
interface RigaGeonames { id: string; nomi: string[]; ufficiali: string[]; lat: number; lon: number; paese: string; popolazione: number }

export function leggiGeonames(testo: string): RigaGeonames[] {
  const righe: RigaGeonames[] = [];
  for (const linea of testo.split('\n')) {
    const c = linea.split('\t');
    if (c.length < 15) continue;
    const lat = Number(c[4]), lon = Number(c[5]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    righe.push({ id: c[0]!, ufficiali: [c[1]!, c[2]!].filter(Boolean), nomi: [c[1]!, c[2]!, ...(c[3] ?? '').split(',')].filter(Boolean), lat, lon, paese: c[8] ?? '', popolazione: Number(c[14]) || 0 });
  }
  return righe;
}

/** Indice nome piegato → righe, per cercare senza scorrere ogni volta tutto il file. */
export function indiceGeonames(righe: RigaGeonames[]): Map<string, RigaGeonames[]> {
  const m = new Map<string, RigaGeonames[]>();
  for (const r of righe) for (const n of new Set(r.nomi.map(piega))) (m.get(n) ?? m.set(n, []).get(n)!).push(r);
  return m;
}

/** Il luogo più popoloso con quel nome (nome ufficiale o alternativo). La forma resta quella citata: GeoNames non dice quale sia la lingua giusta. */
export function daGeonames(indice: Map<string, RigaGeonames[]>, citata: string): LuogoAnagrafe | null {
  const r = [...(indice.get(piega(citata)) ?? [])].sort((a, b) => b.popolazione - a.popolazione)[0];
  if (!r) return null;
  // come varianti solo il nome ufficiale e quello senza accenti: i nomi alternativi di GeoNames includono traslitterazioni e rumore che farebbero riconoscere luoghi sbagliati
  const varianti = [...new Set(r.ufficiali)].filter((n) => n !== citata);
  return { forma: citata, varianti, paese: r.paese, lat: r.lat, lon: r.lon, fonte: `geonames:${r.id}` };
}

export interface RisultatoNominatim {
  osm_type?: string; osm_id?: number; lat?: string; lon?: string; name?: string;
  address?: { country_code?: string };
  namedetails?: Record<string, string>;
}

/** Il primo risultato che ha un nome uguale a quello cercato (si scartano i risultati solo «simili»). */
export function daNominatim(risultati: RisultatoNominatim[], citata: string): LuogoAnagrafe | null {
  for (const r of risultati) {
    const lat = Number(r.lat), lon = Number(r.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const nomi = [...new Set([r.name, ...Object.values(r.namedetails ?? {})].filter((n): n is string => !!n))];
    if (!nomi.some((n) => piega(n) === piega(citata))) continue;
    return {
      forma: citata, varianti: nomi.filter((n) => n !== citata), paese: (r.address?.country_code ?? '').toUpperCase(),
      lat, lon, fonte: `osm:${r.osm_type}/${r.osm_id}`,
    };
  }
  return null;
}

const PAROLE_VUOTE = new Set(['di', 'del', 'della', 'dei', 'delle', 'de', 'd', 'la', 'le', 'lo', 'il', 'in', 'sul', 'sulla', 'su', 'da', 'e', 'al', 'alla', 'nel', 'nella']);
const parole = (s: string) => piega(s).replace(/['’.,-]/g, ' ').split(' ').filter((w) => w !== '' && !PAROLE_VUOTE.has(w));

function distanzaModifica(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return d[a.length]![b.length]!;
}

/**
 * Il nome di Wikidata è «lo stesso» di quello citato? Sì se, senza preposizioni, ha le stesse parole («Castelnuovo Garfagnana» / «Castelnuovo di Garfagnana»),
 * se contiene tutte le parole citate più al massimo una («Fiorano» / «Fiorano Modenese»), o se differisce per due lettere al massimo (nomi di almeno 6 lettere).
 */
export function simile(citata: string, nome: string): boolean {
  const a = parole(citata), b = parole(nome);
  if (a.length === 0 || b.length === 0) return false;
  const inB = a.every((w) => b.includes(w));
  if (inB && b.length - a.length <= 1) return true;
  const fa = piega(citata), fb = piega(nome);
  return fa.length >= 6 && fb.length >= 6 && distanzaModifica(fa, fb) <= 2;
}

/** Tutte le righe GeoNames con quel nome (non solo la più popolosa): servono a scegliere la più vicina a un punto. */
export function tuttiGeonames(indice: Map<string, RigaGeonames[]>, nome: string): RigaGeonames[] {
  return indice.get(piega(nome)) ?? [];
}
