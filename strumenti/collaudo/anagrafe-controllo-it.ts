/**
 * Controlla le coordinate dei luoghi italiani dell'anagrafe con GeoNames (`IT.txt`) e le corregge. Solo Node, a mano.
 *   npm run anagrafe-it -- <IT.txt> [--corpus reports/luoghi-corpus.csv] [--scrivi]
 * Senza `--scrivi` elenca soltanto le modifiche. Tocca solo i luoghi italiani (o assenti) della lista `regole/luoghi.yaml`:
 *  - «X (Y)»: frazione X nel comune (o nella provincia) Y; altrimenti il comune Y, se è uno solo;
 *  - nome senza parentesi che è il nome esatto di un solo comune.
 * Una voce si sostituisce se manca, se non è in Italia o se dista più di 25 km dal punto di GeoNames.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';
import { distanzaKm, type LuogoAnagrafe } from '../../src/core/anagrafe';
import { comuneEsatto, leggiGeonamesIT, risolviFrazione, type PuntoIT } from './geonames-it';

const SOGLIA_KM = 25;

export interface Correzioni { alias: Record<string, string>; comuneDi: Record<string, string> }

export function punto(d: ReturnType<typeof leggiGeonamesIT>, forma: string, c: Correzioni = { alias: {}, comuneDi: {} }): PuntoIT | null {
  if (Object.hasOwn(c.comuneDi, forma)) return comuneEsatto(d, c.comuneDi[forma] as string);
  const m = /^(.+?) \(([^()]+)\)$/.exec(forma);
  if (!m) return comuneEsatto(d, c.alias[forma] ?? forma);
  const y = m[2] as string;
  return risolviFrazione(d, m[1] as string, c.alias[y] ?? y);
}

export async function main(argomenti: string[]): Promise<number> {
  const [file, ...opzioni] = argomenti;
  const iCorpus = opzioni.indexOf('--corpus');
  if (!file) { console.error('Uso: npm run anagrafe-it -- <IT.txt> [--scrivi]'); return 2; }
  const d = leggiGeonamesIT(readFileSync(resolve(file), 'utf8'));
  const grezzo = JSON.parse(readFileSync(resolve('anagrafe/luoghi.json'), 'utf8')) as { luoghi: LuogoAnagrafe[] };
  const correzioni = (parse(readFileSync(resolve('anagrafe/correzioni.yaml'), 'utf8')) ?? {}) as Partial<Correzioni>;
  const c: Correzioni = { alias: correzioni.alias ?? {}, comuneDi: correzioni.comuneDi ?? {} };
  const luoghi = parse(readFileSync(resolve('regole/luoghi.yaml'), 'utf8')) as Record<string, string>;
  // i luoghi davvero citati nel corpus: `npm run luoghi-corpus` scrive il CSV (la prima colonna è il luogo)
  const dalCorpus = iCorpus >= 0
    ? readFileSync(resolve(opzioni[iCorpus + 1] as string), 'utf8').split('\n').slice(1).map((r) => /^"((?:[^"]|"")*)"/.exec(r)?.[1]?.replaceAll('""', '"') ?? '').filter(Boolean)
    : existsSync(resolve('anagrafe/.forme-corpus.txt')) ? readFileSync(resolve('anagrafe/.forme-corpus.txt'), 'utf8').split('\n').map((x) => x.trim()).filter(Boolean) : [];
  const delCorpus = new Set(dalCorpus);
  const forme = [...new Set([...Object.values(luoghi), ...dalCorpus, ...Object.keys(c.alias), ...Object.keys(c.comuneDi)])];
  let aggiunti = 0, corretti = 0;
  const elenco: string[] = [];
  for (const forma of forme) {
    const p = punto(d, forma, c);
    const esplicita = Object.hasOwn(c.alias, forma) || Object.hasOwn(c.comuneDi, forma);
    if (!p) continue;
    // conta solo la voce che ha proprio questa forma: se il nome è variante di un luogo estero (Bastiglia → Bastille) si aggiunge quella italiana
    const attuale = grezzo.luoghi.find((l) => l.forma === forma);
    if (!esplicita && attuale && attuale.paese !== 'IT' && attuale.paese !== '') continue; // esteri: non si toccano
    const km = attuale ? distanzaKm(attuale, p) : null;
    if (attuale && km !== null && km <= SOGLIA_KM) continue;
    // un nome senza parentesi può avere altri significati (regione, popolo, città estera): si interviene solo sui luoghi citati nel corpus
    // e sulle voci che sono chiaramente una frazione scelta per errore
    if (!esplicita && !/\(.+\)$/.test(forma)) {
      const microluogo = attuale !== undefined && /^(frazione|centro abitato|insediamento)/i.test(attuale.descrizione ?? '');
      if (attuale ? !microluogo : !delCorpus.has(forma)) continue;
    }
    const nuovo: LuogoAnagrafe = {
      forma, varianti: [], paese: 'IT', lat: p.lat, lon: p.lon, fonte: p.incerto ? `comune-incerto:${p.comune}` : `geonames-it:${p.livello}`,
      descrizione: p.livello === 'frazione' ? `frazione del comune di ${p.comune}` : `comune italiano (${p.comune})`,
    };
    elenco.push(`${attuale ? `CORRETTO (${km?.toFixed(0)} km)` : 'AGGIUNTO'} ${forma} → ${p.livello} ${p.nome} (${p.comune}) ${p.lat.toFixed(3)},${p.lon.toFixed(3)}${attuale ? ` [era ${attuale.lat.toFixed(2)},${attuale.lon.toFixed(2)} ${attuale.descrizione ?? ''}]` : ''}`);
    if (attuale) {
      corretti++;
      const i = grezzo.luoghi.findIndex((l) => l.forma === attuale.forma);
      if (i >= 0) grezzo.luoghi[i] = { ...nuovo, varianti: attuale.varianti };
      else grezzo.luoghi.push(nuovo);
    } else { aggiunti++; grezzo.luoghi.push(nuovo); }
  }
  console.log(elenco.join('\n'));
  console.log(`\n${forme.length} forme, ${aggiunti} aggiunte, ${corretti} corrette.`);
  if (opzioni.includes('--scrivi')) {
    writeFileSync(resolve('anagrafe/luoghi.json'), JSON.stringify({ ...JSON.parse(readFileSync(resolve('anagrafe/luoghi.json'), 'utf8')), luoghi: grezzo.luoghi }), 'utf8');
    console.log('Anagrafe aggiornata.');
  }
  return 0;
}
