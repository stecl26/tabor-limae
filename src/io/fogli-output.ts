// I fogli che il tool aggiunge al file corretto: Decisioni, Località, Riepilogo, Istruzioni.
// I nomi dei fogli e delle colonne sono anche il formato che il tool rilegge (`decisioni-xlsx.ts`).
import type ExcelJS from 'exceljs';
import type { Caso, Casi } from '../core/casi';
import type { Correzione, Decisioni, ScelteArchivio } from '../core/decisioni';
import { STATI_LUOGO, type RigaLocalita } from '../core/localita';
import type { GruppoDuplicato } from '../core/segnatura';
import type { Segnalibro } from '../core/decisioni';
import { campiSenzaControlli, type RigaCopertura } from '../core/copertura';
import type { Previsione } from '../core/previsione';
import { scriviTesto, stileIntestazione } from './celle';

export const FOGLIO_DECISIONI = 'Decisioni';
export const FOGLIO_LOCALITA = 'Località';
export const FOGLIO_RIEPILOGO = 'Riepilogo';
export const FOGLIO_ISTRUZIONI = 'Istruzioni';
export const FOGLIO_REVISIONE = 'Revisione';
export const FOGLIO_COPERTURA = 'Copertura';
export const FOGLIO_PREVISIONE = 'Previsione';
export const FOGLIO_DA_SEGNALARE = 'Da segnalare all’invio';

/** Colonne di «Decisioni». `foglio` e `riga` dicono dove vale la scelta: foglio vuoto = tutti i fogli, riga vuota = tutto il foglio. */
const COLONNE_DECISIONI = ['foglio', 'riga', 'segnatura', 'campo', 'forma originale', 'proposta', 'predefinito', 'scelta', 'celle', 'regola', 'perché'] as const;
/** Quelle senza cui il foglio non si legge; le altre mancano nei file scritti dalle versioni precedenti. */
export const COLONNE_DECISIONI_OBBLIGATORIE = ['campo', 'forma originale', 'proposta', 'predefinito', 'scelta', 'celle', 'regola', 'perché'] as const;
export const COLONNE_LOCALITA = ['luogo', 'fascicoli', 'latitudine', 'longitudine', 'stato', 'nota'] as const;

/** Parole speciali nella colonna «scelta»: evitano di riscrivere a mano la proposta o la forma di partenza. */
export const SCELTA_APPLICA = 'applica';
export const SCELTA_MANTIENI = 'mantieni';

export const STATO_IN_ANAGRAFE = 'in anagrafe';
export const STATO_DA_VERIFICARE = 'da verificare';

const GRIGIO = 'FFF2F2F2';

/** Una riga per caso distinto di ogni foglio, poi le scelte già prese (del progetto, del file, del foglio, di un fascicolo). */
export function scriviDecisioni(
  wb: ExcelJS.Workbook,
  casi: Caso[],
  decisioni: Decisioni,
  scelte: ScelteArchivio,
  /** Quante volte una decisione è stata applicata, per chiave `foglio|riga|campo|prima` (foglio e riga possono essere vuoti). */
  applicazioni: Map<string, number>,
  segnaturaDi: (foglio: string, riga: number) => string,
): void {
  const ws = wb.addWorksheet(FOGLIO_DECISIONI);
  ws.addRow([...COLONNE_DECISIONI]);
  const scrivi = (valori: (string | number | null)[]) => {
    const r = ws.addRow([]);
    valori.forEach((v, i) => {
      if (v === null || v === '') return;
      const cella = r.getCell(i + 1);
      if (typeof v === 'string') scriviTesto(cella, v); else cella.value = v;
    });
    r.getCell(COLONNE_DECISIONI.indexOf('scelta') + 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF2CC' } };
  };
  const conta = (foglio: string, riga: number | null, campo: string, prima: string) => applicazioni.get(chiaveApplicazione(foglio, riga, campo, prima)) ?? 0;
  for (const c of casi) {
    scrivi([c.foglio, null, null, c.campo, c.prima, c.proposta, c.applicata ? 'applicata' : c.proposta === null ? 'da decidere' : 'non applicata', null, c.celle, c.regola, c.messaggio]);
  }
  const decise = (foglio: string, d: Decisioni, perche: string) => {
    for (const [campo, voci] of Object.entries(d)) {
      for (const [prima, scelta] of Object.entries(voci)) {
        scrivi([foglio, null, null, campo, prima, null, 'decisa', scelta, conta(foglio, null, campo, prima), 'decisione', perche]);
      }
    }
  };
  decise('', decisioni, 'Decisione già presa: vale per tutte le celle uguali, in tutti i fogli.');
  decise('', scelte.comuni, 'Decisione già presa: vale per tutte le celle uguali, in tutti i fogli.');
  for (const [foglio, d] of Object.entries(scelte.perFoglio)) decise(foglio, d, 'Decisione già presa: vale per tutte le celle uguali di questo foglio.');
  for (const [foglio, lista] of Object.entries(scelte.fascicoli)) {
    for (const f of lista) {
      scrivi([foglio, f.riga, segnaturaDi(foglio, f.riga), f.campo, f.prima, null, 'decisa', f.scelta, conta(foglio, f.riga, f.campo, f.prima), 'decisione', 'Decisione già presa: vale solo per questo fascicolo.']);
    }
  }
  stileIntestazione(ws, COLONNE_DECISIONI.length);
  ws.getCell(1, COLONNE_DECISIONI.indexOf('scelta') + 1).note =
    `Lascia vuoto per tenere il predefinito. Scrivi «${SCELTA_APPLICA}» per usare la proposta, «${SCELTA_MANTIENI}» per tenere la forma originale, oppure scrivi la forma che vuoi.`;
  ws.getCell(1, COLONNE_DECISIONI.indexOf('foglio') + 1).note =
    'Il foglio dei dati a cui vale la scelta. Lascia vuoto per farla valere in tutti i fogli del file.';
  ws.getCell(1, COLONNE_DECISIONI.indexOf('riga') + 1).note =
    'Riga del foglio dei dati (la prima riga è l’intestazione). Se c’è, la scelta vale solo per quel fascicolo; vuota = tutte le celle uguali del foglio.';
}

/** Chiave per contare quante volte una decisione è stata applicata. */
export const chiaveApplicazione = (foglio: string, riga: number | null, campo: string, prima: string) => JSON.stringify([foglio, riga, campo, prima]);

/** Segnature ripetute: si scrive solo se ce ne sono. Lo strumento non cambia mai la segnatura. */
export function scriviDaSegnalare(wb: ExcelJS.Workbook, voci: { foglio: string; gruppo: GruppoDuplicato }[]): void {
  const ws = wb.addWorksheet(FOGLIO_DA_SEGNALARE);
  ws.addRow(['foglio', 'segnatura', 'righe', 'fascicoli', 'messaggio']);
  for (const { foglio, gruppo } of voci) {
    const r = ws.addRow([]);
    scriviTesto(r.getCell(1), foglio);
    scriviTesto(r.getCell(2), gruppo.segnatura);
    scriviTesto(r.getCell(3), gruppo.righe.join(', '));
    r.getCell(4).value = gruppo.righe.length;
    scriviTesto(r.getCell(5), 'Verificare se la segnatura è completa. Se il problema non si risolve, segnalarlo all’invio del file.');
  }
  stileIntestazione(ws, 5);
  ws.getColumn(2).width = 40;
  ws.getColumn(3).width = 30;
  ws.getColumn(5).width = 80;
}

/** Il segnalibro della revisione: un fascicolo, per riprendere da dove si era arrivati. */
export function scriviRevisione(wb: ExcelJS.Workbook, s: Segnalibro): void {
  const ws = wb.addWorksheet(FOGLIO_REVISIONE);
  ws.addRow(['foglio', 'riga', 'segnatura']);
  const r = ws.addRow([]);
  scriviTesto(r.getCell(1), s.foglio);
  r.getCell(2).value = s.riga;
  scriviTesto(r.getCell(3), s.segnatura);
  stileIntestazione(ws, 3);
  ws.getColumn(1).width = 30;
  ws.getColumn(3).width = 50;
  ws.getRow(1).getCell(1).note = 'Ultimo fascicolo revisionato. Non modificare: serve a «Riprendi da qui» in Tabor Limae.';
}

export function scriviLocalita(wb: ExcelJS.Workbook, righe: RigaLocalita[]): void {
  const ws = wb.addWorksheet(FOGLIO_LOCALITA);
  ws.addRow([...COLONNE_LOCALITA]);
  righe.forEach((l) => {
    const r = ws.addRow([]);
    scriviTesto(r.getCell(1), l.luogo);
    r.getCell(2).value = l.fascicoli;
    if (l.lat !== null) r.getCell(3).value = l.lat;
    if (l.lon !== null) r.getCell(4).value = l.lon;
    scriviTesto(r.getCell(5), l.stato);
    r.getCell(5).dataValidation = {
      type: 'list', allowBlank: false, formulae: [`"${[STATO_IN_ANAGRAFE, STATO_DA_VERIFICARE, ...STATI_LUOGO].join(',')}"`],
    };
    if (l.nota) scriviTesto(r.getCell(6), l.nota);
    if (l.stato === 'da aggiungere' || l.stato === 'da verificare') r.getCell(5).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF2CC' } };
  });
  stileIntestazione(ws, COLONNE_LOCALITA.length);
  ws.getCell(1, 3).note = 'Gradi decimali, punto o virgola (WGS84). Dalla anagrafe dei luoghi; per i luoghi «da aggiungere» si possono scrivere a mano.';
  ws.getCell(1, 5).note = `«${STATO_IN_ANAGRAFE}»: riconosciuto. «da aggiungere»: non riconosciuto, da verificare. «verificato»: controllato (scrivi le coordinate). «cancella»: non è un luogo, toglilo da questo elenco. «da verificare»: più luoghi hanno questo nome e il tool ha scelto il più vicino al luogo di produzione (vedi «nota»); se è giusto scrivi «verificato», se è un altro scrivi «verificato» e le sue coordinate.`;
}

export function scriviRiepilogo(
  wb: ExcelJS.Workbook,
  casi: Casi,
  localita: { righe: RigaLocalita[]; cancellati: { luogo: string; fascicoli: number }[] },
  corrette: Correzione[],
  modalita: 'correggi' | 'verifica',
  segnatureRipetute = 0,
): void {
  const ws = wb.addWorksheet(FOGLIO_RIEPILOGO);
  ws.addRow(['voce', 'valore']);
  const riga = (voce: string, valore: string | number = '') => {
    const r = ws.addRow([]);
    scriviTesto(r.getCell(1), voce);
    if (typeof valore === 'number') r.getCell(2).value = valore; else if (valore !== '') scriviTesto(r.getCell(2), valore);
  };
  const applicate = casi.casi.filter((c) => c.applicata);
  riga('Modalità', modalita === 'correggi' ? 'correggi (le proposte probabili sono state applicate)' : 'verifica (nessun valore è stato cambiato)');
  riga('Casi aperti in tutto (quanti ne conta la pagina di revisione: i due numeri sotto sommati)', casi.casi.length);
  riga('Casi decisi in automatico (proposte probabili applicate)', applicate.length);
  riga('Casi da decidere (in «Decisioni»; ognuno vale per tutte le celle uguali del suo foglio)', casi.casi.length - applicate.length);
  riga('Di cui senza proposta (scrivi tu la forma giusta, o «mantieni»)', casi.casi.filter((c) => c.proposta === null).length);
  const aggiungere = localita.righe.filter((l) => l.stato === 'da aggiungere');
  riga('Luoghi non in anagrafe (in «Località», stato «da aggiungere»)', aggiungere.length);
  riga('Luoghi riconosciuti dall’anagrafe', localita.righe.filter((l) => l.stato === STATO_IN_ANAGRAFE).length);
  riga('Luoghi con omonimi, da verificare (scelto il più vicino al luogo di produzione)', localita.righe.filter((l) => l.stato === STATO_DA_VERIFICARE).length);
  riga('Campi senza alcun controllo (vedi il foglio «Copertura»)', campiSenzaControlli());
  if (segnatureRipetute > 0) riga('Segnature ripetute (in «Da segnalare all’invio»; segnalarle all’invio del file)', segnatureRipetute);
  for (const c of localita.cancellati) riga(`Luogo cancellato dal curatore: ${c.luogo}`, c.fascicoli);
  for (const c of corrette) {
    riga(`Scelta sostituita dall’anagrafe (${c.campo}, «${c.prima}»)`, `scritto «${c.scelta}», usata «${c.forma}»`);
  }
  stileIntestazione(ws, 2);
  ws.getColumn(1).width = 70;
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GRIGIO } };
}

export function scriviCopertura(wb: ExcelJS.Workbook, righe: RigaCopertura[]): void {
  const ws = wb.addWorksheet(FOGLIO_COPERTURA);
  const r1 = ws.addRow([]);
  scriviTesto(r1.getCell(1), `Campi senza alcun controllo: ${campiSenzaControlli()}`);
  r1.getCell(1).font = { bold: true };
  const r2 = ws.addRow([]);
  scriviTesto(r2.getCell(1), 'Che cosa è verificato e che cosa no, campo per campo. «Nessun rilievo» su un campo vuol dire solo che i controlli elencati non hanno trovato nulla: ciò che sta in «limiti» non è verificato.');
  const colonne = ['campo', 'norma della Guida', 'controlli attivi', 'limiti (non verificato)', 'celle controllate', 'rilievi trovati'];
  ws.addRow(colonne);
  for (const x of righe) {
    const r = ws.addRow([]);
    [x.campo, x.norma, x.controlli, x.limiti].forEach((v, i) => scriviTesto(r.getCell(i + 1), v));
    r.getCell(5).value = x.celleControllate;
    r.getCell(6).value = x.rilievi;
  }
  ws.getRow(3).font = { bold: true };
  ws.views = [{ state: 'frozen', ySplit: 3 }];
  ws.getColumn(1).width = 22; ws.getColumn(2).width = 60; ws.getColumn(3).width = 36; ws.getColumn(4).width = 60;
  ws.getColumn(5).width = 16; ws.getColumn(6).width = 16;
}

/** Il foglio «Previsione»: una sezione per foglio, poi per tipo di entità, con le voci (tra «», per vedere gli spazi ai bordi). */
export function scriviPrevisione(wb: ExcelJS.Workbook, previsioni: { nomeFoglio: string; previsione: Previsione }[]): void {
  const ws = wb.addWorksheet(FOGLIO_PREVISIONE);
  const data = previsioni[0]?.previsione.data ?? '';
  const r1 = ws.addRow([]);
  scriviTesto(r1.getCell(1), `Previsione rispetto al portale del ${data}: non è una garanzia sull’esito dell’import.`);
  r1.getCell(1).font = { bold: true };
  for (const { nomeFoglio, previsione: p } of previsioni) {
    ws.addRow([]);
    const t = ws.addRow([]);
    scriviTesto(t.getCell(1), `Foglio «${nomeFoglio}» · archivio nel portale: ${p.archivio ?? 'non riconosciuto'}`);
    t.getCell(1).font = { bold: true };
    const s = p.schede;
    const sc = ws.addRow([]);
    scriviTesto(sc.getCell(1), `Schede: ${s.totale}` + (s.giaPresenti === null ? '' : `, già nel portale ${s.giaPresenti}, nuove ${s.nuove}`) + `, senza chiave ${s.senzaChiave}`);
    for (const a of p.avvisi) scriviTesto(ws.addRow([]).getCell(1), a);
    ws.addRow(['tipo', 'attendibilità', 'distinte', 'identiche', 'uguali a meno di', 'simili', 'nuove (almeno)', 'nota']);
    ws.lastRow!.font = { bold: true };
    for (const e of p.entita) {
      const r = ws.addRow([]);
      scriviTesto(r.getCell(1), e.tipo);
      scriviTesto(r.getCell(2), e.attendibilita.livello);
      r.getCell(3).value = e.distinte;
      r.getCell(4).value = e.classi.identico;
      r.getCell(5).value = e.classi['uguale-a-meno-di'];
      r.getCell(6).value = e.classi.simile;
      r.getCell(7).value = e.classi.nuovo;
      scriviTesto(r.getCell(8), e.attendibilita.nota);
    }
    const elenchi: [string, keyof Pick<Previsione['entita'][number], 'nuove' | 'simili' | 'rischioDoppione' | 'ugualiAMenoDi' | 'ambigue'>][] = [
      ['nuova', 'nuove'], ['uguale a meno di maiuscole, punteggiatura o ordine', 'ugualiAMenoDi'], ['simile a una esistente', 'simili'], ['rischio doppione (la forma pulita non c’è nel portale)', 'rischioDoppione'], ['ambigua', 'ambigue'],
    ];
    const intest = ws.addRow(['tipo', 'esito', 'voce', 'schede', 'trovata nel portale']);
    intest.font = { bold: true };
    for (const e of p.entita) {
      for (const [etichetta, chiave] of elenchi) {
        for (const v of e[chiave]) {
          const r = ws.addRow([]);
          scriviTesto(r.getCell(1), e.tipo);
          scriviTesto(r.getCell(2), etichetta);
          scriviTesto(r.getCell(3), `«${v.voce}»`);
          r.getCell(4).value = v.schede;
          scriviTesto(r.getCell(5), v.riconciliazione.trovate.map((x) => `«${x.forma}» (${x.schede})`).join('; '));
        }
      }
    }
  }
  ws.getColumn(1).width = 16; ws.getColumn(2).width = 34; ws.getColumn(3).width = 44; ws.getColumn(4).width = 12; ws.getColumn(5).width = 40;
  ws.getColumn(6).width = 10; ws.getColumn(7).width = 10; ws.getColumn(8).width = 60;
}

const ISTRUZIONI = [
  'Che cosa è questo file',
  'È il rapporto di Tabor Limae, con tutti i fogli di lavoro. Il file pronto per Arianna è l’altro, quello «corretto», con un solo foglio. I fogli con i dati sono quelli del tuo file, con le correzioni applicate. Le celle cambiate da una proposta «probabile» sono gialle e hanno una nota con il valore di prima.',
  '',
  'Foglio «Decisioni»',
  'Una riga per ogni caso diverso di ogni foglio, valida per tutte le celle uguali di quel foglio (colonna «foglio»). La colonna «predefinito» dice che cosa è successo: «applicata» (la proposta è già nel file), «non applicata» (c’è una proposta ma il valore resta com’era), «da decidere» (il tool segnala senza proporre: il valore resta com’era), «decisa» (una scelta già presa da te).',
  `Per cambiare: scrivi nella colonna «scelta» «${SCELTA_APPLICA}» (usa la proposta), «${SCELTA_MANTIENI}» (tieni la forma originale) oppure la forma che vuoi. Poi trascina questo file, insieme al file originale, nella zona in alto di Tabor Limae: la revisione riprende dalle tue scelte. Il nome del file deve finire con «.rapporto.xlsx» o «.bozza.xlsx».`,
  'Per far valere una scelta in tutti i fogli del file, lascia vuota la colonna «foglio». Per una scelta su un solo fascicolo, aggiungi una riga con il «foglio», la «riga» del foglio dei dati (la prima riga è l’intestazione), il «campo», la «forma originale» che la cella contiene oggi e la «scelta»: vale solo se la cella contiene ancora quella forma.',
  '',
  'Foglio «Località»',
  'Tutti i luoghi citati, una volta sola, con latitudine e longitudine. «in anagrafe» = riconosciuto. «da aggiungere» = non riconosciuto: verificalo e metti «verificato» (con le coordinate) oppure «cancella». Le coordinate vengono dall’anagrafe dei luoghi (Wikidata), non da Google.',
  '',
  'Foglio «Da segnalare all’invio»',
  'Compare solo se in un foglio due o più fascicoli hanno la stessa segnatura. Verificare se la segnatura è completa. Arianna accetta segnature ripetute, ma è meglio che ogni fascicolo sia riconoscibile: se non si può completare, segnalarlo all’invio del file. Lo strumento non modifica mai la segnatura.',
  '',
  'Foglio «Copertura»',
  'Per ogni campo: la norma della Guida, i controlli attivi, ciò che NON si verifica, quante celle sono state controllate e quanti rilievi sono stati trovati. Serve a non leggere «nessun rilievo» come «tutto a posto».',
  '',
  'Foglio «Riepilogo»',
  'I numeri dell’elaborazione e le scelte sostituite dall’anagrafe.',
  '',
  'Che cosa non fa',
  'Non cancella mai un valore da solo. Non unisce le decisioni di più persone: ognuno lavora sul proprio foglio e la verifica avviene al momento dell’importazione in Arianna.',
];

export function scriviIstruzioni(wb: ExcelJS.Workbook): void {
  const ws = wb.addWorksheet(FOGLIO_ISTRUZIONI);
  ISTRUZIONI.forEach((t, i) => {
    const c = ws.getCell(i + 1, 1);
    scriviTesto(c, t);
    c.alignment = { wrapText: true, vertical: 'top' };
    if (t !== '' && ISTRUZIONI[i + 1] !== undefined && ISTRUZIONI[i + 1] !== '' && (i === 0 || ISTRUZIONI[i - 1] === '')) c.font = { bold: true };
  });
  ws.getColumn(1).width = 110;
}
