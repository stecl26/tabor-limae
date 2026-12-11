// Prima di accettare in blocco un caso «di identità» (lo stesso nome può coprire soggetti diversi, e la forma
// corretta sarebbe sbagliata per alcuni) si chiede conferma, dicendo dove e quanto si decide.
import type { Caso } from '../core/casi';
import { lingua } from '../i18n/lingua';
import { plurale, t } from '../i18n/testo';
import { el } from './dom';
import { effettoDelGruppo } from './revisione-navigazione';
import { nomeBusta } from './revisione-vista';

type RispostaConferma = 'tutti' | 'uno-per-uno' | 'annulla';
const BUSTE_ELENCATE = 6;
let contatore = 0;

export function chiediConferma(
  radice: HTMLElement,
  o: { casi: Caso[]; buste: ReadonlySet<string | null>; verbo: 'accetta' | 'mantieni'; tornaFuoco: string; /** La forma scritta dal curatore: è quella che il dialogo dice di scrivere, al posto della proposta. */ scritta?: string },
): Promise<RispostaConferma> {
  const { fascicoli, buste } = effettoDelGruppo(o.casi, o.buste);
  const nomi = buste.slice(0, BUSTE_ELENCATE).map((b) => { const n = nomeBusta(b); return typeof n === 'string' ? n : n.rendi(lingua()); }).join(', ');
  const altre = buste.length - BUSTE_ELENCATE;
  const verbo = o.verbo === 'accetta' ? t('Accetta') : t('Mantieni');
  const id = `rev-conferma-${++contatore}`;
  // con le buste scelte (la pagina di una busta) la decisione vale solo per i loro fascicoli, e il dialogo lo dice
  const titolo = el('p', { id, class: 'rev-conferma-titolo' },
    o.buste.size > 0 ? t('{0} solo in {1}', verbo, nomi) : t('{0} in {1}: {2}', verbo, plurale(buste.length, 'busta', 'buste'), nomi),
    altre > 0 ? t(' e altre {0}', altre) : '', ' · ', plurale(fascicoli, 'fascicolo', 'fascicoli'));
  const proposta = o.scritta ?? (o.casi.length === 1 ? o.casi[0]!.proposta : null);
  const spiegazione = el('p', { class: 'nota' }, proposta
    ? t('Scrive «{0}» in {1}. Se sotto lo stesso nome ci sono soggetti diversi, in alcuni la forma sarebbe sbagliata.', proposta, plurale(fascicoli, 'fascicolo', 'fascicoli'))
    : t('Scrive la proposta di ogni caso in {0}. Se sotto lo stesso nome ci sono soggetti diversi, in alcuni la forma sarebbe sbagliata.', plurale(fascicoli, 'fascicolo', 'fascicoli')));
  const unoPerUno = el('button', { type: 'button', class: 'primario' }, t('Decidi uno per uno'));
  const tutti = el('button', { type: 'button' }, o.verbo === 'accetta' ? t('Accetta in tutti') : t('Mantieni in tutti'));
  const annulla = el('button', { type: 'button', class: 'collegamento' }, t('Annulla{0}', '')); // «Annulla» da solo in inglese è «Undo»: qui vuol dire «Cancel»
  spiegazione.id = `${id}-testo`;
  const dialogo = el('div', { class: 'rev-conferma', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id, 'aria-describedby': spiegazione.id }, titolo, spiegazione, el('div', { class: 'azioni' }, unoPerUno, tutti, annulla));
  radice.dispatchEvent(new CustomEvent('rev-chiudi-conferme')); // un solo dialogo alla volta
  return new Promise((ok) => {
    // modale: il resto della pagina non risponde finché non si sceglie
    const inerti = [...radice.children].filter((x) => !x.hasAttribute('inert')) as HTMLElement[];
    for (const x of inerti) x.setAttribute('inert', '');
    const chiudi = (r: RispostaConferma) => {
      radice.removeEventListener('rev-chiudi-conferme', daFuori);
      for (const x of inerti) x.removeAttribute('inert');
      dialogo.remove();
      radice.querySelector<HTMLElement>(`[data-fuoco="${CSS.escape(o.tornaFuoco)}"]`)?.focus({ preventScroll: true });
      ok(r);
    };
    const daFuori = () => chiudi('annulla');
    radice.addEventListener('rev-chiudi-conferme', daFuori);
    unoPerUno.addEventListener('click', () => chiudi('uno-per-uno'));
    tutti.addEventListener('click', () => chiudi('tutti'));
    annulla.addEventListener('click', () => chiudi('annulla'));
    dialogo.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); chiudi('annulla'); } });
    radice.append(dialogo);
    unoPerUno.focus({ preventScroll: true }); // il pulsante più prudente: non decide niente in blocco
  });
}
