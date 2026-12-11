// Testi della pagina in due lingue. La chiave è il testo italiano (con segnaposto {0}, {1}…): l'italiano resta la lingua
// dei dati e dei file; l'inglese cambia solo ciò che si legge nella pagina. Un testo senza traduzione resta in italiano.
import { EN } from './en';

export type Lingua = 'it' | 'en';
export type Arg = string | number | Testo;

export class Testo {
  constructor(readonly chiave: string, readonly args: readonly Arg[] = []) {}
  rendi(lingua: Lingua): string {
    const base = lingua === 'en' ? (EN[this.chiave] ?? this.chiave) : this.chiave;
    return base.replace(/\{(\d+)\}/g, (_, i: string) => {
      const a = this.args[Number(i)];
      return a instanceof Testo ? a.rendi(lingua) : typeof a === 'number' ? a.toLocaleString(lingua === 'en' ? 'en' : 'it') : String(a ?? '');
    });
  }
  /** L'italiano: così il testo si può usare ovunque serva una stringa. */
  toString(): string {
    return this.rendi('it');
  }
}

export const t = (chiave: string, ...args: Arg[]): Testo => new Testo(chiave, args);

/** «3 fascicoli» / «1 fascicolo»: il numero davanti a una delle due forme, entrambe traducibili. */
export const plurale = (n: number, uno: string, molti: string): Testo => new Testo('{0} ' + (n === 1 ? uno : molti), [n]);

/** Unisce dei testi con un separatore, ciascuno traducibile per conto suo. */
export const unisci = (parti: Arg[], separatore: string): Testo => new Testo(parti.map((_, i) => `{${i}}`).join(separatore), parti);
