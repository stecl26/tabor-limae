// L'elenco di tutte le località citate, con le coordinate, pronto per l'export.
import { distanzaKm, trovaLuogo, type Anagrafe, type LuogoAnagrafe } from './anagrafe';
import { dividiFuoriParentesi } from './controlli/testo';
import type { RisultatoElaborazione } from './motore';
import { STATI } from './stati';
import type { Campo } from './tipi';

export type StatoLuogo = 'da aggiungere' | 'verificato' | 'cancella';
export const STATI_LUOGO: readonly StatoLuogo[] = ['da aggiungere', 'verificato', 'cancella'];

/** Quel che un curatore ha scritto a mano nel foglio «Località» compilato. */
export interface LuogoDecisoManuale {
  stato: StatoLuogo;
  lat?: number;
  lon?: number;
}

export interface RigaLocalita {
  luogo: string;
  /** In quanti fascicoli compare (un fascicolo conta una volta anche se lo cita in due campi). */
  fascicoli: number;
  lat: number | null;
  lon: number | null;
  stato: StatoLuogo | 'in anagrafe' | 'da verificare';
  /** Per gli omonimi: quale luogo è stato scelto e perché, e quali sono gli altri. */
  nota: string | null;
}

/** Campi con luoghi veri e propri; «luogoConservazione» è un ente e non si include. */
const CAMPI_CON_LUOGHI: readonly Campo[] = ['luoghiCitati', 'luogoProduzione'];

interface Candidato { descrizione?: string; collegamenti?: number; paese: string; lat: number; lon: number; fonte: string }

/** Un omonimo conta solo se è noto almeno un quarto del principale: stazioni, fiumi e frazioni minori con lo stesso nome non fanno concorrenza alla città. */
const QUOTA_RILEVANTE = 0.25;
/** Fiumi, stazioni, province, frazioni: se c'è anche una città o un comune con lo stesso nome, quelli non fanno concorrenza. */
const MINORE = /^(?:fiume|torrente|stazione|distretto|provincia|canale|lago|frazione|centro abitato|locality|hamlet|quartiere|rione)\b|metropolitana/i;
const candidati = (l: LuogoAnagrafe): Candidato[] => {
  const principale: Candidato = { paese: l.paese, lat: l.lat, lon: l.lon, fonte: l.fonte };
  if (l.descrizione) principale.descrizione = l.descrizione;
  if (l.collegamenti !== undefined) principale.collegamenti = l.collegamenti;
  const soglia = (l.collegamenti ?? 0) * QUOTA_RILEVANTE;
  // senza il dato dei collegamenti nessun omonimo si può scartare
  const tutti = [principale, ...(l.omonimi ?? []).filter((o) => l.collegamenti === undefined || (o.collegamenti ?? 0) >= soglia)];
  const maggiori = tutti.filter((c) => !MINORE.test(c.descrizione ?? ''));
  return maggiori.length > 0 ? maggiori : tutti;
};
const etichetta = (c: Candidato) => [c.paese, c.descrizione, c.fonte].filter(Boolean).join(', ');

/**
 * Tra gli omonimi di un luogo sceglie, scheda per scheda, quello più vicino al luogo di produzione della scheda.
 * Senza un luogo di produzione noto e non ambiguo vince il candidato principale (il più noto). Vince la scelta fatta più volte.
 */
function scegliOmonimo(l: LuogoAnagrafe, riferimenti: ({ lat: number; lon: number } | null)[]): { scelto: Candidato; nota: string; incerto: boolean } {
  const tutti = candidati(l);
  if (tutti.length === 1) return { scelto: tutti[0]!, nota: '', incerto: false }; // omonimi tutti trascurabili: nessuna ambiguità reale
  const voti = new Map<Candidato, { n: number; km: number | null }>();
  for (const rif of riferimenti) {
    let migliore = tutti[0]!;
    let km: number | null = null;
    if (rif) {
      for (const c of tutti) {
        const d = distanzaKm(rif, c);
        if (km === null || d < km) { km = d; migliore = c; }
      }
    }
    const v = voti.get(migliore) ?? { n: 0, km: null };
    voti.set(migliore, { n: v.n + 1, km: v.km === null ? km : km === null ? v.km : Math.min(v.km, km) });
  }
  const [scelto, v] = [...voti].sort((x, y) => y[1].n - x[1].n || tutti.indexOf(x[0]) - tutti.indexOf(y[0]))[0]!;
  const come = v.km === null ? 'senza luogo di produzione noto: il più noto' : `il più vicino al luogo di produzione (${Math.round(v.km)} km)`;
  const altri = tutti.filter((c) => c !== scelto).map(etichetta).join(' | ');
  // da verificare solo se vince un omonimo diverso dal più noto, o se nessuna scheda ha un luogo di produzione con cui confrontare
  const incerto = scelto !== tutti[0] || [...voti.values()].every((x) => x.km === null);
  return { scelto, incerto, nota: `Omonimia. Scelto: ${etichetta(scelto)} (${come}). Altri: ${altri}.` };
}

export function costruisciLocalita(
  risultati: RisultatoElaborazione[],
  anagrafe: Anagrafe,
  manuali: Record<string, LuogoDecisoManuale>,
): { righe: RigaLocalita[]; cancellati: { luogo: string; fascicoli: number }[] } {
  const fascicoli = new Map<string, number>();
  const riferimenti = new Map<string, ({ lat: number; lon: number } | null)[]>();
  for (const r of risultati) {
    for (const scheda of r.tabella.righe) {
      const nella = new Set<string>();
      for (const campo of CAMPI_CON_LUOGHI) {
        for (const voce of dividiFuoriParentesi(scheda[campo] ?? '')) if (voce.trim() !== '') nella.add(voce.trim());
      }
      // punto di riferimento della scheda: il suo luogo di produzione, se l'anagrafe lo conosce senza ambiguità
      const prod = trovaLuogo(anagrafe, (scheda['luogoProduzione'] ?? '').trim());
      const rif = prod ? { lat: prod.lat, lon: prod.lon } : null;
      for (const luogo of nella) {
        fascicoli.set(luogo, (fascicoli.get(luogo) ?? 0) + 1);
        (riferimenti.get(luogo) ?? riferimenti.set(luogo, []).get(luogo)!).push(rif);
      }
    }
  }

  const righe: RigaLocalita[] = [];
  const cancellati: { luogo: string; fascicoli: number }[] = [];
  for (const [luogo, n] of fascicoli) {
    const m = Object.hasOwn(manuali, luogo) ? (manuali[luogo] as LuogoDecisoManuale) : undefined;
    if (m?.stato === 'cancella') { cancellati.push({ luogo, fascicoli: n }); continue; }
    const noto = trovaLuogo(anagrafe, luogo);
    const stato = Object.hasOwn(STATI, luogo) ? STATI[luogo] : undefined;
    if (m?.stato === 'verificato') {
      righe.push({ luogo, fascicoli: n, lat: m.lat ?? noto?.lat ?? null, lon: m.lon ?? noto?.lon ?? null, stato: 'verificato', nota: null });
    } else if (stato) {
      righe.push({ luogo, fascicoli: n, lat: stato.lat, lon: stato.lon, stato: 'in anagrafe', nota: 'Stato: coordinate del centro del paese.' });
    } else if (noto?.fonte.startsWith('comune-incerto:')) {
      righe.push({ luogo, fascicoli: n, lat: noto.lat, lon: noto.lon, stato: 'da verificare', nota: 'Più comuni hanno questo nome: scelto il più popoloso. Verifica o scrivi le coordinate giuste.' });
    } else if (noto?.fonte.startsWith('comune-di:')) {
      // per Arianna basta il comune: la frazione non è in nessuna fonte, valgono le coordinate del comune tra parentesi
      righe.push({ luogo, fascicoli: n, lat: noto.lat, lon: noto.lon, stato: 'in anagrafe', nota: 'Coordinate del comune tra parentesi (la frazione non è in nessuna fonte).' });
    } else if (noto && (noto.omonimi?.length ?? 0) > 0) {
      const { scelto, nota, incerto } = scegliOmonimo(noto, riferimenti.get(luogo) ?? []);
      righe.push({ luogo, fascicoli: n, lat: scelto.lat, lon: scelto.lon, stato: incerto ? 'da verificare' : 'in anagrafe', nota: nota === '' ? null : nota });
    } else if (noto) {
      righe.push({ luogo, fascicoli: n, lat: noto.lat, lon: noto.lon, stato: 'in anagrafe', nota: null });
    } else {
      righe.push({ luogo, fascicoli: n, lat: null, lon: null, stato: 'da aggiungere', nota: null });
    }
  }
  const ordine = (a: { luogo: string; fascicoli: number }, b: { luogo: string; fascicoli: number }) =>
    b.fascicoli - a.fascicoli || a.luogo.localeCompare(b.luogo);
  return { righe: righe.sort(ordine), cancellati: cancellati.sort(ordine) };
}

const campoCsv = (v: string | number | null) => {
  const s = v === null ? '' : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

/** CSV in UTF-8 con BOM (Excel legge bene gli accenti), virgola come separatore, punto decimale. */
export function localitaInCsv(righe: RigaLocalita[]): string {
  const testa = 'luogo,fascicoli,latitudine,longitudine,stato,nota';
  const corpo = righe.map((r) => [r.luogo, r.fascicoli, r.lat, r.lon, r.stato, r.nota].map(campoCsv).join(','));
  return `﻿${[testa, ...corpo].join('\r\n')}\r\n`;
}
