// Genera `anagrafe/luoghi.json`. SOLO Node, da lanciare a mano (usa la rete); non fa parte dell'app.
//   npm run anagrafe -- [--limite N]
// Per ogni forma di `regole/luoghi.yaml` cerca il luogo a SCALARE, in un'unica anagrafe integrata:
//   1. Wikidata (forma nella lingua del luogo, come chiede la Guida, e coordinate);
//   2. GeoNames (file `cities500`, scaricato una volta), solo se Wikidata non ha dato il luogo;
//   3. Nominatim / OpenStreetMap, solo se nemmeno GeoNames lo ha.
// Ogni luogo ha una sola proposta (la prima fonte che lo trova); `fonte` dice quale. Il lavoro si può interrompere e
// riprendere: l'avanzamento è in `anagrafe/.avanzamento.json`. I luoghi non trovati vanno in `anagrafe/non-trovati.txt`.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { parse } from 'yaml';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import type { Anagrafe, LuogoAnagrafe } from '../../src/core/anagrafe';
import { distanzaKm, formaItaliana, scartaFuoriArea, unisciDuplicati } from '../../src/core/anagrafe';
import { daGeonames, daNominatim, indiceGeonames, leggiGeonames, simile, tuttiGeonames, type RisultatoNominatim } from './anagrafe-fonti';

const piega = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Lingua da preferire per paese quando Wikidata non dà il nome nella lingua del luogo. Da rivedere. */
const LINGUA_PAESE: Record<string, string> = {
  IT: 'it', SM: 'it', VA: 'it', FR: 'fr', BE: 'fr', LU: 'fr', MC: 'fr', ES: 'es', PT: 'pt', DE: 'de', AT: 'de', LI: 'de',
  CH: 'de', NL: 'nl', GB: 'en', IE: 'en', US: 'en', HR: 'hr', SI: 'sl', PL: 'pl', CZ: 'cs', HU: 'hu',
};

interface Enunciato { mainsnak?: { datavalue?: { value?: unknown } } }
interface Entita {
  id: string;
  labels?: Record<string, { value: string }>;
  descriptions?: Record<string, { value: string }>;
  claims?: Record<string, Enunciato[]>;
}
interface RispostaWikidata { entities: Record<string, Entita> }

const valori = (e: Entita | undefined, prop: string): unknown[] =>
  (e?.claims?.[prop] ?? []).map((c) => c.mainsnak?.datavalue?.value).filter((v) => v !== undefined);

/**
 * Dai candidati di una ricerca (id in ordine di rilevanza) il primo luogo con coordinate e con un nome
 * (etichetta o nome nativo) uguale a quello cercato. `null` se nessuno lo è.
 */
export function daRispostaWikidata(risposta: RispostaWikidata, citata: string, candidati: string[], approssimata = false): LuogoAnagrafe | null {
  for (const id of candidati) {
    const e = risposta.entities[id];
    const coord = valori(e, 'P625')[0] as { latitude?: number; longitude?: number; globe?: string } | undefined;
    // coordinate di altri corpi celesti (crateri di Marte, di Venere, della Luna…): non sono luoghi della Terra
    if (coord?.globe && !coord.globe.endsWith('/Q2')) continue;
    if (!e || typeof coord?.latitude !== 'number' || typeof coord.longitude !== 'number') continue;
    const nativi = valori(e, 'P1705').map((v) => (v as { text?: string }).text).filter((x): x is string => typeof x === 'string');
    const etichette = Object.values(e.labels ?? {}).map((l) => l.value);
    const nomi = [...nativi, ...etichette];
    const stessoNome = approssimata ? nomi.some((n) => simile(citata, n)) : nomi.some((n) => piega(n) === piega(citata));
    if (!stessoNome) continue;

    const idPaese = (valori(e, 'P17')[0] as { id?: string } | undefined)?.id;
    const codice = idPaese ? valori(risposta.entities[idPaese], 'P297')[0] : undefined;
    const paese = typeof codice === 'string' ? codice : '';
    const lingua = LINGUA_PAESE[paese] ?? 'it';
    const forma = nativi[0] ?? e.labels?.[lingua]?.value ?? e.labels?.['it']?.value ?? e.labels?.['en']?.value ?? citata;
    const varianti = [...new Set([citata, ...nomi])].filter((n) => n !== forma);
    const luogo: LuogoAnagrafe = { forma, varianti, paese, lat: coord.latitude, lon: coord.longitude, fonte: `wikidata:${id}` };
    const descrizione = e.descriptions?.['it']?.value ?? e.descriptions?.['en']?.value;
    if (descrizione) luogo.descrizione = descrizione;
    return luogo;
  }
  return null;
}

interface RigaSparql { nome: { value: string }; item: { value: string }; sl: { value: string } }

/**
 * Per ogni nome le entità con coordinate, dalla più alla meno collegata a Wikipedia (di solito la prima è la principale).
 * Si tengono al massimo `max` candidati; oltre al primo solo quelli con almeno `minimo` collegamenti, per non riempire l'anagrafe di omonimi trascurabili.
 */
export function candidatiPerNome(righe: RigaSparql[], max = 4, minimo = 3): Map<string, string[]> {
  const per = new Map<string, { id: string; sl: number }[]>();
  for (const r of righe) {
    const id = r.item.value.split('/').pop()!;
    const v = per.get(r.nome.value) ?? [];
    if (!v.some((x) => x.id === id)) v.push({ id, sl: Number(r.sl.value) || 0 });
    per.set(r.nome.value, v);
  }
  return new Map([...per].map(([n, v]) => {
    const ordinati = v.sort((a, b) => b.sl - a.sl);
    return [n, ordinati.filter((x, i) => i === 0 || (i < max && x.sl >= minimo)).map((x) => x.id)];
  }));
}

/* ---------- parte con la rete (non coperta dai test automatici) ---------- */

const API = 'https://www.wikidata.org/w/api.php';
const AGENTE = 'Inquisition-Tab-anagrafe/1.0 (strumento di ricerca; script offline)';
const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function chiama(parametri: Record<string, string>): Promise<unknown> {
  const url = `${API}?${new URLSearchParams({ format: 'json', ...parametri })}`;
  for (let tentativo = 1; tentativo <= 6; tentativo++) {
    const r = await fetch(url, { headers: { 'User-Agent': AGENTE } }).catch(() => null);
    if (r?.ok) { const j = await r.json().catch(() => undefined); if (j !== undefined) return j; } // risposta vuota o interrotta: si riprova
    if (!r) { await pausa(2000 * tentativo); continue; }
    // 429 = troppe richieste: si aspetta quanto chiede il server (o sempre di più) prima di riprovare
    const richiesta = Number(r.headers.get('retry-after'));
    if (r.status !== 200) console.error(`  Wikidata ${r.status}, riprovo (tentativo ${tentativo})`);
    await pausa(r.status === 429 ? (Number.isFinite(richiesta) && richiesta > 0 ? richiesta : 30 * tentativo) * 1000 : 1000 * tentativo);
  }
  throw new Error(`Wikidata non risponde (${url}).`);
}

/** I paesi si ripetono: un'entità per paese si scarica una volta sola. */
const CACHE_PAESI: Record<string, Entita> = {};

const SPARQL = 'https://query.wikidata.org/sparql';

async function sparql(query: string): Promise<RigaSparql[]> {
  const url = `${SPARQL}?${new URLSearchParams({ query, format: 'json' })}`;
  for (let tentativo = 1; tentativo <= 6; tentativo++) {
    const r = await fetch(url, { headers: { 'User-Agent': AGENTE, Accept: 'application/sparql-results+json' } }).catch(() => null);
    if (!r) { await pausa(5000 * tentativo); continue; }
    if (r.ok) { const j = (await r.json().catch(() => undefined)) as { results: { bindings: RigaSparql[] } } | undefined; if (j) return j.results.bindings; }
    const richiesta = Number(r.headers.get('retry-after'));
    console.error(`  SPARQL ${r.status}, riprovo (tentativo ${tentativo})`);
    await pausa((Number.isFinite(richiesta) && richiesta > 0 ? richiesta : 20 * tentativo) * 1000);
  }
  throw new Error('Wikidata (SPARQL) non risponde.');
}

/** Un lotto di forme: una query per capire quale entità è quella giusta, una chiamata per leggerne i dettagli. */
async function cercaLotto(forme: string[]): Promise<Map<string, LuogoAnagrafe>> {
  const elenco = forme.map((f) => `"${f.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"@it`).join(' ');
  const righe = await sparql(`SELECT ?nome ?item ?sl WHERE { VALUES ?nome { ${elenco} } ?item rdfs:label ?nome ; wdt:P625 [] ; wikibase:sitelinks ?sl . }`);
  const scelti = candidatiPerNome(righe);
  const trovati = new Map<string, LuogoAnagrafe>();
  const ids = [...new Set([...scelti.values()].flat())];
  if (ids.length === 0) return trovati;
  const entita: RispostaWikidata = { entities: {} };
  for (let da = 0; da < ids.length; da += 50) {
    const r = (await chiama({ action: 'wbgetentities', ids: ids.slice(da, da + 50).join('|'), props: 'labels|claims|descriptions', languages: 'it|en|fr|de|es|nl|pt|la' })) as RispostaWikidata;
    Object.assign(entita.entities, r.entities);
  }
  const paesi = new Set<string>();
  for (const id of ids) for (const p of valori(entita.entities[id], 'P17')) if ((p as { id?: string }).id) paesi.add((p as { id: string }).id);
  const nuovi = [...paesi].filter((p) => !CACHE_PAESI[p]);
  if (nuovi.length > 0) {
    const r = (await chiama({ action: 'wbgetentities', ids: nuovi.join('|'), props: 'claims' })) as RispostaWikidata;
    Object.assign(CACHE_PAESI, r.entities);
  }
  for (const p of paesi) if (CACHE_PAESI[p]) entita.entities[p] = CACHE_PAESI[p]!;
  for (const [nome, elenco] of scelti) {
    // il primo candidato con coordinate e nome giusto è il luogo principale; gli altri diventano omonimi
    const tutti = elenco.map((id) => daRispostaWikidata(entita, nome, [id])).filter((l): l is LuogoAnagrafe => l !== null);
    const [principale, ...altri] = tutti;
    if (!principale) continue;
    if (altri.length > 0) principale.omonimi = altri.map((o) => ({ paese: o.paese, lat: o.lat, lon: o.lon, fonte: o.fonte, ...(o.descrizione ? { descrizione: o.descrizione } : {}) }));
    trovati.set(nome, principale);
  }
  return trovati;
}

/** Ricerca per somiglianza (nomenclatura di Wikidata): per i nomi che Wikidata scrive in modo un po' diverso. */
async function cercaApprossimata(forma: string): Promise<LuogoAnagrafe | null> {
  const ricerca = (await chiama({ action: 'wbsearchentities', search: forma, language: 'it', type: 'item', limit: '6' })) as { search?: { id: string }[] };
  const ids = (ricerca.search ?? []).map((x) => x.id);
  if (ids.length === 0) return null;
  const r = (await chiama({ action: 'wbgetentities', ids: ids.join('|'), props: 'labels|claims|descriptions', languages: 'it|en|fr|de|es|nl|pt|la' })) as RispostaWikidata;
  const paesi = new Set<string>();
  for (const id of ids) for (const p of valori(r.entities[id], 'P17')) if ((p as { id?: string }).id) paesi.add((p as { id: string }).id);
  const nuovi = [...paesi].filter((p) => !CACHE_PAESI[p]);
  if (nuovi.length > 0) Object.assign(CACHE_PAESI, ((await chiama({ action: 'wbgetentities', ids: nuovi.join('|'), props: 'claims' })) as RispostaWikidata).entities);
  for (const p of paesi) if (CACHE_PAESI[p]) r.entities[p] = CACHE_PAESI[p]!;
  const l = daRispostaWikidata(r, forma, ids, true);
  if (l) l.varianti = [...new Set([forma, ...l.varianti])].filter((v) => v !== l.forma);
  return l;
}

/** Aggiunge a ogni luogo (e omonimo) di Wikidata il numero di collegamenti Wikipedia, se manca. */
async function riempiCollegamenti(luoghi: LuogoAnagrafe[]): Promise<void> {
  const daCercare = new Set<string>();
  const id = (f: string) => (f.startsWith('wikidata:') ? f.slice(9) : null);
  for (const l of luoghi) for (const x of [l, ...(l.omonimi ?? [])]) { const q = id(x.fonte); if (q && x.collegamenti === undefined) daCercare.add(q); }
  const elenco = [...daCercare];
  const sl = new Map<string, number>();
  for (let da = 0; da < elenco.length; da += 150) {
    const righe = (await sparql(`SELECT ?item ?sl WHERE { VALUES ?item { ${elenco.slice(da, da + 150).map((q) => `wd:${q}`).join(' ')} } ?item wikibase:sitelinks ?sl . }`)) as unknown as { item: { value: string }; sl: { value: string } }[];
    for (const r of righe) sl.set(r.item.value.split('/').pop()!, Number(r.sl.value) || 0);
    console.error(`collegamenti ${Math.min(da + 150, elenco.length)}/${elenco.length}`);
    await pausa(1500);
  }
  for (const l of luoghi) for (const x of [l, ...(l.omonimi ?? [])]) { const q = id(x.fonte); if (q && sl.has(q)) x.collegamenti = sl.get(q)!; }
}

const RAGGIO_FRAZIONE_KM = 80;

/**
 * «Sorbara (Bomporto)»: una frazione, con il comune (o il vecchio nome) tra parentesi come controllo. Si cerca il nome prima della parentesi
 * e vince il candidato più vicino al luogo tra parentesi, entro 80 km. La forma resta quella intera, come nella Guida.
 * Se nessuna fonte ha la frazione ma il luogo tra parentesi è noto, si usano le coordinate di quello (fonte `comune-di:…`, da verificare).
 */
async function cercaFrazione(forma: string, fatto: Record<string, LuogoAnagrafe | null>, geonames: ReturnType<typeof indiceGeonames>): Promise<LuogoAnagrafe | null> {
  const m = forma.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
  if (!m) return null;
  const base = m[1]!.trim(), dentro = m[2]!.trim();
  let rif: LuogoAnagrafe | null | undefined = fatto[dentro];
  if (rif === undefined) { rif = (await cercaLotto([dentro])).get(dentro) ?? daGeonames(geonames, dentro); fatto[dentro] = rif ?? null; }
  const punto = rif ? { lat: rif.lat, lon: rif.lon } : null;
  const costruisci = (c: { paese: string; lat: number; lon: number; fonte: string; descrizione?: string }): LuogoAnagrafe => {
    const l: LuogoAnagrafe = { forma, varianti: [], paese: c.paese, lat: c.lat, lon: c.lon, fonte: c.fonte };
    if (c.descrizione) l.descrizione = c.descrizione;
    return l;
  };
  const piuVicino = <T extends { lat: number; lon: number }>(cand: T[]): T | null => {
    if (cand.length === 0) return null;
    if (!punto) return cand[0]!;
    const ord = [...cand].sort((a, b) => distanzaKm(punto, a) - distanzaKm(punto, b));
    return distanzaKm(punto, ord[0]!) <= RAGGIO_FRAZIONE_KM ? ord[0]! : null;
  };
  const wd = (await cercaLotto([base])).get(base);
  const dal = wd ? piuVicino([wd, ...(wd.omonimi ?? [])]) : null;
  if (dal) return costruisci(dal.fonte === wd!.fonte ? wd! : dal);
  const gn = piuVicino(tuttiGeonames(geonames, base));
  if (gn) return costruisci({ paese: gn.paese, lat: gn.lat, lon: gn.lon, fonte: `geonames:${gn.id}` });
  const osm = await cercaNominatim(base, `${base}, ${dentro}`).catch(() => null);
  if (osm && (!punto || distanzaKm(punto, osm) <= RAGGIO_FRAZIONE_KM)) return costruisci({ ...osm, fonte: osm.fonte });
  if (rif) return costruisci({ paese: rif.paese, lat: rif.lat, lon: rif.lon, fonte: `comune-di:${rif.fonte}` });
  return null;
}

const GEONAMES_ZIP = 'https://download.geonames.org/export/dump/cities500.zip';
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';

async function scaricaGeonames() {
  const zip = resolve(tmpdir(), 'geonames-cities500.zip');
  if (!existsSync(zip)) {
    const r = await fetch(GEONAMES_ZIP, { headers: { 'User-Agent': AGENTE } });
    if (!r.ok) throw new Error(`GeoNames non risponde (${r.status}).`);
    writeFileSync(zip, Buffer.from(await r.arrayBuffer()));
  }
  const testo = execFileSync('unzip', ['-p', zip, 'cities500.txt'], { maxBuffer: 1 << 30 }).toString('utf8');
  return indiceGeonames(leggiGeonames(testo));
}

let ultimaNominatim = 0;
async function cercaNominatim(forma: string, ricerca = forma): Promise<LuogoAnagrafe | null> {
  const adesso = Date.now(); // regola d'uso: al massimo una richiesta al secondo, anche con più lavori in parallelo
  const turno = Math.max(adesso, ultimaNominatim + 1100);
  ultimaNominatim = turno;
  if (turno > adesso) await pausa(turno - adesso);
  const url = `${NOMINATIM}?${new URLSearchParams({ q: ricerca, format: 'jsonv2', limit: '5', addressdetails: '1', namedetails: '1' })}`;
  for (let tentativo = 1; tentativo <= 4; tentativo++) {
    const r = await fetch(url, { headers: { 'User-Agent': AGENTE } }).catch(() => null);
    if (r?.ok) { const j = (await r.json().catch(() => undefined)) as RisultatoNominatim[] | undefined; if (j) return daNominatim(j, forma); }
    await pausa(5000 * tentativo);
  }
  throw new Error(`Nominatim non risponde (${url}).`);
}

type Avanzamento = Record<string, LuogoAnagrafe | null>;

export async function main(argomenti: string[]): Promise<number> {
  const i = argomenti.indexOf('--limite');
  const limite = i >= 0 ? Number(argomenti[i + 1]) : Infinity;
  const j = argomenti.indexOf('--forme');
  const radice = process.cwd(); // si lancia dalla radice del progetto (npm run anagrafe)
  const luoghi = parse(readFileSync(resolve(radice, 'regole/luoghi.yaml'), 'utf8')) as Record<string, string>;
  // luoghi della lista di Trama Lite/Napoli, più (con --forme file.txt, un luogo per riga) quelli citati nei file che la lista non conosce
  const extra = j >= 0 ? readFileSync(resolve(radice, argomenti[j + 1]!), 'utf8').split('\n').map((s) => s.trim()).filter(Boolean) : [];
  const tutte = [...new Set([...Object.values(luoghi), ...extra])].slice(0, limite);
  const semplici = tutte.filter((f) => !f.includes('('));
  const frazioni = tutte.filter((f) => f.includes('('));
  const cartella = resolve(radice, 'anagrafe');
  mkdirSync(cartella, { recursive: true });
  const fileAvanzamento = resolve(cartella, '.avanzamento.json');
  const fatto: Record<string, LuogoAnagrafe | null> = existsSync(fileAvanzamento) ? (JSON.parse(readFileSync(fileAvanzamento, 'utf8')) as Record<string, LuogoAnagrafe | null>) : {};
  const salva = () => writeFileSync(fileAvanzamento, JSON.stringify(fatto), 'utf8');
  console.error('Scarico GeoNames (cities500)…');
  const geonames = await scaricaGeonames();

  // 1. luoghi semplici: Wikidata (nome uguale), poi Wikidata (nome simile), poi GeoNames, poi OpenStreetMap
  const daFare = semplici.filter((f) => !(f in fatto));
  const LOTTO = 40;
  for (let da = 0; da < daFare.length; da += LOTTO) {
    const lotto = daFare.slice(da, da + LOTTO);
    const wd = await cercaLotto(lotto);
    for (const forma of lotto) {
      fatto[forma] = wd.get(forma) ?? (await pausa(700).then(() => cercaApprossimata(forma))) ?? daGeonames(geonames, forma) ?? (await cercaNominatim(forma));
      if (limite <= 100) console.error(`${forma} → ${fatto[forma]?.forma ?? '-'} ${fatto[forma]?.fonte ?? 'non trovato'}`);
    }
    salva();
    console.error(`${Math.min(da + LOTTO, daFare.length)}/${daFare.length} (Wikidata ${wd.size} su ${lotto.length})`);
    await pausa(1500);
  }

  // 2. frazioni «Nome (Comune)»: dopo i semplici, perché il luogo tra parentesi serve da riferimento
  let k = 0;
  for (const forma of frazioni.filter((f) => !(f in fatto))) {
    fatto[forma] = await cercaFrazione(forma, fatto, geonames);
    if (limite <= 100) console.error(`${forma} → ${fatto[forma]?.fonte ?? 'non trovato'}`);
    if (++k % 25 === 0) { salva(); console.error(`frazioni ${k}/${frazioni.length}`); }
    await pausa(500);
  }
  salva();

  const trovati = tutte.map((f) => fatto[f]).filter((l): l is LuogoAnagrafe => !!l);
  const mancanti = tutte.filter((f) => !fatto[f]);
  await riempiCollegamenti(trovati);
  salva();
  const per = (p: string) => trovati.filter((l) => l.fonte.startsWith(p)).length;
  const anagrafe: Anagrafe = { luoghi: formaItaliana(scartaFuoriArea(unisciDuplicati(trovati)), new Set(Object.values(luoghi))) };
  writeFileSync(
    resolve(cartella, 'luoghi.json'),
    JSON.stringify({
      generata: new Date().toISOString().slice(0, 10),
      fonte: 'Wikidata (CC0), poi GeoNames (CC BY 4.0), poi OpenStreetMap via Nominatim (ODbL, © OpenStreetMap contributors)',
      ...anagrafe,
    }),
    'utf8',
  );
  writeFileSync(resolve(cartella, 'non-trovati.txt'), mancanti.join('\n') + '\n', 'utf8');
  console.log(`Anagrafe scritta: ${anagrafe.luoghi.length} luoghi su ${tutte.length} (Wikidata ${per('wikidata')}, GeoNames ${per('geonames')}, OpenStreetMap ${per('osm')}, coordinate del comune ${per('comune-di')}); ${mancanti.length} non trovati, elencati in anagrafe/non-trovati.txt.`);
  return 0;
}
