// Concordanza del supporto materiale con la tipologia (Guida, colonna G: «aggettivo concordato in genere e numero»).
import type { Campo, Esito } from '../tipi';

type Genere = 'm' | 'f';
type Numero = 's' | 'p';
type Aggettivo = 'cartaceo' | 'papiraceo' | 'pergamenaceo' | 'membranaceo';

const RADICE: Record<Aggettivo, string> = { cartaceo: 'cartace', papiraceo: 'papirace', pergamenaceo: 'pergamenace', membranaceo: 'membranace' };
const FLESSA = /^(cartace|papirace|pergamenace|membranace)([oaie])$/;

/** Il sostantivo della tipologia (prima parola) con genere e numero. */
const LEMMI: Record<string, { genere: Genere; numero: Numero }> = {};
for (const [s, p, g] of [
  ['registro', 'registri', 'm'], ['fascicolo', 'fascicoli', 'm'], ['volume', 'volumi', 'm'], ['codice', 'codici', 'm'],
  ['rotolo', 'rotoli', 'm'], ['foglio', 'fogli', 'm'], ['manoscritto', 'manoscritti', 'm'], ['stampato', 'stampati', 'm'],
  ['faldone', 'faldoni', 'm'], ['filza', 'filze', 'f'], ['carta', 'carte', 'f'], ['busta', 'buste', 'f'],
] as const) {
  LEMMI[s] = { genere: g, numero: 's' };
  LEMMI[p] = { genere: g, numero: 'p' };
}

export function lemmaTipologia(tipologia: string): { genere: Genere; numero: Numero } | null {
  const parola = tipologia.trim().toLowerCase().split(/\s+/)[0] ?? '';
  return Object.hasOwn(LEMMI, parola) ? (LEMMI[parola] as { genere: Genere; numero: Numero }) : null;
}

export function formaAttesa(aggettivo: Aggettivo, genere: Genere, numero: Numero): string {
  const fine = numero === 's' ? (genere === 'm' ? 'o' : 'a') : genere === 'm' ? 'i' : 'e';
  return RADICE[aggettivo] + fine;
}

/** L'aggettivo di una forma flessa («cartacee» → `cartaceo`); `null` se non è uno dei quattro. */
export function aggettivoDi(voce: string): Aggettivo | null {
  const m = FLESSA.exec(voce.trim().toLowerCase());
  if (!m) return null;
  return (Object.keys(RADICE) as Aggettivo[]).find((a) => RADICE[a] === m[1]) ?? null;
}

export const èFormaDelSupporto = (voce: string): boolean => FLESSA.test(voce.trim().toLowerCase());

/** Le voci di `supporto` (separate da «; ») che non concordano con la tipologia, con la forma attesa. */
export function controllaConcordanza(tipologia: string, supporto: string): { valore: string; esiti: Esito[] } {
  const lemma = lemmaTipologia(tipologia);
  if (!lemma || supporto.trim() === '') return { valore: supporto, esiti: [] };
  const esiti: Esito[] = [];
  const voci = supporto.split(';').map((v) => v.trim());
  const nuove = voci.map((voce) => {
    const agg = aggettivoDi(voce);
    if (!agg) return voce;
    const attesa = formaAttesa(agg, lemma.genere, lemma.numero);
    if (attesa === voce) return voce;
    esiti.push({
      campo: 'supportoMateriale' as Campo, prima: voce, dopo: attesa, regola: 'supporto.concordanza', certezza: 'probabile',
      messaggio: `Il supporto va concordato con «${tipologia.trim()}»: «${attesa}».`,
    });
    return attesa;
  });
  return { valore: esiti.length > 0 ? nuove.join('; ') : supporto, esiti };
}
