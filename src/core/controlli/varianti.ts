// Varianti quasi identiche nello stesso foglio: una voce rara molto simile a una voce comune è forse un refuso.

/** Minuscole, senza accenti né segni diacritici, spazi e punteggiatura (`'’,.`) normalizzati. */
export function chiaveVariante(voce: string): string {
  return voce
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[’‘`']/g, ' ')
    .replace(/[,.;:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Distanza di edit, interrotta appena supera `limite` (restituisce `limite + 1`). */
function distanza(a: string, b: string, limite: number): number {
  if (Math.abs(a.length - b.length) > limite) return limite + 1;
  let prec = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const corr = [i];
    let minimo = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min((prec[j] as number) + 1, (corr[j - 1] as number) + 1, (prec[j - 1] as number) + (a[i - 1] === b[j - 1] ? 0 : 1));
      corr.push(v);
      if (v < minimo) minimo = v;
    }
    if (minimo > limite) return limite + 1;
    prec = corr;
  }
  return prec[b.length] as number;
}

/** «Paolo V» e «Paolo VI», «Bolla 12» e «Bolla 13» non sono refusi: cambia solo il numero finale. */
const senzaNumeraleFinale = (k: string): string => k.replace(/\s+(?:[ivxlcdm]+|\d+)$/, '');
const haNumeraleFinale = (k: string): boolean => senzaNumeraleFinale(k) !== k;

interface CoppiaVariante {
  rara: string;
  comune: string;
}

/**
 * `voci`: voce distinta → occorrenze nel foglio. Coppia se stessa chiave piegata; con `distanza: true` anche distanza di edit
 * ≤ 1 (≤ 2 se la voce più corta ha almeno 12 caratteri) con la rara ≤ 2 volte e la comune almeno 3 volte più frequente.
 */
export function trovaVarianti(voci: Map<string, number>, opzioni: { distanza?: boolean } = {}): CoppiaVariante[] {
  const coppie: CoppiaVariante[] = [];
  const chiavi = new Map<string, string>();
  for (const v of voci.keys()) chiavi.set(v, chiaveVariante(v));

  // stessa chiave piegata: la meno frequente (a parità, l'ultima in ordine alfabetico) è la rara
  const perChiave = new Map<string, string[]>();
  for (const [v, k] of chiavi) perChiave.set(k, [...(perChiave.get(k) ?? []), v]);
  const dentroGruppo = new Set<string>();
  for (const gruppo of perChiave.values()) {
    if (gruppo.length < 2) continue;
    const ordinati = [...gruppo].sort((a, b) => (voci.get(b) as number) - (voci.get(a) as number) || a.localeCompare(b));
    const comune = ordinati[0] as string;
    for (const rara of ordinati.slice(1)) {
      coppie.push({ rara, comune });
      dentroGruppo.add(rara);
    }
  }

  // distanza di edit: spenta di default (validazione su Modena: 13 % di precisione, troppi cognomi diversi per una lettera)
  if (opzioni.distanza !== true) return coppie;
  const comuni = new Map<string, string[]>();
  for (const [v, n] of voci) {
    if (n < 3) continue;
    const k = chiavi.get(v) as string;
    const gruppo = `${k.length}|${k[0] ?? ''}`;
    comuni.set(gruppo, [...(comuni.get(gruppo) ?? []), v]);
  }
  for (const [rara, n] of voci) {
    if (n > 2 || dentroGruppo.has(rara)) continue;
    const kr = chiavi.get(rara) as string;
    if (kr.length < 5) continue;
    let trovata: string | null = null;
    for (let l = kr.length - 2; l <= kr.length + 2 && trovata === null; l++) {
      for (const c of comuni.get(`${l}|${kr[0] ?? ''}`) ?? []) {
        if ((voci.get(c) as number) < 3 * n) continue;
        const kc = chiavi.get(c) as string;
        if (kc === kr) continue;
        if ((haNumeraleFinale(kr) || haNumeraleFinale(kc)) && senzaNumeraleFinale(kr) === senzaNumeraleFinale(kc)) continue;
        const limite = Math.min(kr.length, kc.length) >= 12 ? 2 : 1;
        if (distanza(kr, kc, limite) <= limite) {
          trovata = c;
          break;
        }
      }
    }
    if (trovata !== null) coppie.push({ rara, comune: trovata });
  }
  return coppie;
}
