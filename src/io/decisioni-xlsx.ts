// Rilegge i fogli «Decisioni» e «Località» di un file di output compilato da un curatore.
// Un file = un curatore: la lettura non fonde nulla (la confluenza avviene in Arianna).
import type ExcelJS from 'exceljs';
import type { Decisioni, ScelteArchivio, SceltaFascicolo, Segnalibro } from '../core/decisioni';
import type { Campo } from '../core/tipi';
import { STATI_LUOGO, type LuogoDecisoManuale, type StatoLuogo } from '../core/localita';
import { CAMPI } from '../core/tipi';
import {
  COLONNE_DECISIONI_OBBLIGATORIE, COLONNE_LOCALITA, FOGLIO_DECISIONI, FOGLIO_REVISIONE, FOGLIO_LOCALITA, SCELTA_APPLICA, SCELTA_MANTIENI, STATO_IN_ANAGRAFE, STATO_DA_VERIFICARE,
} from './fogli-output';
import { apri, semplice } from './xlsx';

interface DecisioniLette {
  /** Quali fogli c'erano nel file: un foglio assente non cancella ciò che era già in uso. */
  trovati: { decisioni: boolean; localita: boolean };
  /** Le scelte del curatore: per tutti i fogli, per foglio, per fascicolo. */
  scelte: ScelteArchivio;
  manuali: Record<string, LuogoDecisoManuale>;
  /** Il segnalibro della revisione, se il file ne porta uno. */
  segnalibro: Segnalibro | null;
}

const testo = (c: ExcelJS.Cell): string => {
  const s = semplice(c.value as ExcelJS.CellValue);
  return s === null ? '' : String(s).trim();
};

/** Colonne per nome (senza badare a maiuscole); errore se ne manca una. */
function colonne<T extends string>(ws: ExcelJS.Worksheet, attese: readonly T[]): Record<T, number> {
  const trovate = new Map<string, number>();
  ws.getRow(1).eachCell((c, n) => trovate.set(testo(c).toLowerCase(), n));
  const mancanti = attese.filter((a) => !trovate.has(a.toLowerCase()));
  if (mancanti.length > 0) {
    throw new Error(`Il foglio «${ws.name}» non ha le colonne ${mancanti.map((m) => `«${m}»`).join(', ')}: le intestazioni della prima riga non vanno cambiate.`);
  }
  return Object.fromEntries(attese.map((a) => [a, trovate.get(a.toLowerCase()) as number])) as Record<T, number>;
}

function leggiDecisioniFoglio(ws: ExcelJS.Worksheet): ScelteArchivio {
  const col = colonne(ws, COLONNE_DECISIONI_OBBLIGATORIE);
  // foglio e riga mancano nei file delle versioni precedenti: valgono per tutti i fogli
  const intestazioni = new Map<string, number>();
  ws.getRow(1).eachCell((c, n) => intestazioni.set(testo(c).toLowerCase(), n));
  const colFoglio = intestazioni.get('foglio');
  const colRiga = intestazioni.get('riga');
  const scelte: ScelteArchivio = { comuni: {}, perFoglio: {}, fascicoli: {} };
  const righeDi = new Map<string, number>();
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const campo = testo(row.getCell(col['campo']));
    const prima = testo(row.getCell(col['forma originale']));
    const proposta = testo(row.getCell(col['proposta']));
    const scelta = testo(row.getCell(col['scelta']));
    const foglio = colFoglio ? testo(row.getCell(colFoglio)) : '';
    const rigaTesto = colRiga ? testo(row.getCell(colRiga)) : '';
    if (campo === '' && prima === '' && scelta === '') return;
    if (scelta === '') return; // vale il predefinito
    if (!(CAMPI as readonly string[]).includes(campo)) {
      throw new Error(`Foglio «${FOGLIO_DECISIONI}», riga ${n}: il campo «${campo}» non esiste. Non cambiare le colonne «campo» e «forma originale».`);
    }
    if (prima === '') throw new Error(`Foglio «${FOGLIO_DECISIONI}», riga ${n}: manca la «forma originale».`);
    let riga: number | null = null;
    if (rigaTesto !== '') {
      riga = Number(rigaTesto);
      if (!Number.isInteger(riga) || riga < 1) {
        throw new Error(`Foglio «${FOGLIO_DECISIONI}», riga ${n}: la «riga» «${rigaTesto}» non è un numero intero positivo (la riga del foglio dei dati, intestazione = 1).`);
      }
      if (foglio === '') throw new Error(`Foglio «${FOGLIO_DECISIONI}», riga ${n}: la scelta indica la «riga» ma non il «foglio».`);
    }
    let valore = scelta;
    if (scelta.toLowerCase() === SCELTA_MANTIENI) valore = prima;
    else if (scelta.toLowerCase() === SCELTA_APPLICA) {
      if (proposta === '') throw new Error(`Foglio «${FOGLIO_DECISIONI}», riga ${n}: «${SCELTA_APPLICA}» ma questa riga non ha una proposta; scrivi la forma che vuoi.`);
      valore = proposta;
    }
    const chiave = JSON.stringify([foglio, riga, campo, prima]);
    const dove = riga !== null ? (scelte.fascicoli[foglio] ??= []) : null;
    const mappa: Decisioni = riga !== null ? {} : foglio === '' ? scelte.comuni : (scelte.perFoglio[foglio] ??= {});
    const gia = riga !== null ? dove?.find((f) => f.riga === riga && f.campo === campo && f.prima === prima)?.scelta : mappa[campo]?.[prima];
    if (gia !== undefined && gia !== valore) {
      throw new Error(`Foglio «${FOGLIO_DECISIONI}», righe ${righeDi.get(chiave)} e ${n}: due scelte diverse per «${prima}» (${campo}). Lascia una sola riga.`);
    }
    righeDi.set(chiave, righeDi.get(chiave) ?? n);
    if (riga !== null) {
      if (gia === undefined) (dove as SceltaFascicolo[]).push({ riga, campo: campo as Campo, prima, scelta: valore });
    } else (mappa[campo] ??= {})[prima] = valore;
  });
  return scelte;
}

function coordinata(c: ExcelJS.Cell, nome: string, max: number, n: number, luogo: string): number | null {
  const t = testo(c);
  if (t === '') return null;
  const v = Number(t.replace(',', '.'));
  if (!Number.isFinite(v) || Math.abs(v) > max) {
    throw new Error(`Foglio «${FOGLIO_LOCALITA}», riga ${n} («${luogo}»): la ${nome} «${t}» non è valida (numero tra -${max} e ${max}).`);
  }
  return v;
}

function leggiLocalitaFoglio(ws: ExcelJS.Worksheet): Record<string, LuogoDecisoManuale> {
  const col = colonne(ws, COLONNE_LOCALITA.filter((c) => c !== 'nota' && c !== 'fascicoli')); // «nota» e «fascicoli» (nei file vecchi «schede») sono solo per chi legge
  const manuali: Record<string, LuogoDecisoManuale> = {};
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const luogo = testo(row.getCell(col['luogo']));
    const stato = testo(row.getCell(col['stato'])).toLowerCase();
    if (luogo === '' || stato === '' || stato === STATO_IN_ANAGRAFE || stato === STATO_DA_VERIFICARE) return;
    if (!(STATI_LUOGO as readonly string[]).includes(stato)) {
      throw new Error(`Foglio «${FOGLIO_LOCALITA}», riga ${n} («${luogo}»): lo stato «${stato}» non è ammesso. Ammessi: ${STATI_LUOGO.join(', ')}.`);
    }
    const lat = coordinata(row.getCell(col['latitudine']), 'latitudine', 90, n, luogo);
    const lon = coordinata(row.getCell(col['longitudine']), 'longitudine', 180, n, luogo);
    if ((lat === null) !== (lon === null)) {
      throw new Error(`Foglio «${FOGLIO_LOCALITA}», riga ${n} («${luogo}»): servono entrambe le coordinate, latitudine e longitudine.`);
    }
    const m: LuogoDecisoManuale = { stato: stato as StatoLuogo };
    if (lat !== null && lon !== null) { m.lat = lat; m.lon = lon; }
    manuali[luogo] = m;
  });
  return manuali;
}

/** Il segnalibro del foglio «Revisione»; un segnalibro guasto si ignora senza bloccare il file. */
function leggiSegnalibro(ws: ExcelJS.Worksheet | undefined): Segnalibro | null {
  if (!ws) return null;
  const riga = Number(testo(ws.getCell(2, 2)));
  const foglio = testo(ws.getCell(2, 1));
  if (foglio === '' || !Number.isInteger(riga) || riga < 2) return null; // un segnalibro guasto non blocca il file
  return { foglio, riga, segnatura: testo(ws.getCell(2, 3)) };
}

/** Legge le scelte del curatore. Errore (in italiano, con la riga) se il file non si può leggere con sicurezza. */
export async function leggiDecisioniXlsx(dati: ArrayBuffer | Uint8Array): Promise<DecisioniLette> {
  const wb = await apri(dati);
  const decisioniWs = wb.getWorksheet(FOGLIO_DECISIONI);
  const localitaWs = wb.getWorksheet(FOGLIO_LOCALITA);
  if (!decisioniWs && !localitaWs) {
    throw new Error(`Il file non ha né il foglio «${FOGLIO_DECISIONI}» né il foglio «${FOGLIO_LOCALITA}»: carica un file prodotto da Tabor Limae.`);
  }
  return {
    trovati: { decisioni: decisioniWs !== undefined, localita: localitaWs !== undefined },
    scelte: decisioniWs ? leggiDecisioniFoglio(decisioniWs) : { comuni: {}, perFoglio: {}, fascicoli: {} },
    manuali: localitaWs ? leggiLocalitaFoglio(localitaWs) : {},
    segnalibro: leggiSegnalibro(wb.getWorksheet(FOGLIO_REVISIONE)),
  };
}
