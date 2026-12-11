/**
 * I messaggi dei controlli (e gli avvisi) nascono in italiano dentro il motore e finiscono anche nei file xlsx,
 * che restano in italiano. Qui si riconoscono per modello e, solo sulla pagina, si rendono in inglese.
 * Un messaggio senza modello resta com'è.
 */
import { MODELLI } from './modelli';
import { Testo, type Arg } from './testo';

const COMPILATI = MODELLI.map(([it, en]) => {
  const pezzi = it.split(/\{\d+\}/);
  const ordine = [...it.matchAll(/\{(\d+)\}/g)].map((m) => Number(m[1]));
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp('^' + pezzi.map(escape).join('(.*?)') + '$', 's');
  return { it, en, re, ordine };
}).sort((a, b) => b.it.length - a.it.length);

const IN_INGLESE = new Map(MODELLI.map(([it, en]) => [it, en]));

/** Il messaggio come `Testo`: tradotto sulla pagina se ne è noto il modello, altrimenti com'è. */
export function messaggio(m: string): Testo {
  if (IN_INGLESE.has(m)) return new Testo(m);
  for (const c of COMPILATI) {
    if (c.ordine.length === 0) continue;
    const r = c.re.exec(m);
    if (!r) continue;
    const args: Arg[] = [];
    c.ordine.forEach((n, i) => { args[n] = sottomessaggio(r[i + 1] ?? ''); });
    return new Testo(c.it, args);
  }
  return new Testo(m);
}

/** I pezzi di un messaggio possono essere a loro volta messaggi (per esempio il motivo di una data non valida). */
function sottomessaggio(s: string): Arg {
  const nudo = s.trim();
  if (nudo === '') return s;
  const t = messaggio(nudo);
  if (t.args.length === 0 && !IN_INGLESE.has(nudo)) return s;
  return new Testo(s.replace(nudo, '{0}'), [t]);
}
