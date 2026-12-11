// Piccolo costruttore di elementi: i dati dell'utente entrano nel DOM solo come testo (mai come HTML).
// I testi della pagina (`t()`) si ricordano, così il cambio di lingua li rende di nuovo.
import { Testo } from '../i18n/testo';
import { lingua, registraAttributo, registraNodo } from '../i18n/lingua';

export type Figlio = Node | string | Testo | null | undefined;
type Proprieta = Record<string, string | Testo>;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  proprieta: Proprieta = {},
  ...figli: Figlio[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(proprieta)) {
    if (v instanceof Testo) { e.setAttribute(k, v.rendi(lingua())); registraAttributo(e, k, v); } else e.setAttribute(k, v);
  }
  for (const f of figli) {
    if (f === null || f === undefined) continue;
    if (f instanceof Testo) { const n = document.createTextNode(f.rendi(lingua())); registraNodo(n, f); e.append(n); } else e.append(f);
  }
  return e;
}
