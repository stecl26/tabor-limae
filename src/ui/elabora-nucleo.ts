// Elaborazione completa (lettura -> controlli -> xlsx) con i moduli del nucleo.
// Riceve regole, anagrafe e riferimento dall'esterno: così il Web Worker e la pagina non si portano dietro
// ciascuno la propria copia degli stessi dati (le regole arrivano dalla pagina con la richiesta).
import { caricaRegole } from '../core/regole';
import { scelteDelFoglio } from '../core/decisioni';
import { elabora, type RisultatoElaborazione } from '../core/motore';
import { CAMPI } from '../core/tipi';
import { raggruppaCasi } from '../core/casi';
import { archivioPortale, posizioneDaSegnatura, regoleArchivio } from '../core/segnatura';
import { prevedi } from '../core/previsione';
import { creaIndice } from '../core/riconciliazione';
import { costruisciLocalita, localitaInCsv } from '../core/localita';
import { leggiTabella, scriviPulito, scriviRisultato } from '../io/xlsx';
import type { Anagrafe } from '../core/anagrafe';
import { riassumiSicure } from './sicure';
import type { RiferimentoDisponibile } from './riferimento-incorporato';
import {
  ErroreUtente,
  type ExtraElaborazione,
  type EsitoElaborazione,
  type EsitoFoglio,
  type Elaboratore,
  type Modalita,
  type Progresso,
  type SorgentiRegole,
  type VoceRiepilogo,
} from './tipi-ui';

function nomeLocalitaSuggerito(nomeFile: string): string {
  return `${nomeFile.replace(/\.xlsx$/i, '')}.localita.csv`;
}

export function nomeSuggerito(nomeFile: string, modalita: Modalita): string {
  const base = nomeFile.replace(/\.xlsx$/i, '');
  return `${base}.${modalita === 'correggi' ? 'corretto' : 'verifica'}.xlsx`;
}

/** Il rapporto completo (tutti i fogli): accanto al file pulito, con un nome che non si confonde. */
function nomeRapportoSuggerito(nomeFile: string): string {
  return `${nomeFile.replace(/\.xlsx$/i, '')}.rapporto.xlsx`;
}

function riepilogoDi(r: RisultatoElaborazione): VoceRiepilogo[] {
  const certezze: Record<string, Record<string, number>> = {};
  for (const e of [...r.applicati, ...r.daDecidere]) {
    const c = (certezze[e.regola] ??= {});
    c[e.certezza] = (c[e.certezza] ?? 0) + 1;
  }
  return Object.entries(r.riepilogo)
    .map(([regola, conteggio]) => ({ regola, conteggio, certezze: certezze[regola] ?? {} }))
    .sort((a, b) => b.conteggio - a.conteggio || a.regola.localeCompare(b.regola, 'it'));
}

function unisci(parti: VoceRiepilogo[][]): VoceRiepilogo[] {
  const m = new Map<string, VoceRiepilogo>();
  for (const v of parti.flat()) {
    const t = m.get(v.regola) ?? { regola: v.regola, conteggio: 0, certezze: {} };
    t.conteggio += v.conteggio;
    for (const [k, n] of Object.entries(v.certezze)) t.certezze[k] = (t.certezze[k] ?? 0) + n;
    m.set(v.regola, t);
  }
  return [...m.values()].sort((a, b) => b.conteggio - a.conteggio || a.regola.localeCompare(b.regola, 'it'));
}

export async function elaboraNucleo(
  dati: ArrayBuffer,
  nomeFile: string,
  modalita: Modalita,
  sorgenti: SorgentiRegole,
  progresso: Progresso | undefined,
  extra: ExtraElaborazione,
  riferimento: RiferimentoDisponibile,
  anagrafe: Anagrafe,
): Promise<EsitoElaborazione> {
  if (dati.byteLength === 0) throw new ErroreUtente('Il file è vuoto: scegli un file .xlsx con dei dati.');
  const regole = caricaRegole(sorgenti, anagrafe);
  let tabelle;
  try {
    tabelle = await leggiTabella(dati, nomeFile);
  } catch {
    throw new ErroreUtente(
      'Non riesco a leggere il file. Potrebbe essere danneggiato o non essere un .xlsx: prova ad aprirlo e a salvarlo di nuovo da Excel.',
    );
  }
  if (tabelle.length === 0) {
    throw new ErroreUtente(
      'Nel file non c’è nessun foglio con una colonna «Segnatura» nella prima riga, quindi non c’è nulla da analizzare. Non ho elaborato né toccato gli altri fogli, se ci sono.',
    );
  }
  const risultati: RisultatoElaborazione[] = [];
  progresso?.(0, tabelle.length + 1);
  for (const [i, t] of tabelle.entries()) {
    risultati.push(elabora(t, regole, modalita, scelteDelFoglio(extra.scelte, t.nomeFoglio)));
    progresso?.(i + 1, tabelle.length + 1);
    await new Promise<void>((ok) => setTimeout(ok, 0)); // lascia respirare chi ascolta
  }
  // La previsione si calcola sulle righe che escono: in «verifica» quelle del file, in «correggi» quelle corrette.
  const previsione = riferimento.riferimento
    ? (() => {
        const rif = riferimento.riferimento;
        const indice = creaIndice(rif);
        const archivio = archivioPortale(nomeFile, regole.archivi);
        return risultati.map((r) => ({
          nomeFoglio: r.tabella.nomeFoglio,
          previsione: prevedi(r.tabella.righe, { indice, riferimento: rif, archivio, attendibilita: regole.attendibilita }),
        }));
      })()
    : null;
  let xlsx: ArrayBuffer;
  let xlsxPulito: ArrayBuffer;
  let xlsxEvidenziato: ArrayBuffer;
  try {
    const vuole = (x: 'rapporto' | 'pulito' | 'evidenziato') => !extra.produci || extra.produci.includes(x);
    xlsx = vuole('rapporto')
      ? await scriviRisultato(risultati, modalita, dati, {
        anagrafe: anagrafe, manuali: extra.manuali, decisioni: regole.decisioni, scelte: extra.scelte, corrette: extra.corrette, segnalibro: extra.segnalibro,
        previsioni: previsione ?? undefined,
      })
      : new ArrayBuffer(0);
    xlsxPulito = vuole('pulito') || (vuole('evidenziato') && modalita === 'verifica') ? await scriviPulito(risultati) : new ArrayBuffer(0);
    xlsxEvidenziato = !vuole('evidenziato') ? new ArrayBuffer(0) : modalita === 'correggi' ? await scriviPulito(risultati, true) : xlsxPulito.slice(0);
  } catch {
    throw new ErroreUtente('Ho analizzato il file ma non sono riuscito a preparare il nuovo xlsx.');
  }
  const casi = raggruppaCasi(risultati, modalita);
  const casiRevisione = raggruppaCasi(risultati, 'correggi').casi;
  // La busta si legge dalla segnatura com'era nel file: è quella che il motore dà ai casi (`EsitoRiga.busta`).
  // Dalle righe già corrette («b. 1» diventa «B. 1») la griglia «Per busta» non troverebbe i casi.
  const bustaDiRiga = (foglio: string, riga: number): string | null => {
    const t = tabelle.find((x) => x.nomeFoglio === foglio);
    const i = t ? t.numeriRiga.indexOf(riga) : -1;
    return t && i >= 0 ? posizioneDaSegnatura((t.righe[i] as { segnatura: string }).segnatura, regoleArchivio(t.nomeFile, regole.archivi)).busta : null;
  };
  const fogliRevisione = tabelle.map((r) => {
    const conteggi = new Map<string | null, number>();
    const opzioni = regoleArchivio(r.nomeFile, regole.archivi);
    for (const riga of r.righe) {
      const b = posizioneDaSegnatura(riga.segnatura, opzioni).busta;
      conteggi.set(b, (conteggi.get(b) ?? 0) + 1);
    }
    return { nomeFoglio: r.nomeFoglio, fascicoli: r.righe.length, buste: [...conteggi].map(([busta, fascicoli]) => ({ busta, fascicoli })) };
  });
  const localita = costruisciLocalita(risultati, anagrafe, extra.manuali);
  progresso?.(tabelle.length + 1, tabelle.length + 1);
  const fogli: EsitoFoglio[] = risultati.map((r) => ({
    nomeFoglio: r.tabella.nomeFoglio,
    generazione: r.tabella.generazione,
    righe: r.tabella.righe.length,
    colonneModello: CAMPI.length,
    colonneNonMappate: r.tabella.extra.length,
    nomiNonMappate: r.tabella.extra.map((x) => x.intestazione),
    avvisi: [...r.tabella.avvisi],
    segnatureRipetute: { gruppi: r.duplicate.length, fascicoli: r.duplicate.reduce((n, g) => n + g.righe.length, 0) },
    applicati: r.applicati.length,
    daDecidere: r.daDecidere.length,
    riepilogo: riepilogoDi(r),
  }));
  return {
    nomeFile,
    modalita,
    fogli,
    applicati: fogli.reduce((s, f) => s + f.applicati, 0),
    daDecidere: fogli.reduce((s, f) => s + f.daDecidere, 0),
    riepilogo: unisci(fogli.map((f) => f.riepilogo)),
    xlsx,
    xlsxPulito,
    xlsxEvidenziato,
    localitaCsv: localitaInCsv(localita.righe),
    sintesi: {
      casiApplicati: casi.casi.filter((c) => c.applicata).length,
      casiDaDecidere: casi.casi.filter((c) => !c.applicata).length,
      casiSenzaProposta: casi.casi.filter((c) => c.proposta === null).length,
      luoghi: localita.righe.length,
      luoghiDaAggiungere: localita.righe.filter((l) => l.stato === 'da aggiungere').length,
      luoghiDaVerificare: localita.righe.filter((l) => l.stato === 'da verificare').length,
    },
    revisione: {
      casi: casiRevisione,
      fogli: fogliRevisione,
      segnalibro: extra.segnalibro ? { ...extra.segnalibro, busta: bustaDiRiga(extra.segnalibro.foglio, extra.segnalibro.riga) } : null,
      ...riassumiSicure(risultati),
    },
    nomeSuggerito: nomeSuggerito(nomeFile, modalita),
    nomeRapporto: nomeRapportoSuggerito(nomeFile),
    nomeLocalita: nomeLocalitaSuggerito(nomeFile),
    previsione,
    previsioneNonDisponibile: previsione ? null : { motivo: riferimento.errore === null ? 'assente' : 'errore', dettaglio: riferimento.errore ?? '' },
  };
}
