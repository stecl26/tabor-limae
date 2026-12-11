// Il guscio della revisione a pagine: il percorso nella cronologia del browser, il menu dei passi e la barra in basso.
import { Testo, t } from '../i18n/testo';
import { el } from './dom';
import type { Pagina, Passo, UnitaLavoro, contaPassi } from './revisione-navigazione';

/** Le pagine della revisione sono voci della cronologia: il tasto Indietro del browser torna alla pagina prima. */
export interface Percorso {
  pagina(): Pagina;
  apri(p: Pagina): void;
  /** Torna alla pagina da cui si è venuti (non fa nulla se si è all'inizio). */
  indietro(): void;
  puoiTornare(): boolean;
}

interface StatoCronologia { revisione?: boolean; id?: string; pagina?: Pagina; n?: number }

/**
 * Parte da `inizio` e a ogni `apri` aggiunge una voce alla cronologia. Con «popstate» richiama `disegna` con la pagina salvata.
 * Il listener si stacca da solo quando la sezione non è più nella pagina (una nuova analisi ne costruisce un'altra, con un percorso nuovo).
 */
export function creaPercorso(radice: HTMLElement, inizio: Pagina, disegna: (p: Pagina) => void): Percorso {
  let attuale = inizio;
  let n = 0;
  const id = Math.random().toString(36).slice(2); // le voci della cronologia di una revisione vecchia non valgono per questa
  try { history.replaceState({ revisione: true, id, pagina: inizio, n: 0 } satisfies StatoCronologia, ''); } catch { /* cronologia non disponibile: si naviga lo stesso */ }
  const quandoTorna = (ev: PopStateEvent) => {
    if (!radice.isConnected) { window.removeEventListener('popstate', quandoTorna); return; }
    const s = ev.state as StatoCronologia | null;
    if (s?.revisione && s.id !== id) { history.back(); return; } // voce di una revisione precedente: si salta, così Indietro esce come dalla prima volta
    if (!s?.revisione || !s.pagina) return;
    attuale = s.pagina;
    n = s.n ?? 0;
    disegna(attuale);
  };
  window.addEventListener('popstate', quandoTorna);
  return {
    pagina: () => attuale,
    apri(p) {
      attuale = p;
      n++;
      try { history.pushState({ revisione: true, id, pagina: p, n } satisfies StatoCronologia, ''); } catch { /* vedi sopra */ }
      disegna(p);
    },
    indietro() { if (n > 0) history.back(); },
    puoiTornare: () => n > 0,
  };
}

const NOMI: Record<Passo, Testo> = {
  panoramica: t('Panoramica'),
  luogo: t('Luogo di conservazione'),
  tipi: t('Per tipo'),
  buste: t('Per busta'),
  previsione: t('Previsione d’impatto'),
  scarico: t('Scarico'),
};
export const nomePasso = (p: Passo): Testo => NOMI[p];

interface OpzioniGuscio {
  passi: Passo[];
  attuale: Pagina;
  conta: ReturnType<typeof contaPassi>;
  /** Scelte lette dalla bozza: non sono casi, si dicono a parte. */
  scelteRiprese: number;
  /** Titolo della pagina; riceve il fuoco a ogni cambio di pagina. */
  titolo: Testo | string;
  pagina: (Node | null)[];
  /** Dentro la pagina di un tipo o di una busta: gli altri tipi o buste, con ciò che è fatto e ciò che resta. */
  unita: { passo: 'tipi' | 'buste'; corrente: string; voci: UnitaLavoro[]; apri: (chiave: string) => void } | null;
  barra: {
    /** Torna alla pagina di provenienza. */
    indietro: { attivo: boolean; click: () => void };
    avanti: { testo: Testo; primario: boolean; click: () => void } | null;
    extra: (Node | null)[];
  };
  vai: (p: Pagina) => void;
}

function statoPasso(p: Passo, k: OpzioniGuscio['conta']): Testo | null {
  if (p === 'luogo') return k.luogo > 0 ? t('da fare') : t('fatto');
  if (p === 'tipi' || p === 'buste') {
    const n = p === 'tipi' ? k.tipi : k.buste;
    return n > 0 ? t('{0} da decidere', n) : t('fatto');
  }
  return null;
}

/** Gli altri tipi o buste, sotto il passo in cui si lavora: ✓ quelli finiti, il numero di casi per gli altri, il punto in cui si è. */
function elencoUnita(u: NonNullable<OpzioniGuscio['unita']>): HTMLElement {
  const ol = el('ol', { class: 'rev-unita', 'aria-label': u.passo === 'tipi' ? t('Tipi di errore') : t('Buste') });
  for (const v of u.voci) {
    const finita = v.daDecidere === 0;
    const qui = v.chiave === u.corrente;
    const b = el('button', { type: 'button', class: `rev-unita-voce${finita ? ' finita' : ''}${qui ? ' qui' : ''}`, 'data-unita': v.chiave, title: v.nome },
      el('span', { class: 'segno', 'aria-hidden': 'true' }, finita ? '✓' : String(v.daDecidere)),
      el('span', { class: 'nome' }, v.nome),
      el('span', { class: 'solo-lettori' }, finita ? t('fatto') : t('{0} da decidere', v.daDecidere)));
    if (qui) b.setAttribute('aria-current', 'page');
    b.addEventListener('click', () => u.apri(v.chiave));
    ol.append(el('li', {}, b));
  }
  return ol;
}

/** Aggiorna sul posto i segni delle unità (✓ o quanti restano) senza ricostruire i pulsanti. */
export function aggiornaUnita(radice: ParentNode, voci: UnitaLavoro[]): void {
  for (const v of voci) {
    const b = radice.querySelector<HTMLElement>(`.rev-unita-voce[data-unita="${CSS.escape(v.chiave)}"]`);
    if (!b) continue;
    b.classList.toggle('finita', v.daDecidere === 0);
    const segno = b.querySelector('.segno');
    if (segno) segno.textContent = v.daDecidere === 0 ? '✓' : String(v.daDecidere);
  }
}

/** Il contatore unico «n di N casi decisi» (per il foglio aperto); le scelte riprese da una bozza non sono casi e stanno a parte. */
export function contatoreEl(k: OpzioniGuscio['conta'], scelteRiprese: number): HTMLElement {
  const quota = k.totale === 0 ? 100 : Math.round((k.fatti / k.totale) * 100);
  const barra = el('div', { class: `rev-avanz${k.fatti === k.totale ? ' completo' : ''}`, 'aria-hidden': 'true' }, el('span', { style: `width:${quota}%` }));
  return el('div', { class: 'rev-contatore' },
    el('span', { class: 'nota' }, t('Avanzamento')),
    el('strong', {}, t('{0} di {1} casi decisi', k.fatti, k.totale)),
    barra,
    ...(scelteRiprese > 0 ? [el('span', { class: 'nota riprese' }, t('più {0} scelte riprese dalla bozza', scelteRiprese))] : []));
}

/** Menu dei passi con il loro stato, il contatore unico, la pagina e la barra con Indietro e Avanti. */
export function costruisciGuscio(o: OpzioniGuscio): HTMLElement {
  const indice = o.passi.indexOf(o.attuale.passo);
  const menu = el('nav', { class: 'rev-menu', id: 'rev-menu-passi', 'aria-label': t('Passi della revisione') });
  const elenco = el('ol', { class: 'rev-passi' });
  o.passi.forEach((p, i) => {
    const stato = statoPasso(p, o.conta);
    const b = el('button', { type: 'button', class: `rev-passo${p === o.attuale.passo ? ' attuale' : ''}`, 'data-passo': p, 'data-fuoco': `passo|${p}` },
      el('span', { class: 'rev-num', 'aria-hidden': 'true' }, String(i + 1)),
      el('span', { class: 'rev-nome' }, NOMI[p], stato ? el('span', { class: 'rev-stato' }, stato) : null));
    if (p === o.attuale.passo) b.setAttribute('aria-current', 'step');
    b.addEventListener('click', () => o.vai({ passo: p, sotto: null }));
    const voce = el('li', {}, b);
    if (p === o.attuale.passo && o.unita && o.unita.passo === p) voce.append(elencoUnita(o.unita));
    elenco.append(voce);
  });
  const conteggio = contatoreEl(o.conta, o.scelteRiprese);
  // sul telefono il menu è una riga «Passo n di N» che si apre
  const apriMenu = el('button', { type: 'button', class: 'rev-menu-tel', 'aria-controls': 'rev-menu-passi', 'aria-expanded': 'false' }, t('Passo {0} di {1}', indice + 1, o.passi.length), ' · ', NOMI[o.attuale.passo], ' · ', t('{0} di {1}', o.conta.fatti, o.conta.totale));
  apriMenu.addEventListener('click', () => { const aperto = menu.classList.toggle('aperto'); apriMenu.setAttribute('aria-expanded', String(aperto)); });
  menu.append(elenco, conteggio);

  const titolo = el('h3', { class: 'rev-titolo', id: 'rev-titolo-pagina', tabindex: '-1', 'data-fuoco': 'titolo-pagina' }, o.titolo);
  const indietro = el('button', { type: 'button', class: 'rev-indietro', 'data-fuoco': 'rev-indietro' }, '← ', t('Indietro'));
  indietro.disabled = !o.barra.indietro.attivo;
  indietro.addEventListener('click', o.barra.indietro.click);
  const avanti = o.barra.avanti
    ? el('button', { type: 'button', class: `rev-avanti${o.barra.avanti.primario ? ' primario' : ''}`, 'data-fuoco': 'rev-avanti' }, o.barra.avanti.testo, ' →')
    : null;
  avanti?.addEventListener('click', o.barra.avanti!.click);
  const barra = el('div', { class: 'rev-barra' }, indietro, ...o.barra.extra, avanti);
  return el('div', { class: 'rev-guscio' }, apriMenu, menu, el('div', { class: 'rev-pagina' }, titolo, ...o.pagina), barra);
}
