// La lingua della pagina e il suo aggiornamento: ogni testo creato con `t()` si ricorda e si rende di nuovo nella lingua scelta.
import { Testo, type Lingua } from './testo';

const CHIAVE_MEMORIA = 'correttore-tab-lingua';
const testiNodi = new WeakMap<Node, Testo>();
const testiAttributi = new WeakMap<Element, Record<string, Testo>>();
let corrente: Lingua = 'it';
const ascoltatori = new Set<(l: Lingua) => void>();

export const lingua = (): Lingua => corrente;
export const registraNodo = (n: Node, testo: Testo): void => { testiNodi.set(n, testo); };
export function registraAttributo(e: Element, nome: string, testo: Testo): void {
  testiAttributi.set(e, { ...(testiAttributi.get(e) ?? {}), [nome]: testo });
}

/** Scrive un testo in un elemento (al posto di `textContent`) ricordandolo per i cambi di lingua. */
export function imposta(e: Element, testo: Testo | string): void {
  e.textContent = testo instanceof Testo ? testo.rendi(corrente) : testo;
  if (testo instanceof Testo && e.firstChild) testiNodi.set(e.firstChild, testo);
}

/** Rende di nuovo, nella lingua corrente, tutti i testi registrati sotto `radice`. */
function ritraduci(radice: Node): void {
  const walker = document.createTreeWalker(radice, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n: Node | null = walker.currentNode; n; n = walker.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) {
      const testo = testiNodi.get(n);
      if (testo) n.nodeValue = testo.rendi(corrente);
    } else {
      const attr = testiAttributi.get(n as Element);
      if (attr) for (const [k, v] of Object.entries(attr)) (n as Element).setAttribute(k, v.rendi(corrente));
    }
  }
}

export function leggiLinguaSalvata(): Lingua {
  try {
    return localStorage.getItem(CHIAVE_MEMORIA) === 'en' ? 'en' : 'it';
  } catch {
    return 'it';
  }
}

export function impostaLingua(l: Lingua, radice?: Node): void {
  corrente = l;
  try { localStorage.setItem(CHIAVE_MEMORIA, l); } catch { /* memoria non disponibile: la scelta vale per questa visita */ }
  document.documentElement.lang = l;
  if (radice) ritraduci(radice);
  for (const a of ascoltatori) a(l);
}

export const alCambioLingua = (f: (l: Lingua) => void): void => { ascoltatori.add(f); };
