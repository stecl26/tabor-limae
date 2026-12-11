// Il pulsante per scaricare: l'azione principale sempre in vista, gli altri file in un menu a fianco.
import { el } from './dom';
import { t, type Testo } from '../i18n/testo';

export interface VoceMenu {
  testo: Testo;
  /** Una riga che dice che cosa contiene il file. */
  aiuto: Testo;
  click: () => void;
  /** Una classe in più per la voce (per esempio per mostrarla solo sul telefono). */
  classe?: string;
}

interface OpzioniPulsante {
  /** Da che parte si apre il menu: in alto per la barra fissa in basso. */
  verso?: 'su' | 'giu';
  disabilitato?: boolean;
  /** Per ritrovare il pulsante dopo che la pagina è stata ridisegnata. */
  fuoco?: string;
}

const FRECCIA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

export function pulsanteScarica(principale: { testo: Testo; click: () => void }, voci: VoceMenu[], opzioni: OpzioniPulsante = {}): HTMLElement {
  const radice = el('div', { class: `scarica-menu${opzioni.verso === 'giu' ? ' giu' : ''}` });
  const primo = el('button', { type: 'button', class: 'primario', ...(opzioni.fuoco ? { 'data-fuoco': opzioni.fuoco } : {}) }, principale.testo);
  primo.addEventListener('click', principale.click);
  primo.disabled = opzioni.disabilitato === true;
  radice.append(primo);
  if (voci.length === 0) return radice;

  const menu = el('div', { class: 'menu', role: 'menu', hidden: '' });
  const freccia = el('button', { type: 'button', class: 'primario freccia', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': t('Altri file da scaricare'), title: t('Altri file da scaricare') });
  freccia.innerHTML = FRECCIA;
  freccia.disabled = opzioni.disabilitato === true;
  const voceEl = voci.map((v) => {
    const b = el('button', { type: 'button', role: 'menuitem', class: `voce-menu${v.classe ? ` ${v.classe}` : ''}` }, el('strong', {}, v.testo), el('span', { class: 'nota' }, v.aiuto));
    b.addEventListener('click', () => { chiudi(); v.click(); });
    return b;
  });
  menu.append(...voceEl);

  const apri = () => { menu.hidden = false; freccia.setAttribute('aria-expanded', 'true'); voceEl[0]?.focus(); };
  const chiudi = (restituisciFuoco = false) => {
    menu.hidden = true;
    freccia.setAttribute('aria-expanded', 'false');
    if (restituisciFuoco) freccia.focus();
  };
  freccia.addEventListener('click', () => (menu.hidden ? apri() : chiudi()));
  menu.addEventListener('keydown', (ev) => {
    const i = voceEl.indexOf(document.activeElement as HTMLButtonElement);
    if (ev.key === 'Escape') { ev.preventDefault(); chiudi(true); }
    else if (ev.key === 'ArrowDown') { ev.preventDefault(); voceEl[(i + 1) % voceEl.length]?.focus(); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); voceEl[(i - 1 + voceEl.length) % voceEl.length]?.focus(); }
    else if (ev.key === 'Tab') chiudi();
  });
  // un clic fuori dal pulsante chiude il menu; il controllo si stacca da sé quando la pagina viene rifatta
  const fuori = (ev: Event) => {
    if (!radice.isConnected) { document.removeEventListener('pointerdown', fuori); return; }
    if (!menu.hidden && !radice.contains(ev.target as Node)) chiudi();
  };
  document.addEventListener('pointerdown', fuori);
  radice.append(freccia, menu);
  return radice;
}
