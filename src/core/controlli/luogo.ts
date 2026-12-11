import type { Regole } from '../regole';
import type { Campo, Certezza, Esito, RisultatoControllo } from '../tipi';
import { dividiFuoriParentesi } from './testo';

/** Oltre questo numero di voci il campo è segnalato una volta sola, senza esaminare le voci. */
const MAX_VOCI = 40;

/** Nomi di santa: «S. Maria» → Santa Maria. Gli altri nomi sono maschili (San, Sant'). */
const NOMI_FEMMINILI = ['Maria', 'Agata', 'Lucia', 'Caterina', 'Anna', 'Giulia', 'Margherita', 'Agnese', 'Croce'];

/** «S. Offizio», «S. Uffizio», «S. Ufficio»: istituzioni, non luoghi. */
const ISTITUZIONE = /(?:^|[\s(])S\.\s*(?:Offizio|Uffizio|Ufficio)\b/i;
const ABBREVIAZIONE = /(^|[\s(])S\.\s*(?=\p{L})/giu;
const VOCALE = /^[AEIOUÀÈÉÌÒÙ]/i;

/** Forme note: chiavi e valori della lista (un valore è una forma normalizzata, quindi nota). */
const cache = new WeakMap<Record<string, string>, Set<string>>();
function formeNote(luoghi: Record<string, string>): Set<string> {
  let s = cache.get(luoghi);
  if (!s) {
    s = new Set([...Object.keys(luoghi), ...Object.values(luoghi)]);
    cache.set(luoghi, s);
  }
  return s;
}

/** Segue le correzioni fino alla forma finale (con protezione dai cicli). */
function risolvi(forma: string, luoghi: Record<string, string>): string {
  let f = forma;
  const viste = new Set<string>();
  while (Object.hasOwn(luoghi, f) && !viste.has(f)) {
    viste.add(f);
    const prossima = luoghi[f] as string;
    if (prossima === f) break;
    f = prossima;
  }
  return f;
}

/** Vero se la forma è nella lista dei luoghi, così com'è o con «S.» sciolto (come fa `controllaLuoghi`). */
export function luogoNoto(forma: string, luoghi: Record<string, string>): boolean {
  const note = formeNote(luoghi);
  return note.has(forma) || note.has(espandiSanto(forma));
}

function espandiSanto(voce: string): string {
  return voce.replace(ABBREVIAZIONE, (_t, prima: string, offset: number, intero: string) => {
    const resto = intero.slice(offset + _t.length);
    const nome = /^\p{L}+/u.exec(resto)?.[0] ?? '';
    if (NOMI_FEMMINILI.includes(nome)) return VOCALE.test(nome) ? `${prima}Sant'` : `${prima}Santa `;
    return VOCALE.test(nome) ? `${prima}Sant'` : `${prima}San `;
  });
}

/**
 * Controlla un campo di luoghi (separatore `|`): `luoghiCitati` o `luogoProduzione`.
 * Non ordina e non toglie duplicati: l'ordine di `luogoProduzione` è significativo e il resto spetta al motore.
 * `valore` contiene solo le correzioni sicure; le proposte probabili restano negli esiti.
 */
export function controllaLuoghi(valore: string, regole: Regole, campo: Campo = 'luoghiCitati'): RisultatoControllo {
  const esiti: Esito[] = [];
  const segnala = (regola: string, prima: string, dopo: string | null, certezza: Certezza, messaggio: string) =>
    esiti.push({ campo, prima, dopo, regola, certezza, messaggio });
  if (valore.trim() === '') return { valore, esiti };

  let profondita = 0;
  let sbilanciato = false;
  for (const c of valore) {
    if (c === '(') profondita++;
    else if (c === ')' && --profondita < 0) sbilanciato = true;
  }
  if (sbilanciato || profondita !== 0) {
    segnala('luogo.parentesi', valore, null, 'dubbia', 'Parentesi non bilanciate: luoghi non controllati.');
    return { valore, esiti };
  }

  const voci = dividiFuoriParentesi(valore);
  const pieni = voci.filter((v) => v !== '').length;
  if (pieni > MAX_VOCI) {
    segnala('luogo.molti', valore, null, 'dubbia', `Segnalazione: campo con ${pieni} luoghi, voci non controllate una per una.`);
    return { valore, esiti };
  }

  const { luoghi } = regole;
  const note = formeNote(luoghi);
  let cambiato = false;
  const nuove = voci.map((voce) => {
    if (voce === '') return voce;
    if (ISTITUZIONE.test(voce)) {
      segnala('luogo.istituzione', voce, null, 'dubbia', 'Sembra un’istituzione (Sant’Offizio), non un luogo.');
      return voce;
    }
    if (Object.hasOwn(regole.luoghiEsteriAmbigui ?? {}, voce)) {
      const proposta = (regole.luoghiEsteriAmbigui as Record<string, string>)[voce] as string;
      segnala('luogo.estero-ambiguo', voce, proposta, 'dubbia', `«${voce}» può essere una città italiana o estera: se è estera, nome nella lingua del paese e nome italiano tra parentesi: «${proposta}». Va disambiguato.`);
      return voce;
    }
    if (Object.hasOwn(luoghi, voce)) {
      const finale = risolvi(voce, luoghi);
      if (finale === voce) return voce;
      if (Object.hasOwn(regole.luoghiEsteri ?? {}, voce)) {
        // solo proposta: la forma composta («Paris (Parigi)») può non esistere nel portale e diventerebbe un'entità nuova
        segnala('luogo.estero', voce, finale, 'dubbia', `Toponimo estero: nome nella lingua del paese e nome italiano tra parentesi: «${finale}». Solo proposta: la forma può non esistere ancora nel portale.`);
        return voce;
      }
      segnala('luogo.lista', voce, finale, 'sicura', 'Forma normalizzata secondo la lista dei luoghi.');
      cambiato = true;
      return finale;
    }
    if (note.has(voce)) return voce;
    const espansa = espandiSanto(voce);
    if (espansa !== voce) {
      if (note.has(espansa)) {
        const finale = risolvi(espansa, luoghi);
        segnala('luogo.santo', voce, finale, 'sicura', 'Abbreviazione «S.» sciolta: forma presente nella lista dei luoghi.');
        cambiato = true;
        return finale;
      }
      segnala('luogo.santo', voce, espansa, 'probabile', 'Abbreviazione «S.» da sciogliere: la forma proposta non è nella lista dei luoghi.');
      return voce;
    }
    segnala('luogo.sconosciuto', voce, null, 'dubbia', 'Il luogo non è nella lista dei luoghi.');
    return voce;
  });

  return { valore: cambiato ? nuove.join('|') : valore, esiti };
}
