// La pagina: tutto in locale, nessuna chiamata di rete. I dati dell'utente entrano nel DOM solo con textContent.
import { SCELTE_ARCHIVIO_VUOTE, type Correzione, type ScelteArchivio, type Segnalibro } from '../core/decisioni';
import type { LuogoDecisoManuale } from '../core/localita';
import { campiSenzaControlli } from '../core/copertura';
import { caricaRegole } from '../core/regole';
import { leggiDecisioniXlsx } from '../io/decisioni-xlsx';
import { el } from './dom';
import { Testo, plurale, t, unisci } from '../i18n/testo';
import { messaggio as messaggioControllo } from '../i18n/messaggi';
import { alCambioLingua, imposta, impostaLingua, leggiLinguaSalvata, lingua } from '../i18n/lingua';
import logoUrl from './assets/logo.png';
import inqUrl from './assets/inquisitionet.png';
import inqBiancoUrl from './assets/inquisitionet-bianco.png';
import { avviaTema, impostaTema, temaCorrente } from './tema';
import { costruisciRevisione } from './revisione';
import { nomeRegola } from './nomi-regole';
import { conDecisioni } from './regole-incorporate';
import type { PrevisioneEntita } from '../core/previsione';
import { ErroreUtente, type AllineaScelte, type Elaboratore, type EsitoElaborazione, type Modalita, type VoceRiepilogo } from './tipi-ui';

const ERRORE_ESTENSIONE =
  t('Il file deve essere un .xlsx (Excel moderno). Se hai un .xls o un .csv, aprilo in Excel e salvalo come «Cartella di lavoro di Excel (.xlsx)».');

function scarica(contenuto: BlobPart, tipo: string, nome: string): void {
  const url = URL.createObjectURL(new Blob([contenuto], { type: tipo }));
  const a = el('a', { href: url, download: nome });
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const XLSX_TIPO = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function etichettaCertezze(c: Record<string, number>): Testo {
  return unisci(Object.entries(c).map(([k, n]) => t('{0} {1}', t(k), n)), ', ');
}

/** L'interruttore di lingua: solo l'interfaccia cambia, i file scaricati restano in italiano. */
function interruttoreLingua(radice: HTMLElement): HTMLElement {
  const gruppo = el('div', { class: 'lingua', role: 'group', 'aria-label': t('Lingua dell’interfaccia') });
  const bottoni = (['it', 'en'] as const).map((l) => {
    const b = el('button', { type: 'button', lang: l, title: l === 'it' ? 'Italiano' : 'English' }, l.toUpperCase());
    b.addEventListener('click', () => { impostaLingua(l, radice); aggiorna(); });
    return [l, b] as const;
  });
  const aggiorna = () => { for (const [l, b] of bottoni) b.setAttribute('aria-pressed', String(l === lingua())); };
  aggiorna();
  gruppo.append(...bottoni.map(([, b]) => b));
  return gruppo;
}

/** L'etichetta «Solo sul tuo computer», con il lucchetto. */
function localeChip(): HTMLElement {
  const chip = el('span', { class: 'locale' });
  chip.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg><span class="testo-locale"></span>';
  const testo = chip.querySelector('.testo-locale') as HTMLElement;
  const aggiorna = () => {
    testo.textContent = t('Solo sul tuo computer').rendi(lingua());
    chip.title = t('Controlla e normalizza i fogli Tab del catalogo. Tutto avviene in questa pagina, sul tuo computer: nessun dato viene inviato altrove.').rendi(lingua());
  };
  alCambioLingua(aggiorna);
  aggiorna();
  return chip;
}

/** L'interruttore del tema: chiaro o notturno. Il tema scelto resta nella memoria del browser. */
function interruttoreTema(): HTMLElement {
  const b = el('button', { type: 'button', class: 'tema' });
  const aggiorna = () => {
    const notturno = temaCorrente() === 'notturno';
    b.innerHTML = notturno
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>';
    const azione = notturno ? t('Passa al tema chiaro') : t('Passa alla modalità notturna');
    b.setAttribute('aria-label', azione.rendi(lingua()));
    b.title = azione.rendi(lingua());
  };
  b.addEventListener('click', () => { impostaTema(temaCorrente() === 'notturno' ? 'chiaro' : 'notturno', true); aggiorna(); });
  alCambioLingua(aggiorna);
  aggiorna();
  return b;
}

function tabellaRiepilogo(voci: VoceRiepilogo[], didascalia: Testo | string): HTMLElement {
  if (voci.length === 0) return el('p', {}, t('{0}: nessun intervento.', didascalia));
  const corpo = el('tbody');
  for (const v of voci) {
    corpo.append(el('tr', {}, el('th', { scope: 'row', title: v.regola }, nomeRegola(v.regola)), el('td', { class: 'num' }, String(v.conteggio)), el('td', {}, etichettaCertezze(v.certezze))));
  }
  return el(
    'table',
    {},
    el('caption', {}, didascalia),
    el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, t('Controllo')), el('th', { scope: 'col', class: 'num' }, t('Esiti')), el('th', { scope: 'col' }, t('Certezza')))),
    corpo,
  );
}

const NOME_TIPO: Record<PrevisioneEntita['tipo'], string> = {
  persona: 'persone', luogo: 'luoghi', organizzazione: 'organizzazioni', soggettario: 'soggettario', evento: 'eventi',
};
const NOME_LIVELLO = { verificata: 'verificata', plausibile: 'plausibile', 'non-verificata': 'non verificata' } as const;
const MAX_VOCI_ELENCO = 50;

/** La previsione d'impatto: per foglio, una tabella per tipo di entità col livello di attendibilità, e le voci da guardare. */
function costruisciPrevisione(e: EsitoElaborazione): HTMLElement {
  const sez = el('section', { class: 'previsione', 'data-ruolo': 'previsione' }, el('h3', {}, t('Previsione d’impatto')));
  if (!e.previsione) {
    const m = e.previsioneNonDisponibile;
    sez.append(el('p', { class: 'discreto' }, m?.motivo === 'errore'
      ? t('Il riferimento del portale non si legge ({0}): la previsione non è disponibile, il resto dell’analisi è completo.', m.dettaglio)
      : t('Questa versione non contiene il riferimento del portale: la previsione non è disponibile, il resto dell’analisi è completo.')));
    return sez;
  }
  sez.append(el('p', { class: 'avviso' }, t('Previsione rispetto al portale del {0}: non è una garanzia sull’esito dell’import.', e.previsione[0]?.previsione.data ?? '')));
  for (const { nomeFoglio, previsione: p } of e.previsione) {
    const s = el('div', { class: 'foglio' }, el('h4', {}, t('Foglio «{0}»', nomeFoglio)));
    s.append(el('p', {}, p.archivio === null
      ? t('Archivio non riconosciuto nel portale: non si può dire quali schede ci sono già. Schede nel file: {0}.', p.schede.totale)
      : p.schede.giaPresenti === null
        ? t('Archivio nel portale: {0}. Schede nel file: {1}; non si può dire quali ci sono già.', p.archivio, p.schede.totale)
        : t('Archivio nel portale: {0}. Schede nel file: {1}, già presenti {2}, nuove {3}.', p.archivio, p.schede.totale, p.schede.giaPresenti, p.schede.nuove ?? 0)));
    if (p.schede.senzaChiave > 0) s.append(el('p', { class: 'discreto' }, t('Schede senza busta e fascicolo riconoscibili nella segnatura: {0}.', p.schede.senzaChiave)));
    // l'avviso «archivio non riconosciuto» è già nella riga sopra; gli altri si mostrano com'è
    if (p.archivio !== null) for (const a of p.avvisi) s.append(el('p', { class: 'discreto' }, messaggioControllo(a)));
    const corpo = el('tbody');
    for (const x of p.entita) {
      if (x.distinte === 0) continue;
      corpo.append(el('tr', {},
        el('th', { scope: 'row' }, t(NOME_TIPO[x.tipo])),
        el('td', { title: x.attendibilita.nota }, t(NOME_LIVELLO[x.attendibilita.livello])),
        el('td', { class: 'num' }, String(x.distinte)),
        el('td', { class: 'num' }, String(x.classi.identico)),
        el('td', { class: 'num' }, String(x.classi['uguale-a-meno-di'])),
        el('td', { class: 'num' }, String(x.classi.simile)),
        el('td', { class: 'num' }, String(x.classi.nuovo))));
    }
    s.append(el('p', { class: 'discreto' }, t('«Nuove» è un minimo: le voci «uguali a meno di» e «simili» potrebbero diventare entità nuove all’import.')));
    s.append(el('div', { class: 'scorri' }, el('table', {},
      el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, t('Tipo')), el('th', { scope: 'col' }, t('Attendibilità')), el('th', { scope: 'col', class: 'num' }, t('Distinte')),
        el('th', { scope: 'col', class: 'num' }, t('Identiche')), el('th', { scope: 'col', class: 'num' }, t('Uguali a meno di')), el('th', { scope: 'col', class: 'num' }, t('Simili')), el('th', { scope: 'col', class: 'num' }, t('Nuove (almeno)')))),
      corpo)));
    const elenchi: [string, 'nuove' | 'simili' | 'rischioDoppione' | 'ugualiAMenoDi' | 'ambigue'][] = [
      ['Voci nuove', 'nuove'], ['Voci uguali a una del portale a meno di maiuscole, punteggiatura o ordine', 'ugualiAMenoDi'], ['Voci simili a una già nel portale', 'simili'], ['Rischio di doppione: la forma pulita non è nel portale', 'rischioDoppione'], ['Voci ambigue', 'ambigue'],
    ];
    const dettagli = el('details', { class: 'elenchi-previsione' }, el('summary', {}, t('Elenco delle voci da guardare')));
    let alcuna = false;
    for (const [titolo, chiave] of elenchi) {
      for (const x of p.entita) {
        if (x[chiave].length === 0) continue;
        alcuna = true;
        const ul = el('ul', {});
        for (const v of x[chiave].slice(0, MAX_VOCI_ELENCO)) {
          // tra virgolette, perché gli spazi ai bordi si vedano
          const trovate = v.riconciliazione.trovate.map((f) => `«${f.forma}»`).join(', ');
          ul.append(el('li', {}, `«${v.voce}»`, trovate ? ` → ${trovate}` : ''));
        }
        dettagli.append(el('h5', {}, t('{0}: {1} ({2})', t(titolo), t(NOME_TIPO[x.tipo]), x[chiave].length)), ul);
        if (x[chiave].length > MAX_VOCI_ELENCO) dettagli.append(el('p', { class: 'discreto' }, t('Mostrate le prime {0}; l’elenco completo è nel foglio «Previsione» del file scaricato.', MAX_VOCI_ELENCO)));
      }
    }
    if (alcuna) s.append(dettagli);
    sez.append(s);
  }
  return sez;
}

function costruisciAnteprima(e: EsitoElaborazione): HTMLElement {
  const verifica = e.modalita === 'verifica';
  const radice = el('section', { 'data-ruolo': 'anteprima', 'aria-labelledby': 'titolo-anteprima' });
  radice.append(el('h2', { id: 'titolo-anteprima' }, t('Anteprima')));
  radice.append(el('p', {}, el('strong', {}, t('File: ')), e.nomeFile));
  radice.append(
    el(
      'p',
      { class: verifica ? 'avviso' : 'ok' },
      verifica
        ? t('Solo controllo: il file non cambia. Il rapporto elenca ciò che verrebbe applicato ({0}, più le proposte probabili) e i casi da decidere.', plurale(e.applicati, 'correzione sicura', 'correzioni sicure'))
        : t('Il file corretto contiene {0} e {1} (casi distinti). Conferma o ribalta le proposte probabili nella Revisione, qui sopra.', plurale(e.applicati, 'correzione sicura', 'correzioni sicure'), plurale(e.sintesi.casiApplicati, 'proposta probabile', 'proposte probabili')),
    ),
  );
  for (const f of e.fogli) {
    const s = el('section', { class: 'foglio' });
    s.append(el('h3', {}, t('Foglio «{0}»', f.nomeFoglio)));
    s.append(
      el(
        'dl',
        {},
        el('dt', {}, t('Generazione riconosciuta')), el('dd', {}, f.generazione),
        el('dt', {}, t('Righe lette')), el('dd', {}, String(f.righe)),
        el('dt', {}, t('Colonne')), el('dd', {}, t('{0}, {1}', plurale(f.colonneModello, 'campo del modello', 'campi del modello'), plurale(f.colonneNonMappate, 'colonna non mappata', 'colonne non mappate'))),
      ),
    );
    if (f.avvisi.length > 0) {
      const ul = el('ul', { class: 'avvisi' });
      for (const a of f.avvisi) ul.append(el('li', {}, messaggioControllo(a)));
      s.append(el('h4', {}, t('Avvisi ({0})', f.avvisi.length)), ul);
    } else {
      s.append(el('p', {}, t('Nessun avviso.')));
    }
    radice.append(s);
  }
  radice.append(tabellaRiepilogo(e.riepilogo, t('Che cosa è stato controllato (tutti i fogli)')));
  radice.append(
    el(
      'p',
      {},
      el('strong', {}, t('Luoghi: ')),
      t('{0} nel foglio «Località», {1} (da aggiungere, verificare o cancellare){2}', plurale(e.sintesi.luoghi, 'luogo distinto', 'luoghi distinti'), e.sintesi.luoghiDaAggiungere === 1 ? t('uno non riconosciuto dall’anagrafe') : t('{0} non riconosciuti dall’anagrafe', e.sintesi.luoghiDaAggiungere),
        e.sintesi.luoghiDaVerificare > 0 ? t(', {0} con omonimi da verificare (scelto il più vicino al luogo di produzione)', e.sintesi.luoghiDaVerificare) : ''),
      '.',
    ),
  );
  radice.append(el('p', {}, el('strong', {}, t('Copertura: ')), t('campi senza alcun controllo: {0} (vedi il foglio «Copertura» del file corretto: per ogni campo dice che cosa è verificato e che cosa no)', campiSenzaControlli())));
  radice.append(
    el('p', { class: 'totali' }, el('strong', {}, `${e.applicati}`), e.applicati === 1 ? (verifica ? t(' correzione sicura da applicare · ') : t(' correzione applicata · ')) : (verifica ? t(' correzioni sicure da applicare · ') : t(' correzioni applicate · ')), el('strong', {}, `${e.revisione.casi.length}`), e.revisione.casi.length === 1 ? t(' caso da decidere') : t(' casi da decidere')),
  );
  return radice;
}

/** La riga che dice com'è andata l'analisi e che cosa fare adesso. */
function riassunto(e: EsitoElaborazione): Testo {
  if (e.modalita === 'verifica') {
    const casi = plurale(e.revisione.casi.length, 'caso da decidere', 'casi da decidere');
    return t('Solo controllo: il file non cambia. {0} da applicare, {1}.', plurale(e.applicati, 'correzione sicura', 'correzioni sicure'), casi);
  }
  const applicate = plurale(e.applicati, 'correzione applicata', 'correzioni applicate');
  return e.revisione.casi.length === 0
    ? t('{0}. Nessun caso da decidere: il file è pronto da scaricare.', applicate)
    : t('{0}. Decidi i casi qui sotto, poi scarica il file.', applicate);
}

/** L'avviso sulle colonne che non fanno parte del modello: nel file pulito non ci sono, i valori restano nel rapporto. */
function avvisoColonneFuori(e: EsitoElaborazione): HTMLElement | null {
  const nomi = [...new Set(e.fogli.flatMap((f) => f.nomiNonMappate))];
  if (nomi.length === 0) return null;
  const mostrati = nomi.slice(0, 5).map((n) => `«${n}»`);
  const elenco = nomi.length > 5 ? unisci([...mostrati, t('altre {0}', nomi.length - 5)], ', ') : unisci(mostrati, ', ');
  return el('p', { class: 'avviso', 'data-ruolo': 'colonne-fuori' }, nomi.length === 1
    ? t('Una colonna fuori modello non entra nel file corretto: {0}. I suoi valori restano nel rapporto, foglio «Colonne non mappate».', elenco)
    : t('{0} colonne fuori modello non entrano nel file corretto: {1}. I loro valori restano nel rapporto, foglio «Colonne non mappate».', nomi.length, elenco));
}

/** Per ogni scaricamento, il solo file da costruire. */
const DA_PRODURRE = { bozza: ['rapporto'], rapporto: ['rapporto'], pulito: ['pulito'], evidenziato: ['evidenziato'], localita: [] } as const;

export function avvia(radice: HTMLElement, elaboratore: Elaboratore, allinea: AllineaScelte = async (scelte) => ({ scelte, corrette: [] })): void {
  impostaLingua(leggiLinguaSalvata());
  avviaTema();
  let file: File | null = null;
  let decisioniTesto: string | null = null;
  let manuali: Record<string, LuogoDecisoManuale> = {};
  let corrette: Correzione[] = [];
  let scelte: ScelteArchivio = SCELTE_ARCHIVIO_VUOTE;
  let segnalibro: Segnalibro | null = null;
  let giro = 0;
  let motivoNoFile = t('Scegli prima un file .xlsx da analizzare.');
  let occupato = false;

  const stato = el('div', { id: 'stato', 'aria-live': 'polite', role: 'status' });
  const risultato = el('div', { id: 'risultato' });
  const progresso = el('progress', { max: '1', 'aria-label': t('Avanzamento dell’analisi') });
  progresso.hidden = true;
  const analizza = el('button', { type: 'button', class: 'primario' }, t('Analizza'));

  const mostra = (testo: Testo | string, errore = false, esitoAnalisi = false) => {
    imposta(stato, testo);
    stato.className = errore ? 'errore' : esitoAnalisi ? 'esito' : '';
    stato.setAttribute('role', errore ? 'alert' : 'status');
  };
  // Un cambio di file, modalità o decisioni invalida l'analisi in corso: il suo risultato non deve comparire.
  const svuotaRisultato = () => {
    giro++;
    occupato = false;
    analizza.disabled = false;
    progresso.hidden = true;
    risultato.replaceChildren();
  };

  /* ---- scelta del file ---- */
  // Un file lasciato fuori dalla zona non deve far navigare il browser verso il file.
  for (const ev of ['dragover', 'drop']) window.addEventListener(ev, (e) => e.preventDefault());
  const inputFile = el('input', { type: 'file', id: 'file-tab', 'data-ruolo': 'tab', accept: '.xlsx,.yaml,.yml', multiple: '' });
  const zonaTitolo = el('span', { class: 'zona-titolo' }, t('Scegli un file .xlsx'));
  const zonaAiuto = el('span', { class: 'zona-aiuto' }, t('oppure trascinalo qui. Per riprendere un lavoro, trascina insieme anche la bozza.'));
  const zona = el('label', { class: 'zona', for: 'file-tab' }, zonaTitolo, zonaAiuto, inputFile);
  // con un file scelto la zona si riduce a una riga: il nome del file e «cambia»
  const aggiornaZona = () => {
    zona.classList.toggle('compatta', file !== null);
    if (file) { imposta(zonaTitolo, file.name); imposta(zonaAiuto, t('Cambia file')); }
    else { imposta(zonaTitolo, t('Scegli un file .xlsx')); imposta(zonaAiuto, t('oppure trascinalo qui. Per riprendere un lavoro, trascina insieme anche la bozza.')); }
  };
  let caricamento = 0; // l'ultimo file scelto vince: una bozza lenta di un file precedente non deve sovrascrivere le sue scelte
  const accettaFile = async (elenco: FileList | File[] | null | undefined) => {
    const tutti = [...(elenco ?? [])];
    if (tutti.length === 0) return;
    const mio = ++caricamento;
    svuotaRisultato();
    // un file nuovo riparte da zero: le scelte di un file o di una bozza precedente non lo riguardano
    decisioniTesto = null; manuali = {}; corrette = []; scelte = SCELTE_ARCHIVIO_VUOTE; segnalibro = null;
    caricaRegole(conDecisioni(null));
    const bozze = tutti.filter(èDecisioni);
    const f = tutti.find((x) => !èDecisioni(x));
    if (!f) {
      file = null;
      motivoNoFile = t('Scegli prima un file .xlsx da analizzare.');
      aggiornaZona();
      mostra(t('Manca il file originale: trascina insieme il file Tab e la bozza.'), true);
      return;
    }
    if (!/\.xlsx$/i.test(f.name)) {
      file = null;
      motivoNoFile = ERRORE_ESTENSIONE;
      aggiornaZona();
      mostra(ERRORE_ESTENSIONE, true);
      return;
    }
    file = f;
    aggiornaZona();
    motivoNoFile = t('Scegli prima un file .xlsx da analizzare.');
    let nota: Testo | null = null;
    if (bozze[0]) {
      analizza.disabled = true; // finché la bozza non è letta, un'analisi partirebbe senza le sue scelte
      const errore = await caricaDecisioni(bozze[0]);
      if (mio !== caricamento) return; // nel frattempo è stato scelto un altro file
      analizza.disabled = false;
      if (errore) { mostra(errore, true); return; }
      nota = t('Riprendo dal lavoro salvato in «{0}».', bozze[0].name);
    }
    if (tutti.length > (bozze[0] ? 2 : 1) || bozze.length > 1) {
      mostra(bozze[0]
        ? t('File pronto. Ho usato solo «{0}» e la bozza «{1}»: gli altri file trascinati sono stati ignorati. Premi «Analizza».', f.name, bozze[0].name)
        : t('File pronto. Ho usato solo «{0}»: gli altri file trascinati sono stati ignorati. Una bozza si riconosce dal nome, che finisce con .bozza.xlsx. Premi «Analizza».', f.name));
      return;
    }
    mostra(nota ? t('File pronto. {0} Premi «Analizza».', nota) : t('File pronto. Premi «Analizza».'));
  };
  inputFile.addEventListener('change', () => { void accettaFile(inputFile.files); });
  for (const ev of ['dragenter', 'dragover']) {
    zona.addEventListener(ev, (e) => { e.preventDefault(); zona.classList.add('sopra'); });
  }
  for (const ev of ['dragleave', 'drop']) zona.addEventListener(ev, () => zona.classList.remove('sopra'));
  zona.addEventListener('drop', (e) => {
    e.preventDefault();
    void accettaFile((e as DragEvent).dataTransfer?.files);
  });

  /* ---- modalità: si corregge, a meno che si voglia solo un controllo ---- */
  const soloControllo = el('input', { type: 'checkbox', id: 'solo-controllo' });
  soloControllo.addEventListener('change', () => { svuotaRisultato(); mostra(t('Modalità cambiata: premi «Analizza» per rifare l’analisi.')); });
  const modalita = el('div', { class: 'opzione' }, soloControllo,
    el('label', { for: 'solo-controllo' }, el('strong', {}, t('Solo controllo, senza modificare')), el('span', { class: 'discreto' }, ' ', t('Il file non cambia: ottieni solo l’elenco di ciò che verrebbe corretto.'))));
  const modalitaScelta = (): Modalita => (soloControllo.checked ? 'verifica' : 'correggi');

  /* ---- riprendere da una bozza (o da un decisioni.yaml): si trascina insieme al file ---- */
  const èDecisioni = (f: File) => /\.(bozza|rapporto)\.xlsx$/i.test(f.name) || /\.ya?ml$/i.test(f.name);
  const caricaDecisioni = async (f: File): Promise<Testo | null> => {
    let testo = decisioniTesto;
    let nuoveManuali = manuali;
    let nuoveCorrette = corrette;
    let nuoveScelte = scelte;
    let nuovoSegnalibro = segnalibro;
    const dettaglio: Testo[] = [];
    try {
      if (/\.xlsx$/i.test(f.name)) {
        const lette = await leggiDecisioniXlsx(await f.arrayBuffer());
        if (lette.trovati.decisioni) {
          const r = await allinea(lette.scelte);
          nuoveScelte = r.scelte;
          testo = null;
          nuoveCorrette = r.corrette;
          const conta = (d: Record<string, Record<string, string>>) => Object.values(d).reduce((s, v) => s + Object.keys(v).length, 0);
          const n = conta(r.scelte.comuni) + Object.values(r.scelte.perFoglio).reduce((s, d) => s + conta(d), 0) + Object.values(r.scelte.fascicoli).reduce((s, l) => s + l.length, 0);
          dettaglio.push(plurale(n, 'decisione', 'decisioni'));
        }
        nuovoSegnalibro = lette.segnalibro;
        if (lette.segnalibro) dettaglio.push(t('segnalibro su «{0}»', lette.segnalibro.segnatura));
        if (lette.trovati.localita) nuoveManuali = lette.manuali;
      } else {
        testo = await f.text();
        nuoveManuali = {};
        nuoveCorrette = [];
        nuoveScelte = SCELTE_ARCHIVIO_VUOTE;
        nuovoSegnalibro = null;
      }
      caricaRegole(conDecisioni(testo)); // validazione rigorosa, con lo stesso lettore dell'analisi
    } catch (e) {
      // ogni .yaml trascinato è letto come file di decisioni: il motivo deve nominare il file dell'utente, non «decisioni.yaml»
      const motivo = (e instanceof Error ? e.message : '').replace('«decisioni.yaml»', `«${f.name}»`);
      return t('Il file «{0}» non si può usare come bozza o come file di decisioni. {1}', f.name, new Testo(motivo));
    }
    decisioniTesto = testo;
    manuali = nuoveManuali;
    corrette = nuoveCorrette;
    scelte = nuoveScelte;
    segnalibro = nuovoSegnalibro;
    return null;
  };

  /* ---- analisi ---- */
  analizza.addEventListener('click', async () => {
    if (occupato) return;
    if (!file) { mostra(motivoNoFile, true); return; }
    svuotaRisultato();
    const mio = ++giro;
    occupato = true;
    analizza.disabled = true;
    progresso.hidden = false;
    progresso.removeAttribute('value');
    mostra(t('Analisi in corso…'));
    try {
      const r = await elaboratore(
        file,
        modalitaScelta(),
        (fatto, totale) => { if (mio === giro) { progresso.max = totale; progresso.value = fatto; } },
        conDecisioni(decisioniTesto),
        { manuali, corrette, scelte, segnalibro, produci: [] }, // i file si costruiscono al momento di scaricare
      );
      if (mio !== giro) return;
      risultato.replaceChildren();
      const fileAnalizzato = file;
      const colonneFuori = r.modalita === 'correggi' ? avvisoColonneFuori(r) : null;
      if (colonneFuori) risultato.append(colonneFuori);
      risultato.append(
        costruisciRevisione(r, scelte, {
          scarica: async (nuoveScelte, nuovoSegnalibro, quale) => {
            // il file corretto è sempre in modalità «correggi»: le scelte e il segnalibro viaggiano nel foglio «Decisioni» e «Revisione»;
            // in «solo controllo» il rapporto resta quello del controllo
            const modo: Modalita = quale === 'rapporto' && r.modalita === 'verifica' ? 'verifica' : 'correggi';
            const r2 = await elaboratore(fileAnalizzato, modo, undefined, conDecisioni(decisioniTesto), { manuali, corrette, scelte: nuoveScelte, segnalibro: nuovoSegnalibro, produci: DA_PRODURRE[quale] });
            if (quale === 'bozza') scarica(r2.xlsx, XLSX_TIPO, r2.nomeSuggerito.replace(/\.corretto\.xlsx$/, '.bozza.xlsx'));
            else if (quale === 'evidenziato') scarica(r2.xlsxEvidenziato, XLSX_TIPO, r2.nomeSuggerito.replace(/\.corretto\.xlsx$/, '.evidenziato.xlsx'));
            else if (quale === 'rapporto') scarica(r2.xlsx, XLSX_TIPO, r2.nomeRapporto);
            else if (quale === 'localita') scarica(r2.localitaCsv, 'text/csv;charset=utf-8', r2.nomeLocalita);
            else scarica(r2.xlsxPulito, XLSX_TIPO, r2.nomeSuggerito);
          },
          previsione: async (nuoveScelte) => costruisciPrevisione(
            await elaboratore(fileAnalizzato, r.modalita, undefined, conDecisioni(decisioniTesto), { manuali, corrette, scelte: nuoveScelte, segnalibro, produci: [] })),
        }, costruisciPrevisione(r)),
      );
      // i dettagli dell'analisi (avvisi, conteggi, previsione) stanno dopo la revisione, chiusi; in «solo controllo» restano aperti
      const dettagli = el('details', { class: 'dettagli-analisi' }, el('summary', {}, t('Dettagli dell’analisi')), costruisciAnteprima(r));
      if (r.modalita === 'verifica') dettagli.open = true;
      risultato.append(dettagli);
      mostra(riassunto(r), false, true);
      // dove manca matchMedia o lo scorrimento (alcuni ambienti di prova) la pagina resta com'è
      risultato.querySelector('.revisione')?.scrollIntoView?.({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    } catch (e) {
      if (mio !== giro) return;
      mostra(
        e instanceof ErroreUtente
          ? new Testo(e.message)
          : t('L’analisi non è riuscita per un problema imprevisto. Riprova con il file; se succede ancora, il file potrebbe essere danneggiato.'),
        true,
      );
    } finally {
      if (mio === giro) {
        occupato = false;
        analizza.disabled = false;
        progresso.hidden = true;
      }
    }
  });

  // Il logo riporta alla pagina di prima apertura; con un'analisi in corso o aperta si chiede conferma, perché le scelte non salvate andrebbero perse.
  const tornaAllInizio = () => {
    if (risultato.childElementCount > 0 && !window.confirm(t('Tornare all’inizio? Le scelte non salvate in una bozza andranno perse.').rendi(lingua()))) return;
    caricamento++;
    svuotaRisultato();
    file = null; decisioniTesto = null; manuali = {}; corrette = []; scelte = SCELTE_ARCHIVIO_VUOTE; segnalibro = null;
    caricaRegole(conDecisioni(null));
    inputFile.value = '';
    motivoNoFile = t('Scegli prima un file .xlsx da analizzare.');
    aggiornaZona();
    imposta(stato, '');
    stato.className = '';
    stato.setAttribute('role', 'status');
    window.scrollTo?.({ top: 0 });
  };
  const casa = el('button', { type: 'button', class: 'casa', title: t('Torna all’inizio').rendi(lingua()) },
    el('span', {}, 'Tabor'), el('img', { class: 'logo', src: logoUrl, alt: '' }), el('span', {}, 'Limae'));
  casa.addEventListener('click', tornaAllInizio);
  const nomeApp = el('h1', { class: 'nome' }, casa);
  const inquisitionet = el('div', { class: 'inq' },
    el('img', { class: 'inq-chiaro', src: inqUrl, alt: 'InquisitioNET' }),
    el('img', { class: 'inq-scuro', src: inqBiancoUrl, alt: '', 'aria-hidden': 'true' }));

  radice.replaceChildren(
    el('header', {}, inquisitionet, nomeApp, el('div', { class: 'destra' }, localeChip(), interruttoreLingua(radice), interruttoreTema())),
    el('main', {}, zona, modalita, el('div', { class: 'riga' }, analizza, progresso), stato, risultato),
  );
}
