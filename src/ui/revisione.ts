// La pagina di revisione: i casi da decidere per busta e fascicolo, oppure per tipo di modifica.
// Lo stato (le scelte) resta qui; per salvare o scaricare si chiama `azioni`, che rielabora il file con le scelte.
import type { Caso, FascicoloToccato } from '../core/casi';
import type { ScelteArchivio, Segnalibro } from '../core/decisioni';
import { controllaData } from '../core/controlli/data';
import { el } from './dom';
import { Testo, plurale, t, unisci } from '../i18n/testo';
import { messaggio as messaggioControllo } from '../i18n/messaggi';
import { imposta, lingua } from '../i18n/lingua';
import {
  CAMPO_ARCHIVIO, STATO_VUOTO, chiaveCaso, confronto, conteggi, decidiCaso, decidiFascicolo, decidiTutti, deciso, etichettaCampo, scelteDaRevisione, scelteGiaPrese,
  type Scelta, type StatoRevisione,
} from './revisione-stato';
import { nomeRegola } from './nomi-regole';
import { composizione, esempi as esempiDiRegola, righeTipo, type MemoriaMappa } from './revisione-mappa';
import { chiediConferma } from './revisione-conferma';
import { aggiornaUnita, contatoreEl, costruisciGuscio, creaPercorso, nomePasso } from './revisione-guscio';
import { bustaDaChiave, chiaveBusta, contaPassi, effettoDelGruppo, passiDisponibili, passoDopoIlLavoro, prossimaUnita, serveConferma, statoCaso, type Pagina, type UnitaLavoro } from './revisione-navigazione';
import { paginaBuste, paginaCasiDellaBusta, paginaCasiDelTipo, paginaLuogo, paginaPrevisione, paginaScarico, paginaTipi, panoramica, type Contesto } from './revisione-pagine';
import { FILTRO_INIZIALE, chiaveTipo, decidiSelezione, nomeBusta, decisoIn, elenco, posizione, prossimoDaDecidere, type Filtro, type Raggruppa } from './revisione-vista';
import type { EsitoElaborazione } from './tipi-ui';
import { pulsanteScarica, type VoceMenu } from './menu-scarica';

/** Che cosa si scarica: il file pronto per Arianna, lo stesso con le correzioni in giallo, il rapporto, le località, la bozza per riprendere. */
type FileScaricabile = 'pulito' | 'evidenziato' | 'rapporto' | 'localita' | 'bozza';

interface AzioniRevisione {
  /** Rielabora il file con le scelte e scarica quello richiesto. */
  scarica(scelte: ScelteArchivio, segnalibro: Segnalibro | null, quale: FileScaricabile): Promise<void>;
  /** Rifà la previsione d'impatto con le scelte fatte finora; manca nei test e dove non serve. */
  previsione?(scelte: ScelteArchivio): Promise<HTMLElement>;
}

const CHIAVE_SCORCIATOIE = 'tabor-limae-scorciatoie';
/** L'interruttore delle scorciatoie si ricorda da una pagina all'altra (acceso se non si può leggere). */
const leggiScorciatoie = (): boolean => { try { return localStorage.getItem(CHIAVE_SCORCIATOIE) !== 'no'; } catch { return true; } };
const salvaScorciatoie = (acceso: boolean): void => { try { localStorage.setItem(CHIAVE_SCORCIATOIE, acceso ? 'si' : 'no'); } catch { /* non si può salvare: vale per questa pagina */ } };
const LIMITE_FASCICOLI = 150;
const PAGINA_CASI = 200; // casi disegnati per volta: ogni azione ricostruisce l'elenco, e con migliaia di casi sarebbe lenta

/** La parte iniziale uguale a tutte le segnature (fino a una virgola), che si scrive una volta sola sopra l'elenco. */
function prefissoComune(segnature: string[]): string {
  const parti = segnature.map((x) => x.split(', '));
  const primo = parti[0] ?? [];
  let n = 0;
  while (n < primo.length - 1 && parti.every((p) => p[n] === primo[n] && p.length > n + 1)) n++;
  return primo.slice(0, n).join(', ');
}

const CHIAVE_MODO = 'tabor-limae-revisione-modo';
const leggiModo = (): 'tipi' | 'buste' | null => { try { const m = localStorage.getItem(CHIAVE_MODO); return m === 'tipi' || m === 'buste' ? m : null; } catch { return null; } };
const salvaModo = (m: 'tipi' | 'buste'): void => { try { localStorage.setItem(CHIAVE_MODO, m); } catch { /* non si può salvare */ } };

export function costruisciRevisione(e: EsitoElaborazione, base: ScelteArchivio, azioni: AzioniRevisione, previsione: HTMLElement | null = null): HTMLElement {
  const casi = e.revisione.casi;
  const giaPrese = scelteGiaPrese(base);
  let stato: StatoRevisione = STATO_VUOTO;
  let filtro: Filtro = FILTRO_INIZIALE;
  let raggruppa: Raggruppa = 'busta';
  let foglio = e.revisione.fogli[0]?.nomeFoglio ?? '';
  let corrente: string | null = null; // il caso con il fuoco, o l'ultimo deciso
  const recenti = new Set<string>(); // casi decisi da poco: restano nell'elenco finché non cambia la vista
  const limiti = new Map<string, number>(); // fascicoli mostrati per caso
  let casiMostrati = PAGINA_CASI; // casi dell'elenco disegnati finora
  let segnalibro: (Segnalibro & { busta: string | null }) | null = e.revisione.segnalibro;
  let occupato = false;
  let annulla: StatoRevisione | null = null; // stato prima dell'ultima azione di gruppo
  let annullaFuoco: string | undefined;
  const selezione = new Set<string>(); // casi spuntati, per le azioni di gruppo
  let slotSelezione: HTMLElement = el('div');
  let visibili = new Set<string>(); // casi ora nell'elenco
  let messaggio: Testo | string = '';
  const aperti = new Set<string>(); // casi con i fascicoli aperti
  const radice = el('section', { class: 'revisione', 'aria-labelledby': 'titolo-revisione' });
  // il contenuto si rifà a ogni azione; la regione degli annunci per chi usa un lettore di schermo resta ferma, altrimenti non viene letta
  const contenuto = el('div', { class: 'revisione-contenuto' });
  const annuncio = el('p', { class: 'solo-lettori', role: 'status', 'aria-live': 'polite' });
  radice.append(contenuto, annuncio);
  let ultimoMessaggio: Testo | string = '';
  let livelliAperti = false; // «Che cosa significano…»: resta come l'ha lasciato l'utente
  const memoriaMappa: MemoriaMappa = { esempi: new Set(), coppie: new Map() };
  let messaggioRiparto: Testo | null = null; // l'ultimo «Sei in fondo…», per toglierlo quando non è più vero
  let scorciatoie = leggiScorciatoie(); // tasti singoli (J K N A M): si possono spegnere (WCAG 2.1.4)

  const nessunCaso = casi.length === 0 && giaPrese === 0;
  let pagina: Pagina = { passo: 'panoramica', sotto: null };
  let cambiata = false; // dopo un cambio di pagina il fuoco va al titolo, una volta
  const percorso = creaPercorso(radice, pagina, (p) => { pagina = p; if (p.passo === 'tipi' || p.passo === 'buste') salvaModo(p.passo); cambiata = true; ultimoFuoco = null; selezione.clear(); disegna(); });
  const vai = (p: Pagina) => percorso.apri(p);

  const casiDelFoglio = () => casi.filter((c) => c.foglio === foglio);
  const effettiva = (c: Caso, riga?: number): Scelta | null => (riga !== undefined ? stato.fascicoli[chiaveCaso(c)]?.[riga] : undefined) ?? stato.casi[chiaveCaso(c)] ?? null;

  /* ---- ricostruzione ---- */
  let ultimoFuoco: string | null = null;
  let listaMemo: Caso[] | null = null; // l'elenco si calcola una volta per ridisegno
  const disegna = () => {
    const scroll = window.scrollY;
    if (cambiata) radice.dispatchEvent(new CustomEvent('rev-chiudi-conferme')); // un dialogo aperto non deve sopravvivere a un'altra pagina
    listaMemo = null;
    contenuto.replaceChildren(...corpo());
    window.scrollTo(0, scroll);
    if (ultimoFuoco) radice.querySelector<HTMLElement>(`[data-fuoco="${CSS.escape(ultimoFuoco)}"]`)?.focus({ preventScroll: true });
    if (messaggio !== ultimoMessaggio) {
      ultimoMessaggio = messaggio;
      annuncio.textContent = '';
      if (messaggio !== '') imposta(annuncio, messaggio);
    }
    if (cambiata) {
      cambiata = false;
      radice.querySelector<HTMLElement>('[data-fuoco="titolo-pagina"]')?.focus({ preventScroll: true });
      annuncio.textContent = '';
      imposta(annuncio, t('Pagina: {0}', nomePasso(pagina.passo)));
    }
  };
  /** Nuovo stato e un solo ridisegno; `dopo` porta il messaggio e, se serve, lo stato a cui «Annulla» ritorna. */
  const aggiorna = (nuovo: StatoRevisione, fuoco?: string, dopo?: { messaggio: Testo | string; annulla?: StatoRevisione | null }) => {
    stato = nuovo;
    messaggio = dopo?.messaggio ?? '';
    annulla = dopo?.annulla ?? null;
    annullaFuoco = fuoco;
    ultimoFuoco = fuoco ?? null;
    disegna();
  };
  const bottone = (testo: Testo | string, classe: string, click: () => void, fuoco?: string, attributi: Record<string, string | Testo> = {}) => {
    const b = el('button', { type: 'button', class: classe, ...(fuoco ? { 'data-fuoco': fuoco } : {}), ...attributi }, testo);
    b.addEventListener('click', click);
    return b;
  };

  /* ---- un valore: prima e dopo ---- */
  function valori(c: Caso): HTMLElement {
    const k = confronto(c.prima, c.proposta);
    const blocco = el('div', { class: 'valori' });
    const riga = (etichetta: Testo, ...contenuto: (Node | string | Testo)[]) =>
      blocco.append(el('div', { class: 'et' }, etichetta), el('div', { class: 'val' }, ...contenuto));
    if (k.tipo === 'semplice') {
      riga(t('Valore attuale'), el('span', { class: 'tolta' }, k.prima));
      riga(t('Valore proposto'), el('span', { class: 'aggiunta' }, k.dopo));
    } else if (k.tipo === 'senza-proposta') {
      riga(t('Valore attuale'), k.prima);
      blocco.append(el('div', { class: 'nota' }, t('Nessuna proposta automatica: verificare e, se serve, scrivere la forma corretta.')));
    } else if (k.riordinato) {
      riga(t('Valore attuale'), plurale(k.voci, 'voce', 'voci'));
      riga(t('Valore proposto'), el('strong', {}, t('Le stesse voci, in ordine alfabetico')));
    } else {
      const voci = (xs: string[], classe: string) => xs.length === 0 ? el('span', { class: 'nota' }, t('nessuna')) : el('span', {}, ...xs.flatMap((x) => [el('span', { class: classe }, x), ' ']));
      riga(t('Voci tolte (su {0})', k.voci), voci(k.tolte, 'tolta'));
      riga(t('Voci aggiunte'), voci(k.aggiunte, 'aggiunta'));
    }
    return blocco;
  }

  /* ---- i controlli di una scelta: sul caso, o su un solo fascicolo ---- */
  function controlli(c: Caso, riga?: number): HTMLElement {
    // nella pagina di una busta il caso intero si decide solo per i fascicoli di quella busta
    const ambito = riga === undefined && pagina.passo === 'buste' && pagina.sotto ? filtro.buste : null;
    const inAmbito = (): Scelta | null => {
      const k = chiaveCaso(c);
      const scelte = c.fascicoli.filter((x) => ambito!.has(x.busta)).map((x) => stato.fascicoli[k]?.[x.riga] ?? stato.casi[k] ?? null);
      const prima = scelte[0];
      return prima && scelte.every((x) => x !== null && JSON.stringify(x) === JSON.stringify(prima)) ? prima : null;
    };
    const sc = ambito ? inAmbito() : effettiva(c, riga);
    const mio = ambito ? inAmbito() : riga !== undefined ? stato.fascicoli[chiaveCaso(c)]?.[riga] : stato.casi[chiaveCaso(c)];
    const id = `${chiaveCaso(c)}|${riga ?? '*'}`;
    const applica = (s: Scelta | null) => { if (c.campo !== CAMPO_ARCHIVIO) { recenti.add(chiaveCaso(c)); corrente = chiaveCaso(c); ricordaBusta(c); } aggiorna(ambito ? decidiSelezione(stato, [c], s, ambito).stato : riga !== undefined ? decidiFascicolo(stato, c, riga, s) : decidiCaso(stato, c, s), id + (s ? `|${s.tipo}` : '|annulla')); };
    // su un tipo di identità, decidere il caso intero tocca più fascicoli che potrebbero essere persone diverse: prima si conferma
    const conferma = (scelta: Scelta, fuoco: string, fai: () => void, rinuncia: () => void = () => undefined) => {
      if (scelta.tipo === 'mantieni' || riga !== undefined || c.campo === CAMPO_ARCHIVIO || !serveConferma(c) || effettoDelGruppo([c], filtro.buste).fascicoli < 2) { fai(); return; }
      void chiediConferma(radice, { casi: [c], buste: filtro.buste, verbo: 'accetta', tornaFuoco: fuoco, ...(scelta.tipo === 'testo' ? { scritta: scelta.testo.trim() } : {}) }).then((r) => {
        if (r === 'tutti') { fai(); return; }
        rinuncia();
        if (r === 'uno-per-uno') { aperti.add(chiaveCaso(c)); vaiA(chiaveCaso(c)); }
      });
    };
    const gruppo = el('div', { class: 'scelta', role: 'group', 'aria-label': t('Scelta') });
    const voce = (tipo: Scelta['tipo'], testo: Testo, attiva: boolean, disabilitata = false) => {
      const b = bottone(testo, `voce-scelta${attiva ? ' on' : ''}`, () => { if (attiva) { applica(null); return; } const nuova: Scelta = tipo === 'accetta' ? { tipo } : { tipo: 'mantieni' }; conferma(nuova, `${id}|${tipo}`, () => applica(nuova)); }, `${id}|${tipo}`, { 'aria-pressed': String(attiva) });
      if (disabilitata) { b.disabled = true; b.title = t('Nessuna proposta automatica: scrivi la forma corretta o mantieni il valore.').rendi(lingua()); }
      return b;
    };
    gruppo.append(
      voce('accetta', c.proposta === null ? t('Accetta') : t('Accetta la proposta'), mio?.tipo === 'accetta', c.proposta === null),
      voce('mantieni', t('Mantieni il valore'), mio?.tipo === 'mantieni'),
    );
    const campo = el('input', { type: 'text', class: 'scritta', placeholder: t('Scrivi la forma corretta'), 'aria-label': t('Forma corretta'), 'data-fuoco': `${id}|campo`, value: mio?.tipo === 'testo' ? mio.testo : '' });
    gruppo.append(campo);
    const stat = el('span', { class: `stato ${sc ? 'fatto' : c.applicata ? 'nelfile' : 'aperto'}` },
      sc ? { accetta: t('proposta accettata'), mantieni: t('valore mantenuto'), testo: t('forma scritta') }[sc.tipo] : c.applicata ? t('proposta già nel file') : t('da decidere'));
    // Il testo scritto si registra senza ridisegnare la pagina: il clic che lo ha fatto «uscire» dal campo
    // (su «Accetta», su «Scarica»…) deve arrivare al pulsante, che un ridisegno avrebbe già sostituito.
    const registra = (scelta: Scelta | null) => {
      stato = ambito ? decidiSelezione(stato, [c], scelta, ambito).stato : riga !== undefined ? decidiFascicolo(stato, c, riga, scelta) : decidiCaso(stato, c, scelta);
      messaggio = '';
      annulla = null;
      listaMemo = null;
      const ora = ambito ? inAmbito() : effettiva(c, riga);
      stat.className = `stato ${ora ? 'fatto' : c.applicata ? 'nelfile' : 'aperto'}`;
      imposta(stat, ora ? { accetta: t('proposta accettata'), mantieni: t('valore mantenuto'), testo: t('forma scritta') }[ora.tipo] : c.applicata ? t('proposta già nel file') : t('da decidere'));
      radice.querySelector('.rev-contatore')?.replaceWith(contatoreEl(contaPassi(casi, foglio, stato), giaPrese));
      aggiornaLavoroSulPosto();
      radice.querySelector('.messaggio')?.replaceChildren();
    };
    // in un campo data il testo scritto si controlla come ogni data: se non lo è, si avvisa (la scelta resta libera)
    const avvisoData = el('p', { class: 'nota avviso-data', hidden: '' }, t('Non sembra una data nella forma della Guida: controlla prima di scaricare.'));
    const èData = c.campo === 'estremoRemoto' || c.campo === 'estremoRecente';
    const controllaScritta = () => { avvisoData.hidden = !(èData && campo.value.trim() !== '' && controllaData(campo.value, c.campo as 'estremoRemoto' | 'estremoRecente').esiti.some((x) => x.certezza === 'dubbia')); };
    controllaScritta();
    campo.addEventListener('input', controllaScritta);
    campo.addEventListener('change', () => {
      controllaScritta();
      const scelta: Scelta | null = campo.value.trim() === '' ? null : { tipo: 'testo', testo: campo.value };
      if (scelta === null) { registra(null); return; }
      conferma(scelta, `${id}|campo`, () => registra(scelta), () => { campo.value = mio?.tipo === 'testo' ? mio.testo : ''; });
    });
    return el('div', { class: 'azione' }, gruppo, stat, èData ? avvisoData : null);
  }

  /* ---- intestazione e riepilogo ---- */
  function riepilogo(): HTMLElement {
    const k = conteggi(casiDelFoglio(), stato, 0); // il foglio aperto; le scelte riprese dalla bozza stanno a parte nel contatore
    const f = e.revisione.fogli.find((x) => x.nomeFoglio === foglio);
    const applicati = e.fogli.find((x) => x.nomeFoglio === foglio)?.applicati ?? e.applicati; // quelle del foglio aperto
    return el(
      'div',
      { class: 'riepilogo' },
      el('div', { class: 'principale' }, el('span', { class: 'n' }, String(k.restano)), el('span', { class: 't' }, k.restano === k.totale ? (k.restano === 1 ? t(' caso da decidere') : t(' casi da decidere')) : (k.restano === 1 ? t(' caso da decidere su {0}', k.totale) : t(' casi da decidere su {0}', k.totale)))),
      el('div', {}, el('span', { class: 'n' }, String(k.fascicoliDaRivedere)), el('span', { class: 't' }, k.fascicoliDaRivedere === 1 ? t(' fascicolo con almeno un caso da rivedere') : t(' fascicoli con almeno un caso da rivedere'))),
      el('div', {}, el('span', { class: 'n' }, String(applicati)), el('span', { class: 't' }, e.modalita === 'verifica'
        ? (applicati === 1 ? t(' correzione sicura da applicare (l’elenco è nel rapporto)') : t(' correzioni sicure da applicare (l’elenco è nel rapporto)'))
        : (applicati === 1 ? t(' correzione sicura già nel file (l’elenco è nel rapporto)') : t(' correzioni sicure già nel file (l’elenco è nel rapporto)')))),
      f ? el('div', {}, el('span', { class: 'n' }, String(f.fascicoli)), el('span', { class: 't' }, (f.fascicoli === 1 ? t(' fascicolo nel foglio «{0}»', f.nomeFoglio) : t(' fascicoli nel foglio «{0}»', f.nomeFoglio)))) : null,
    );
  }

  /* ---- decisione sul luogo di conservazione: una per archivio ---- */
  function luogoConservazione(): HTMLElement | null {
    const cc = casiDelFoglio().filter((c) => c.campo === CAMPO_ARCHIVIO);
    if (cc.length === 0) return null;
    const box = el('div', { class: 'archivio' }, el('p', { class: 'nota' }, t('Vale per tutto il foglio: la Guida prescrive la città, non il nome dell’istituto.')));
    for (const c of cc) {
      box.append(
        el('p', {}, t('In {0} il campo contiene «{1}»{2}', plurale(c.fascicoli.length, 'fascicolo', 'fascicoli'), c.prima, c.proposta ? t('; proposta: «{0}».', c.proposta) : '.')),
        controlli(c),
      );
    }
    return box;
  }

  /* ---- elenco unico dei casi ---- */
  const ordineBuste = () => e.revisione.fogli.find((x) => x.nomeFoglio === foglio)?.buste.map((b) => b.busta) ?? [];
  /** I casi dell'elenco: quelli decisi da poco restano visibili finché non cambia la vista, così si vede (e si corregge) ciò che si è appena fatto. */
  /** Con un tipo scelto i casi stanno nelle voci dei tipi: l'ordine è per tipo, qualunque sia «Raggruppa per» (che si ritrova togliendo il tipo). */
  const raggruppaOra = (): Raggruppa => (filtro.tipi.size > 0 ? 'tipo' : raggruppa);
  const lista = (): Caso[] => (listaMemo ??= (() => {
    const l = elenco(casi, foglio, { ...filtro, stato: 'tutti' }, stato, ordineBuste(), raggruppaOra(), recenti);
    return filtro.stato === 'tutti' ? l : l.filter((c) => !decisoIn(c, stato, filtro.buste) || recenti.has(chiaveCaso(c)));
  })());
  const cambiaVista = (f: Filtro, r: Raggruppa = raggruppa, fuoco?: string) => { filtro = f; raggruppa = r; recenti.clear(); casiMostrati = PAGINA_CASI; aggiorna(stato, fuoco); };
  const bustaInCon = (indice: Map<string | null, number>) => (c: Caso): string | null => {
    const dentro = filtro.buste.size === 0 ? c.fascicoli : c.fascicoli.filter((x) => filtro.buste.has(x.busta));
    return [...dentro].sort((a, b) => (indice.get(a.busta) ?? 1e9) - (indice.get(b.busta) ?? 1e9) || a.riga - b.riga)[0]?.busta ?? null;
  };

  function rigaFascicolo(f: FascicoloToccato, c: Caso, prefisso: string): HTMLElement {
    const segnato = segnalibro?.foglio === foglio && segnalibro.riga === f.riga;
    const testa = el('div', { class: 'testa' },
      el('span', { class: 'segnatura', title: f.segnatura }, prefisso && f.segnatura.startsWith(prefisso) ? f.segnatura.slice(prefisso.length).replace(/^,\s*/, '') : f.segnatura),
      el('span', { class: 'riga-n' }, t('riga {0}', String(f.riga))),
      bottone(segnato ? t('Segnalibro inserito') : t('Segnalibro'), `segnalibro${segnato ? ' on' : ''}`, () => {
        segnalibro = { foglio, riga: f.riga, segnatura: f.segnatura, busta: f.busta };
        aggiorna(stato, `sl|${f.riga}`, { messaggio: t('Segnalibro inserito. Con «Salva bozza» finisce nel file: riaprendolo la revisione riprende da qui.') });
      }, `sl|${f.riga}`, { 'aria-pressed': String(segnato), title: t('Segna il punto a cui sei arrivato: la bozza lo ricorda e ti riporta qui') }));
    return el('div', { class: `riga-fascicolo${segnato ? ' segnato' : ''}`, 'data-riga': String(f.riga) }, testa, controlli(c, f.riga));
  }

  /** Un caso: il valore, la scelta per tutti i fascicoli, e a richiesta (costruiti solo all'apertura) i fascicoli uno per uno. */
  function cartaCaso(c: Caso): HTMLElement {
    const k = chiaveCaso(c);
    const sc = statoCaso(c, stato);
    const dentro = (filtro.buste.size === 0 ? c.fascicoli : c.fascicoli.filter((x) => filtro.buste.has(x.busta))).slice().sort((a, b) => a.riga - b.riga);
    const buste = [...new Set(c.fascicoli.map((x) => x.busta))];
    // raggruppati per busta, la busta di un caso che sta in una sola la dice già l'intestazione del gruppo
    const dove = el('div', { class: 'nota dove' }, plurale(c.fascicoli.length, 'fascicolo', 'fascicoli'),
      ...(raggruppaOra() === 'busta' && buste.length === 1 ? [] : [' · ',
        buste.length <= 4 ? unisci(buste.map(nomeBusta), ', ') : t('{0} e altre {1} buste', unisci(buste.slice(0, 4).map(nomeBusta), ', '), buste.length - 4)]));
    const casella = el('input', { type: 'checkbox', class: 'sel', 'aria-label': t('Seleziona questo caso'), 'data-caso-sel': k });
    casella.checked = selezione.has(k);
    casella.addEventListener('change', () => { if (casella.checked) selezione.add(k); else selezione.delete(k); sincronizzaSelezione(); });
    const corpoCaso = el('div', { class: 'caso', tabindex: '-1', 'data-caso': k },
      el('label', { class: 'sel-etichetta' }, casella),
      el('div', { class: 'cm' }, el('strong', {}, etichettaCampo(c.campo)), el('span', { class: 'nota' }, messaggioControllo(c.messaggio)), dove,
        ...(sc.tipo === 'in-parte' ? [el('span', { class: 'stato in-parte' }, t('in parte ({0} di {1})', sc.fatti, sc.di))] : [])),
      valori(c), controlli(c));
    const dettagli = el('details', { class: 'per-fascicolo' }, el('summary', {}, t('Scelte per fascicolo ({0})', dentro.length)));
    let riempito = false;
    const riempi = () => {
      if (riempito) return;
      riempito = true;
      const prefisso = dentro.length >= 2 ? prefissoComune(dentro.map((x) => x.segnatura)) : '';
      if (prefisso) dettagli.append(el('p', { class: 'nota prefisso' }, prefisso));
      const limite = limiti.get(k) ?? LIMITE_FASCICOLI;
      for (const f of dentro.slice(0, limite)) dettagli.append(rigaFascicolo(f, c, prefisso));
      if (dentro.length > limite) {
        dettagli.append(bottone(dentro.length - limite === 1 ? t('Mostra l’altro fascicolo') : t('Mostra gli altri {0} fascicoli', dentro.length - limite), '', () => { limiti.set(k, dentro.length); aperti.add(k); aggiorna(stato); }));
      }
    };
    if (aperti.has(k)) { dettagli.setAttribute('open', ''); riempi(); }
    dettagli.addEventListener('toggle', () => { if (dettagli.open) { aperti.add(k); riempi(); } else aperti.delete(k); });
    return el('article', { class: 'carta-caso' }, corpoCaso, dettagli);
  }

  /** Applica una scelta ai casi dati (di norma i selezionati o un gruppo): una sola istantanea per l'Annulla e un solo ridisegno. */
  function applicaAGruppo(selezionati: Caso[], scelta: Scelta | null, fuoco: string, giaDecisi = 0) {
    const prima = stato;
    const r = decidiSelezione(stato, selezionati, scelta, filtro.buste);
    for (const c of selezionati) recenti.add(chiaveCaso(c));
    const agg = plurale(r.cambiati, scelta === null ? 'caso senza scelta' : 'caso aggiornato', scelta === null ? 'casi senza scelta' : 'casi aggiornati');
    const frasi: Testo[] = [r.saltati > 0 ? t('{0}; {1} senza proposta, non toccati.', agg, r.saltati) : t('{0}.', agg)];
    if (r.fuori > 0) frasi.push(t('{0}, non toccati.', plurale(r.fuori, 'caso fuori dalle buste scelte', 'casi fuori dalle buste scelte')));
    if (giaDecisi > 0) frasi.push(t('{0}, non toccati.', plurale(giaDecisi, 'caso già deciso', 'casi già decisi')));
    aggiorna(r.stato, fuoco, { messaggio: unisci(frasi, ' '), annulla: r.cambiati > 0 ? prima : null });
  }
  const soloFoglio = (xs: ReadonlySet<string>) => casi.filter((c) => c.foglio === foglio && c.campo !== CAMPO_ARCHIVIO && xs.has(chiaveCaso(c)));

  function barraSelezione(): HTMLElement | null {
    if (selezione.size === 0) return null;
    const fuori = [...selezione].filter((k) => !visibili.has(k)).length;
    const ambito = filtro.buste.size > 0 ? t('in {0}', plurale(filtro.buste.size, 'busta', 'buste')) : t('tutti i fascicoli');
    const agisci = (scelta: Scelta | null, fuoco: string) => () => applicaAGruppo(soloFoglio(selezione), scelta, fuoco);
    return el('div', { class: 'barra-selezione', role: 'region', 'aria-label': t('Azioni sui casi selezionati') },
      el('span', { class: 'conta-sel' }, fuori > 0 ? t('{0}, {1} fuori dall’elenco', plurale(selezione.size, 'selezionato', 'selezionati'), fuori) : plurale(selezione.size, 'selezionato', 'selezionati')),
      bottone(t('Accetta ({0})', ambito), '', agisci({ tipo: 'accetta' }, 'sel|accetta'), 'sel|accetta'),
      bottone(t('Mantieni ({0})', ambito), '', agisci({ tipo: 'mantieni' }, 'sel|mantieni'), 'sel|mantieni'),
      bottone(t('Togli scelta ({0})', ambito), '', agisci(null, 'sel|togli'), 'sel|togli'),
      bottone(t('Deseleziona'), 'collegamento', () => {
        selezione.clear();
        sincronizzaSelezione();
        radice.querySelector<HTMLElement>('[data-fuoco="seleziona-visibili"]')?.focus({ preventScroll: true }); // la barra sparisce: il fuoco non si perde
      }));
  }
  let aggiornaConta: (() => void) | null = null; // la pagina Casi del tipo ha il suo conteggio, al posto della barra di selezione
  function sincronizzaSelezione() {
    for (const i of radice.querySelectorAll<HTMLInputElement>('input.sel')) i.checked = selezione.has(i.dataset.casoSel ?? '');
    const b = barraSelezione();
    slotSelezione.replaceChildren(...(b ? [b] : []));
    aggiornaConta?.();
  }


  /* ---- pagine Per tipo ---- */
  /** Applica la scelta al gruppo; se tocca più fascicoli di un tipo di identità, prima chiede conferma. */
  function applicaConConferma(destinatari: Caso[], scelta: Scelta | null, fuoco: string, giaDecisi = 0) {
    const identita = destinatari.filter(serveConferma);
    if (scelta === null || scelta.tipo === 'mantieni' || identita.length === 0 || effettoDelGruppo(identita, filtro.buste).fascicoli < 2) { applicaAGruppo(destinatari, scelta, fuoco, giaDecisi); return; }
    void chiediConferma(radice, { casi: identita, buste: filtro.buste, verbo: 'accetta', tornaFuoco: fuoco }).then((r) => {
      if (r === 'tutti') applicaAGruppo(destinatari, scelta, fuoco, giaDecisi);
      else if (r === 'uno-per-uno') {
        aperti.add(chiaveCaso(identita[0]!)); // si decide fascicolo per fascicolo, a partire dal primo caso toccato
        vaiA(chiaveCaso(identita[0]!));
      }
    });
  }

  /** «Accetta N probabili»: i casi probabili con proposta del foglio aperto che non hanno ancora una scelta. */
  function accettaProbabiliEl(): HTMLElement | null {
    if (verifica) return null;
    const filtra = (c: Caso) => c.foglio === foglio && c.certezza === 'probabile' && c.proposta !== null && c.campo !== CAMPO_ARCHIVIO && !deciso(c, stato);
    const quante = casi.filter(filtra).length;
    if (quante === 0) return bottone(t('Nessuna probabile da accettare'), 'accetta-gruppo', () => {}, 'accetta-probabili', { disabled: '' });
    return bottone(quante === 1 ? t('Accetta 1 probabile') : t('Accetta {0} probabili', quante), 'accetta-gruppo', () => {
      const prima = stato;
      const tutte = casi.filter(filtra);
      const fai = (daAccettare: Caso[], n: number) => aggiorna(decidiTutti(stato, casi, (c) => daAccettare.includes(c), { tipo: 'accetta' }), 'accetta-probabili', {
        messaggio: n === 0 ? t('Nessuna proposta probabile da accettare.') : (n === 1 ? t('Accettata 1 proposta probabile.') : t('Accettate {0} proposte probabili.', n)),
        annulla: n === 0 ? null : prima,
      });
      const identita = tutte.filter(serveConferma);
      if (identita.length === 0 || effettoDelGruppo(identita, new Set()).fascicoli < 2) { fai(tutte, tutte.length); return; }
      void chiediConferma(radice, { casi: identita, buste: new Set(), verbo: 'accetta', tornaFuoco: 'accetta-probabili' }).then((r) => {
        if (r === 'tutti') fai(tutte, tutte.length);
        else if (r === 'uno-per-uno') { const forma = tutte.filter((c) => !serveConferma(c)); fai(forma, forma.length); } // i tipi di identità restano da decidere
      });
    }, 'accetta-probabili');
  }

  /** Le buste del foglio con quanti casi le toccano (esclusi i luoghi di conservazione) e quanti sono ancora da decidere in quella busta. */
  function bustePerPagina() {
    const f = e.revisione.fogli.find((x) => x.nomeFoglio === foglio);
    const perBusta = new Map<string | null, Caso[]>();
    for (const c of casiDelFoglio()) {
      if (c.campo === CAMPO_ARCHIVIO) continue;
      for (const b of new Set(c.fascicoli.map((x) => x.busta))) (perBusta.get(b) ?? perBusta.set(b, []).get(b)!).push(c);
    }
    const sicure = new Map<string | null, number>(e.revisione.sicurePerBusta.filter((x) => x.foglio === foglio).map((x) => [x.busta, x.celle]));
    const qui = bustaCorrente();
    return (f?.buste ?? []).map(({ busta }) => {
      const toccano = perBusta.get(busta) ?? [];
      return {
        chiave: chiaveBusta(busta), nome: nomeBusta(busta), casi: toccano.length,
        daDecidere: toccano.filter((c) => !decisoIn(c, stato, new Set([busta]))).length,
        sicure: sicure.get(busta) ?? 0, qui: qui === busta && toccano.length > 0, segnata: segnalibro?.foglio === foglio && segnalibro.busta === busta,
      };
    });
  }

  function tipiPerPagina() {
    return righeTipo({ casi, foglio, stato, revisione: e.revisione }).map((r) => ({ ...r, esempi: r.coppie && r.coppie.coppie.length > 0 ? esempiDiRegola(r.coppie, r.chiave, memoriaMappa) : null }));
  }

  /** Tutti i casi di un tipo, uno sotto l'altro, con le azioni sul gruppo e sui selezionati. */
  const casiDelTipoEl = (chiave: string) => casiDellaPagina(chiave);
  const casiDellaBustaEl = (chiave: string) => casiDellaPagina(`busta|${chiave}`);
  function casiDellaPagina(chiave: string): HTMLElement {
    const l = lista();
    visibili = new Set(l.map(chiaveCaso));
    slotSelezione = el('div', { class: 'slot-selezione' }); // qui la barra di selezione non c'è: il conteggio sta nella testa della pagina
    const del = l.filter((c) => c.campo !== CAMPO_ARCHIVIO);
    const daFare = () => del.filter((c) => !decisoIn(c, stato, filtro.buste));
    const conta = el('strong', { class: 'rev-conta' });
    const accettaSel = bottone(t('Accetta i selezionati'), 'primario', () => applicaConConferma(soloFoglio(selezione), { tipo: 'accetta' }, 'sel|accetta'), 'sel|accetta');
    const mantieniSel = bottone(t('Mantieni i selezionati'), '', () => applicaConConferma(soloFoglio(selezione), { tipo: 'mantieni' }, 'sel|mantieni'), 'sel|mantieni');
    aggiornaConta = () => {
      imposta(conta, t('{0}, {1}', plurale(l.length, 'caso', 'casi'), plurale(selezione.size, 'selezionato', 'selezionati')));
      accettaSel.disabled = selezione.size === 0;
      mantieniSel.disabled = selezione.size === 0;
    };
    const vista = (v: 'da-decidere' | 'tutti', testo: Testo) => bottone(testo, `voce-scelta${filtro.stato === v ? ' on' : ''}`, () => cambiaVista({ ...filtro, stato: v }, raggruppa, `vista|${v}`), `vista|${v}`, { 'aria-pressed': String(filtro.stato === v) });
    const sulGruppo = (scelta: Scelta, fuoco: string) => () => { const d = daFare(); applicaConConferma(d, scelta, fuoco, del.length - d.length); };
    const testa = el('div', { class: 'rev-casi-testa' },
      conta,
      bottone(t('Seleziona tutti'), 'collegamento', () => { for (const k of visibili) selezione.add(k); sincronizzaSelezione(); }, 'seleziona-tutti'),
      bottone(t('Deseleziona tutti'), 'collegamento', () => { selezione.clear(); sincronizzaSelezione(); }, 'deseleziona-tutti'),
      el('span', { class: 'scelta-vista', role: 'group', 'aria-label': t('Mostra:') }, el('span', { class: 'nota' }, t('Mostra:')), vista('da-decidere', t('da decidere')), vista('tutti', t('tutti'))));
    const azioni = el('div', { class: 'rev-casi-azioni' },
      el('div', { class: 'rev-azioni-gruppo', role: 'group', 'aria-label': t('Selezionati') }, el('span', { class: 'nota' }, t('Selezionati')), accettaSel, mantieniSel),
      el('div', { class: 'rev-azioni-gruppo', role: 'group', 'aria-label': t('Tutto il gruppo') }, el('span', { class: 'nota' }, t('Tutto il gruppo')),
        verifica ? null : bottone(t('Accetta tutto il gruppo'), '', sulGruppo({ tipo: 'accetta' }, `gruppo|${chiave}|accetta`), `gruppo|${chiave}|accetta`),
        bottone(t('Mantieni tutto il gruppo'), '', sulGruppo({ tipo: 'mantieni' }, `gruppo|${chiave}|mantieni`), `gruppo|${chiave}|mantieni`)),
      el('div', { class: 'rev-azioni-gruppo' },
        bottone(t('Prossimo da decidere'), 'voce-scelta', prossimo, 'prossimo'),
        bottone(t('Torna all’elenco'), 'collegamento', () => vai({ passo: pagina.passo === 'buste' ? 'buste' : 'tipi', sotto: null }), 'torna-elenco')));
    const mostrati = l.slice(0, casiMostrati);
    const pagineCasi: Node[] = mostrati.map(cartaCaso);
    let coda: HTMLElement;
    if (l.length > mostrati.length) {
      const resto = l.length - mostrati.length;
      coda = el('div', { class: 'altri-casi' }, bottone(resto === 1 ? t('Mostra l’ultimo caso') : t('Mostra altri {0} casi', Math.min(resto, PAGINA_CASI)), '', () => { casiMostrati += PAGINA_CASI; aggiorna(stato, 'altri-casi'); }, 'altri-casi'));
    } else coda = el('p', { class: 'fine-elenco nota' }, t('Fine dell’elenco'));
    const interruttore = el('input', { type: 'checkbox', 'data-fuoco': 'scorciatoie' });
    interruttore.checked = scorciatoie;
    interruttore.addEventListener('change', () => { scorciatoie = interruttore.checked; salvaScorciatoie(scorciatoie); ultimoFuoco = 'scorciatoie'; disegna(); }); // si ridisegna: nota e suggerimenti seguono l'interruttore
    const tastiera = el('p', { class: 'nota tastiera' }, scorciatoie ? t('Tastiera: J / K per spostarsi tra i casi · N prossimo da decidere · A accetta la proposta · M mantiene il valore') : t('Scorciatoie da tastiera spente.'), ' ', el('label', { class: 'scorciatoie' }, interruttore, ' ', t('Scorciatoie attive')));
    const sez = el('section', { class: 'rev-casi', 'aria-labelledby': 'rev-titolo-pagina' }, testa, azioni, tastiera,
      l.length === 0 ? el('p', { class: 'ok' }, filtro.stato === 'da-decidere' ? t('Qui non resta nulla da decidere. Con «Mostra: tutti» li rivedi.') : t('Nessun caso in questo tipo.')) : null,
      ...pagineCasi, l.length > 0 ? coda : null, messaggioEl());
    sincronizzaSelezione();
    return sez;
  }

  /* ---- barra in basso ---- */
  /* ---- posizione: dove sono, indietro, avanti, ultimo fascicolo ---- */
  const vaiA = (chiave: string, riparte = false) => {
    corrente = chiave;
    const indice = lista().findIndex((c) => chiaveCaso(c) === chiave);
    if (indice >= casiMostrati) casiMostrati = indice + 1 + PAGINA_CASI / 4; // il caso cercato dev'essere disegnato
    ultimoFuoco = null;
    if (riparte) messaggio = messaggioRiparto = t('Sei in fondo all’elenco: riparto dall’inizio.');
    else if (messaggio === messaggioRiparto) messaggio = ''; // il «riparto» di prima non vale più; i messaggi di altre azioni restano
    disegna();
    const c = radice.querySelector<HTMLElement>(`.caso[data-caso="${CSS.escape(chiave)}"]`);
    c?.focus({ preventScroll: true });
    c?.scrollIntoView?.({ block: 'center' });
  };
  const prossimo = () => {
    const p = prossimoDaDecidere(lista(), corrente, stato, filtro.buste);
    if (p.chiave !== null) vaiA(p.chiave, p.riparte);
  };

  function ultimoFascicolo(): HTMLElement {
    return segnalibro
      ? el('span', {}, t('Ultimo fascicolo revisionato: '), el('strong', {}, segnalibro.segnatura), ' ',
        bottone(segnalibro.busta !== null ? t('Riprendi da {0}', nomeBusta(segnalibro.busta)) : t('Riprendi da qui'), 'collegamento', () => {
          if (foglio !== segnalibro!.foglio) { selezione.clear(); memoriaMappa.esempi.clear(); memoriaMappa.coppie.clear(); livelliAperti = false; }
          foglio = segnalibro!.foglio;
          filtro = { tipi: new Set(), buste: new Set([segnalibro!.busta]), stato: 'tutti' };
          raggruppa = 'busta';
          recenti.clear();
          casiMostrati = Infinity; // la busta è già un filtro stretto, e il fascicolo del segnalibro deve esserci
          const riga = segnalibro!.riga;
          for (const c of casi) if (c.foglio === foglio && c.fascicoli.some((x) => x.riga === riga)) { aperti.add(chiaveCaso(c)); limiti.set(chiaveCaso(c), Infinity); }
          vai({ passo: 'buste', sotto: chiaveBusta(segnalibro!.busta) });
          radice.querySelector('.segnato')?.scrollIntoView?.({ block: 'center' });
        }))
      : el('span', {});
  }

  /** «Caso N di M», o quanti sono i casi dell'elenco se non si è su nessuno. */
  function doveSei(): Testo {
    const p = posizione(lista(), corrente);
    return p.n !== null ? t('Caso {0} di {1}', p.n, p.m) : plurale(p.m, 'caso nell’elenco', 'casi nell’elenco');
  }

  function posizioneEl(): HTMLElement {
    const l = lista();
    const k = conteggi(casi, stato, giaPrese);
    const p = posizione(l, corrente);
    const dove = doveSei();
    const prec = bottone(t('Precedente'), 'collegamento', () => { const x = l[(p.n ?? 1) - 2]; if (x) vaiA(chiaveCaso(x)); });
    prec.disabled = p.n === null || p.n <= 1;
    const nav = el('div', { class: 'navigazione' }, el('strong', {}, dove), prec);
    if (casi.length === 0) nav.append(el('span', { class: 'nota' }, t('Nessun caso nuovo da decidere.')));
    else if (k.restano === 0) nav.append(el('strong', { class: 'finito' }, t('Finito: scarica il file')));
    else {
      const ancora = prossimoDaDecidere(l, corrente, stato, filtro.buste).chiave !== null;
      const pross = bottone(t('Prossimo da decidere'), 'voce-scelta on', prossimo, 'prossimo', { title: ancora ? (scorciatoie ? t('Scorciatoia: N') : '') : t('Nell’elenco attuale non resta nulla da decidere') });
      pross.disabled = !ancora;
      nav.append(pross);
    }
    return el('div', { class: 'posizione' }, nav, el('div', { class: 'ultimo' }, ultimoFascicolo()));
  }


  const verifica = e.modalita === 'verifica';

  const VOCE_EVIDENZIATO: VoceMenu = { testo: t('Con le correzioni evidenziate'), aiuto: t('Le celle cambiate sono gialle, con la nota del valore di prima'), click: () => undefined };
  const VOCE_RAPPORTO: VoceMenu = { testo: t('Rapporto completo'), aiuto: t('Tutti i fogli di lavoro: Report, Decisioni, Località, Copertura…'), click: () => undefined };
  const VOCE_LOCALITA: VoceMenu = { testo: t('Elenco delle località (CSV)'), aiuto: t('I luoghi citati, con le coordinate'), click: () => undefined };

  function bottoniScarico(verso: 'su' | 'giu'): { sa: HTMLButtonElement; scarica: HTMLElement } {
    const fai = (quale: FileScaricabile) => async () => {
      if (occupato) return;
      occupato = true;
      annulla = null;
      ultimoFuoco = quale === 'bozza' ? 'salva-bozza' : 'scarica'; // dopo il ridisegno la tastiera riparte da qui
      messaggio = quale === 'bozza' ? t('Preparo la bozza…') : quale === 'rapporto' ? t('Preparo il rapporto…') : quale === 'pulito' ? t('Preparo il file corretto…') : t('Preparo il file…');
      disegna();
      try {
        await azioni.scarica(scelteDaRevisione(casi, stato, base), segnalibro ? { foglio: segnalibro.foglio, riga: segnalibro.riga, segnatura: segnalibro.segnatura } : null, quale);
        messaggio = {
          bozza: t('Bozza scaricata. Per proseguire, trascina insieme il file originale e questa bozza nella zona in alto.'),
          pulito: t('File corretto scaricato.'),
          evidenziato: t('File con le correzioni evidenziate scaricato.'),
          rapporto: t('Rapporto scaricato.'),
          localita: t('Elenco delle località scaricato.'),
        }[quale];
      } catch (err) {
        messaggio = err instanceof Error ? err.message : t('Non sono riuscito a preparare il file.');
      }
      occupato = false;
      disegna();
    };
    const con = (v: VoceMenu, quale: FileScaricabile): VoceMenu => ({ ...v, click: () => void fai(quale)() });
    const VOCE_BOZZA: VoceMenu = { testo: t('Salva bozza'), aiuto: t('«Segnalibro» su un fascicolo ricorda dove sei arrivato: la bozza lo conserva.'), click: () => void fai('bozza')(), classe: 'solo-telefono' };
    const scarica = verifica
      ? pulsanteScarica({ testo: t('Scarica il rapporto'), click: fai('rapporto') }, [VOCE_BOZZA, con(VOCE_LOCALITA, 'localita')], { verso, disabilitato: occupato, fuoco: 'scarica' })
      : pulsanteScarica({ testo: t('Scarica il file corretto'), click: fai('pulito') }, [VOCE_BOZZA, con(VOCE_EVIDENZIATO, 'evidenziato'), con(VOCE_RAPPORTO, 'rapporto'), con(VOCE_LOCALITA, 'localita')], { verso, disabilitato: occupato, fuoco: 'scarica' });
    const sa = bottone(t('Salva bozza'), '', fai('bozza'), 'salva-bozza', { title: t('«Segnalibro» su un fascicolo ricorda dove sei arrivato: la bozza lo conserva.').rendi(lingua()) });
    if (occupato) sa.disabled = true;
    const principale = scarica.querySelector<HTMLButtonElement>('button.primario');
    if (principale) { // sul telefono il pulsante dice solo «Scarica»; chi lo legge sente il nome intero
      principale.dataset.corto = t('Scarica').rendi(lingua());
      principale.setAttribute('aria-label', (verifica ? t('Scarica il rapporto') : t('Scarica il file corretto')).rendi(lingua()));
    }
    return { sa, scarica };
  }

  function messaggioEl(): HTMLElement {
    return el('p', { class: 'messaggio' }, messaggio, annulla ? ' ' : '', annulla ? bottone(t('Annulla'), 'collegamento', () => { const p = annulla!; aggiorna(p, annullaFuoco); }) : '');
  }

  /* ---- i pezzi che le pagine compongono ---- */
  function selettoreFoglio(): HTMLElement | null {
    if (e.revisione.fogli.length <= 1) return null;
    const sel = el('select', { id: 'foglio-rev', 'aria-label': t('Foglio') });
    for (const f of e.revisione.fogli) {
      const o = el('option', { value: f.nomeFoglio }, f.nomeFoglio);
      if (f.nomeFoglio === foglio) o.selected = true;
      sel.append(o);
    }
    sel.addEventListener('change', () => {
      livelliAperti = false; foglio = sel.value; filtro = FILTRO_INIZIALE; corrente = null; recenti.clear(); casiMostrati = PAGINA_CASI; selezione.clear(); memoriaMappa.esempi.clear(); memoriaMappa.coppie.clear();
      if (pagina.passo === 'panoramica' && pagina.sotto === null) aggiorna(stato); else vai({ passo: 'panoramica', sotto: null });
    });
    return el('p', {}, el('label', { for: 'foglio-rev' }, t('Foglio (archivio): ')), sel, el('span', { class: 'nota' }, t(' Ogni foglio è un archivio a sé: le scelte valgono per il foglio.')));
  }

  function livelliEl(): HTMLElement {
    const livelli = el('details', { class: 'livelli' },
      el('summary', {}, t('Che cosa significano «sicura», «probabile» e «dubbia»')),
      el('ul', {},
        el('li', {}, el('strong', {}, t('Sicura: ')), t('la correzione è già nel file (spazi doppi, punto finale, maiuscole…). Non serve decidere.')),
        el('li', {}, el('strong', {}, t('Probabile: ')), t('lo strumento propone una forma, di solito giusta (per esempio un refuso). In «Correggi» la proposta è già nel file: confermala o ribaltala.')),
        el('li', {}, el('strong', {}, t('Dubbia: ')), t('lo strumento segnala senza cambiare niente: il valore resta com’è finché non scegli.'))));
    if (livelliAperti) livelli.setAttribute('open', '');
    livelli.addEventListener('toggle', () => { livelliAperti = livelli.open; });
    return livelli;
  }

  /** Che cosa resta se si scarica adesso (la nota che stava sotto il riepilogo). */
  function restaEl(): HTMLElement {
    const kk = conteggi(casi, stato, giaPrese);
    return el('p', { class: 'nota' }, kk.restano === 0
      ? t('Tutti i casi sono decisi: il file corretto è pronto da scaricare.')
      : kk.restano === 1
        ? t('Se scarichi ora, 1 caso ancora da decidere resta com’è nel file; con «Salva bozza» riprendi più tardi da dove sei.')
        : t('Se scarichi ora, {0} restano com’è nel file; con «Salva bozza» riprendi più tardi da dove sei.', plurale(kk.restano, 'caso ancora da decidere', 'casi ancora da decidere')));
  }

  const corr = () => (corrente === null ? undefined : casi.find((c) => chiaveCaso(c) === corrente));
  /** La busta in cui si sta lavorando: nella pagina di una busta è quella; altrimenti la prima del caso corrente. Si ricorda quando si cambia pagina. */
  let bustaRicordata: string | null | undefined;
  const ricordaBusta = (c: Caso) => {
    const ambito = pagina.passo === 'buste' && pagina.sotto && filtro.buste.size === 1 ? [...filtro.buste][0] : undefined;
    bustaRicordata = ambito !== undefined ? ambito : bustaInCon(new Map(ordineBuste().map((b, i) => [b, i])))(c);
  };
  const bustaCorrente = () => { const c = corr(); if (!c) return undefined; return bustaRicordata !== undefined && c.fascicoli.some((x) => x.busta === bustaRicordata) ? bustaRicordata : bustaInCon(new Map(ordineBuste().map((b, i) => [b, i])))(c); };

  const TITOLI: Record<Pagina['passo'], Testo> = {
    panoramica: t('Panoramica'), luogo: t('Luogo di conservazione'), tipi: t('Per tipo di errore'), buste: t('Per busta e fascicolo'), previsione: t('Previsione d’impatto'), scarico: t('Scarico'),
  };

  const titoloTipo = (chiave: string): Testo => {
    const i = chiave.indexOf('|');
    const campo = etichettaCampo(chiave.slice(0, i) as Caso['campo']);
    const regola = nomeRegola(chiave.slice(i + 1));
    return campo.rendi('it') === regola.rendi('it') ? campo : t('{0} · {1}', campo, regola); // «Soggetto produttore · Soggetto produttore» si dice una volta
  };

  /** Il modo in cui si lavora: quello della pagina aperta, altrimenti l'ultimo usato (all'inizio, per tipo). */
  const modoDiLavoro = (): 'tipi' | 'buste' => (pagina.passo === 'tipi' || pagina.passo === 'buste' ? pagina.passo : leggiModo() ?? 'tipi');
  const unitaDelModo = (modo: 'tipi' | 'buste'): UnitaLavoro[] => modo === 'tipi'
    ? righeTipo({ casi, foglio, stato, revisione: e.revisione }).filter((r) => r.probabili + r.dubbie > 0).map((r) => ({ chiave: r.chiave, nome: titoloTipo(r.chiave), casi: r.probabili + r.dubbie, daDecidere: r.daDecidere }))
    : bustePerPagina().filter((b) => b.casi > 0).map((b) => ({ chiave: b.chiave, nome: b.nome, casi: b.casi, daDecidere: b.daDecidere }));
  const nomeUnita = (u: UnitaLavoro): Testo => t('{0} ({1})', u.nome, u.daDecidere === 1 ? t('1 da decidere') : t('{0} da decidere', u.daDecidere));

  /**
   * Dove si prosegue da qui e come va il lavoro nella pagina: un solo pulsante in basso, sempre nello stesso posto,
   * che dice dove porta. È il primario quando il lavoro di questa pagina è finito (o qui non c'è lavoro da fare).
   */
  function proseguiDa(passi: Pagina['passo'][], conta: ReturnType<typeof contaPassi>): {
    avanti: { testo: Testo; primario: boolean; pagina: Pagina } | null; stato: HTMLElement | null; unita: Parameters<typeof costruisciGuscio>[0]['unita'];
  } {
    const passo = pagina.passo;
    const passoPagina = (p: Pagina['passo'], primario: boolean) => ({ testo: t('Avanti: {0}', nomePasso(p)), primario, pagina: { passo: p, sotto: null } as Pagina });
    if (passo === 'previsione' || passo === 'scarico') {
      const dopo = passoDopoIlLavoro(passi, passo);
      return { avanti: dopo ? passoPagina(dopo, passo === 'previsione') : null, stato: null, unita: null };
    }
    const modo = modoDiLavoro();
    const unita = passi.includes(modo) ? unitaDelModo(modo) : [];
    const sotto = pagina.sotto !== null && (passo === 'tipi' || passo === 'buste') ? pagina.sotto : null;
    const qui = sotto !== null ? unita.find((u) => u.chiave === sotto) : undefined;
    const prossima = prossimaUnita(unita, sotto);
    const luogoDaFare = conta.luogo > 0 && passo !== 'luogo';
    const aUnita = (u: UnitaLavoro, primario: boolean) => ({ testo: t('Continua: {0}', nomeUnita(u)), primario, pagina: { passo: modo, sotto: u.chiave } as Pagina });
    const aLuogo = (primario: boolean) => ({ testo: t('Continua: {0}', nomePasso('luogo')), primario, pagina: { passo: 'luogo', sotto: null } as Pagina });
    const finita = qui ? qui.daDecidere === 0 : false;
    let avanti: { testo: Testo; primario: boolean; pagina: Pagina };
    if (passo === 'panoramica') avanti = luogoDaFare ? aLuogo(true) : prossima ? aUnita(prossima, true) : passoPagina('previsione', true);
    else if (passo === 'luogo') avanti = prossima ? aUnita(prossima, conta.luogo === 0) : passoPagina('previsione', conta.luogo === 0);
    else if (qui) avanti = prossima ? aUnita(prossima, finita) : luogoDaFare ? aLuogo(finita) : passoPagina('previsione', finita);
    else avanti = prossima ? aUnita(prossima, true) : luogoDaFare ? aLuogo(true) : passoPagina('previsione', true);
    let stato: HTMLElement | null = null;
    if (qui) {
      const tuttoDeciso = finita && !prossima && !luogoDaFare;
      const testo = tuttoDeciso ? t('✓ Tutti i casi sono decisi')
        : finita ? (modo === 'tipi' ? t('✓ Tipo completato') : t('✓ Busta completata'))
          : modo === 'tipi' ? t('Questo tipo: {0} di {1} decisi', qui.casi - qui.daDecidere, qui.casi) : t('Questa busta: {0} di {1} decisi', qui.casi - qui.daDecidere, qui.casi);
      stato = el('div', { class: `rev-barra-stato${finita ? ' fatta' : ''}` }, testo);
    }
    return { avanti, stato, unita: qui && sotto !== null ? { passo: modo, corrente: sotto, voci: unita, apri: (chiave) => vai({ passo: modo, sotto: chiave }) } : null };
  }

  /** Dopo un testo scritto la pagina non si ridisegna (un clic andrebbe perso): barra e mappa si aggiornano sul posto. */
  function aggiornaLavoroSulPosto() {
    const delFoglio = casiDelFoglio();
    const passi = passiDisponibili({ conLuogo: delFoglio.some((c) => c.campo === CAMPO_ARCHIVIO), conCasi: delFoglio.some((c) => c.campo !== CAMPO_ARCHIVIO) });
    const l = proseguiDa(passi, contaPassi(casi, foglio, stato));
    const vecchio = radice.querySelector('.rev-barra-stato');
    if (vecchio && l.stato) { vecchio.className = l.stato.className; vecchio.replaceChildren(...l.stato.childNodes); }
    const avanti = radice.querySelector<HTMLElement>('.rev-avanti');
    if (avanti && l.avanti) { avanti.classList.toggle('primario', l.avanti.primario); }
    if (l.unita) aggiornaUnita(radice, l.unita.voci);
  }

  /** La previsione calcolata all'analisi vale finché non ci sono scelte; poi si rifà con quelle (una volta per insieme di scelte). */
  let previsioneMemo: { chiave: string; nodo: HTMLElement } | null = null;
  function previsioneAggiornata(inPagina: boolean): HTMLElement | null {
    if (!previsione || !azioni.previsione || !inPagina) return previsione;
    const scelte = scelteDaRevisione(casi, stato, base);
    const chiave = JSON.stringify(scelte);
    if (chiave === JSON.stringify(base)) return previsione;
    if (previsioneMemo?.chiave === chiave) return previsioneMemo.nodo;
    const nodo = el('div', { class: 'previsione-viva' }, el('p', { class: 'nota', role: 'status' }, t('Ricalcolo la previsione con le tue scelte…')));
    previsioneMemo = { chiave, nodo };
    azioni.previsione(scelte).then(
      (nuova) => { if (previsioneMemo?.nodo === nodo) nodo.replaceChildren(nuova); },
      () => { if (previsioneMemo?.nodo === nodo) nodo.replaceChildren(el('p', { class: 'avviso' }, t('Non riesco a ricalcolare la previsione con le tue scelte: questa è quella di prima delle scelte.')), previsione); },
    );
    return nodo;
  }

  function corpo(): Node[] {
    const parti: Node[] = [el('h2', { id: 'titolo-revisione' }, t('Revisione'))];
    const delFoglio = casiDelFoglio();
    const conLuogo = delFoglio.some((c) => c.campo === CAMPO_ARCHIVIO);
    const passi = passiDisponibili({ conLuogo, conCasi: delFoglio.some((c) => c.campo !== CAMPO_ARCHIVIO) });
    if (!passi.includes(pagina.passo)) pagina = { passo: 'panoramica', sotto: null }; // per esempio dopo il cambio di foglio
    if (pagina.passo === 'tipi') { // la pagina del tipo mostra i casi del solo tipo scelto, in tutte le buste
      if (pagina.sotto && !righeTipo({ casi, foglio, stato, revisione: e.revisione }).some((r) => r.chiave === pagina.sotto && r.probabili + r.dubbie > 0)) pagina = { passo: 'tipi', sotto: null };
      const voluti = new Set(pagina.sotto ? [pagina.sotto] : []);
      if (voluti.size !== filtro.tipi.size || [...voluti].some((k) => !filtro.tipi.has(k))) { filtro = { ...filtro, tipi: voluti, buste: new Set() }; recenti.clear(); casiMostrati = PAGINA_CASI; }
    }
    if (pagina.passo === 'buste') { // la pagina di una busta mostra i casi di quella busta, in tutti i tipi
      if (pagina.sotto && !bustePerPagina().some((b) => b.chiave === pagina.sotto && b.casi > 0)) pagina = { passo: 'buste', sotto: null };
      const volute = new Set<string | null>(pagina.sotto ? [bustaDaChiave(pagina.sotto)] : []);
      if (filtro.tipi.size > 0 || volute.size !== filtro.buste.size || [...volute].some((b) => !filtro.buste.has(b)) || raggruppa !== 'busta') {
        filtro = { ...filtro, tipi: new Set(), buste: volute }; raggruppa = 'busta'; recenti.clear(); casiMostrati = PAGINA_CASI;
      }
    }
    aggiornaConta = null;
    const conta = contaPassi(casi, foglio, stato);
    const normali = delFoglio.filter((c) => c.campo !== CAMPO_ARCHIVIO);
    const cx: Contesto = {
      verifica, nessunCaso, scelteRiprese: giaPrese, conta,
      tipiNelFoglio: new Set(normali.map(chiaveTipo)).size,
      busteConCasi: new Set(normali.flatMap((c) => c.fascicoli.map((f) => chiaveBusta(f.busta)))).size,
      ultimoModo: leggiModo(),
      tipi: tipiPerPagina, buste: bustePerPagina,
      apriBusta: (k) => vai({ passo: 'buste', sotto: k }),
      apriTipo: (k) => vai({ passo: 'tipi', sotto: k }),
      apriModo: (m) => { salvaModo(m); vai({ passo: m, sotto: null }); },
      previsione: previsioneAggiornata(pagina.passo === 'previsione'),
      blocchi: {
        selettoreFoglio, riepilogo, composizione: () => composizione({ revisione: e.revisione, foglio, casi, verifica }), livelli: livelliEl, ultimoFascicolo,
        luogo: luogoConservazione, resta: restaEl, accettaProbabili: accettaProbabiliEl, casiDelTipo: casiDelTipoEl, casiDellaBusta: casiDellaBustaEl, messaggio: messaggioEl,
        scarico: () => { const { sa, scarica } = bottoniScarico('giu'); return el('div', { class: 'rev-scarico' }, el('div', { class: 'azioni' }, sa, scarica), messaggioEl()); },
      },
    };
    const lavoro = proseguiDa(passi, conta);
    let contenuto: (Node | null)[];
    switch (pagina.passo) {
      case 'panoramica': contenuto = panoramica(cx); break;
      case 'luogo': contenuto = paginaLuogo(cx); break;
      case 'previsione': contenuto = paginaPrevisione(cx); break;
      case 'scarico': contenuto = paginaScarico(cx); break;
      case 'tipi': contenuto = pagina.sotto ? paginaCasiDelTipo(cx, pagina.sotto) : paginaTipi(cx); break;
      case 'buste': contenuto = pagina.sotto ? paginaCasiDellaBusta(cx, pagina.sotto) : paginaBuste(cx); break;
    }
    parti.push(costruisciGuscio({
      passi, attuale: pagina, conta, scelteRiprese: giaPrese, unita: lavoro.unita, titolo: pagina.passo === 'tipi' && pagina.sotto ? titoloTipo(pagina.sotto) : pagina.passo === 'buste' && pagina.sotto ? nomeBusta(bustaDaChiave(pagina.sotto)) : TITOLI[pagina.passo], pagina: contenuto,
      barra: {
        indietro: { attivo: percorso.puoiTornare(), click: percorso.indietro },
        avanti: lavoro.avanti ? { testo: lavoro.avanti.testo, primario: lavoro.avanti.primario, click: () => vai(lavoro.avanti!.pagina) } : null,
        extra: [lavoro.stato],
      },
      vai,
    }));
    return parti;
  }

  disegna();
  radice.addEventListener('focusin', (ev) => {
    const c = (ev.target as HTMLElement).closest<HTMLElement>('[data-caso]');
    if (!c) return;
    corrente = c.dataset.caso ?? null;
    const caso = corr();
    if (caso) ricordaBusta(caso);
    radice.querySelector('.barra .posizione')?.replaceWith(posizioneEl());
  });

  /* ---- tastiera: J/K tra i casi, A accetta, M mantiene ---- */
  // sul documento, perché dopo «Analizza» il fuoco è ancora fuori dalla revisione; si stacca da sé quando la pagina viene rifatta
  /** I tasti J K N A M agiscono sui casi della pagina aperta: quella di un tipo o di una busta (o il vecchio elenco). */
  const suPaginaDeiCasi = () => (pagina.passo === 'tipi' || pagina.passo === 'buste') && pagina.sotto !== null;
  const tasti = (ev: KeyboardEvent) => {
    if (!radice.isConnected) { document.removeEventListener('keydown', tasti); return; }
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    const bersaglio = ev.target as HTMLElement;
    if (!scorciatoie || bersaglio.closest('input, select, textarea, [contenteditable]:not([contenteditable=false]), [role=textbox], [role=combobox], [role=searchbox], [role=dialog]')) return;
    const casiVisibili = [...radice.querySelectorAll<HTMLElement>('.caso')];
    const qui = bersaglio.closest<HTMLElement>('.caso');
    const k = ev.key.toLowerCase();
    if (k === 'n') {
      ev.preventDefault();
      if (!suPaginaDeiCasi()) { annuncio.textContent = ''; imposta(annuncio, t('«N» cerca il prossimo caso da decidere: vale nelle pagine dei casi di un tipo o di una busta.')); return; }
      prossimo();
      return;
    }
    if (k === 'j' || k === 'k') {
      const i = qui ? casiVisibili.indexOf(qui) : -1;
      const prossimo = casiVisibili[k === 'j' ? i + 1 : (i < 0 ? 0 : i - 1)];
      if (prossimo) { ev.preventDefault(); prossimo.focus(); prossimo.scrollIntoView?.({ block: 'center' }); }
    } else if ((k === 'a' || k === 'm') && qui) {
      const voce = qui.querySelectorAll<HTMLButtonElement>('.voce-scelta')[k === 'a' ? 0 : 1];
      if (voce && !voce.disabled) { ev.preventDefault(); voce.click(); }
      else if (voce && k === 'a') { ev.preventDefault(); annuncio.textContent = ''; imposta(annuncio, t('Nessuna proposta per questo caso: scrivi la forma corretta o premi M per mantenere il valore.')); }
    }
  };
  document.addEventListener('keydown', tasti);
  return radice;
}
