// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../src/ui/stile.css', import.meta.url), 'utf8');

describe('stile della Revisione', () => {
  it('la casella di selezione ha un’area di tocco di almeno 44 px, anche se il quadratino è piccolo', () => {
    const regola = css.match(/\.sel-etichetta \{([^}]*)\}/)![1]!;
    const m = regola.match(/padding: *\.(\d+)rem/)!;
    const lato = 1.15 + 2 * Number(`0.${m[1]}`); // quadratino (rem) + imbottitura sui due lati
    expect(lato * 16).toBeGreaterThanOrEqual(44);
  });

  it('i corpi di testo sono pochi: una scala, non quattordici misure', () => {
    const misure = new Set([...css.matchAll(/font-size: *([^;}]+)/g)].map((x) => x[1]!.trim()));
    expect(misure.size).toBeLessThanOrEqual(8); // 6 gradini + var() + inherit
    for (const m of misure) expect(m).toMatch(/^(var\(--c[1-6]\)|inherit|0|100%|1em|\.?\d*\.?\d+(rem|em|px)|[a-z-]+)$/);
  });

  it('i pezzi solo-telefono sono nascosti di norma e compaiono sotto i 36 rem', () => {
    expect(css).toMatch(/\.solo-telefono \{ display: none/);
    expect(css).toMatch(/@media \(max-width: 36rem\) \{[^@]*\.solo-telefono/);
  });

  it('il vecchio layout a due colonne non c’è più', () => {
    for (const via of ['.mappa-colonne', '.con-pannello', '.mappa-pannello', '.un-tipo', '@container', 'container-type', '.chip-busta', '.filtro-buste']) expect(css, via).not.toContain(via);
    expect(css).not.toMatch(/\.filtro-attivo|\.vai-elenco/);
  });

  // il blocco che si apre a `inizio` (fino alla graffa che lo chiude)
  const blocco = (inizio: string): string => {
    const i = css.indexOf(inizio);
    expect(i, inizio).toBeGreaterThanOrEqual(0);
    let livello = 0;
    for (let j = css.indexOf('{', i); j < css.length; j++) {
      if (css[j] === '{') livello++;
      else if (css[j] === '}' && --livello === 0) return css.slice(i, j + 1);
    }
    throw new Error(`blocco non chiuso: ${inizio}`);
  };

  describe('una colonna: striscia delle buste, voci dei tipi, righe dense (9/12)', () => {
    it('sotto i 62 rem un caso nella voce sta su due colonne, con le azioni sotto i valori: basta la regola generale', () => {
      expect(css).toMatch(/@media \(max-width: 62rem\) \{ \.caso \{ grid-template-columns: 1\.6rem 1fr; \} \.caso > :nth-child\(n\+3\) \{ grid-column: 2; \}/);
      // le colonne della voce si danno solo sopra i 62 rem: sotto vale quella generale, senza ripeterla
      const fuoriDalLargo = css.replace(blocco('@media (min-width: 62.01rem) {'), '');
      expect(fuoriDalLargo).not.toMatch(/\.tipo-pannello \.caso \{[^}]*grid-template-columns/);
    });
  });

  describe('colori: contrasti dei due temi', () => {
    // i token di un blocco `selettore { --nome: #rrggbb; … }`
    const token = (selettore: string): Record<string, string> => {
      const corpo = css.slice(css.indexOf(`${selettore} {`)).match(/\{([^}]*)\}/)![1]!;
      return Object.fromEntries([...corpo.matchAll(/(--[\w-]+): *(#[0-9a-f]{3,6})\b/gi)].map((m) => [m[1]!, m[2]!.toLowerCase()]));
    };
    const chiaro = token(':root');
    const temi = { chiaro, notturno: { ...chiaro, ...token(':root[data-tema="notturno"]') } };

    const canali = (hex: string): number[] => {
      const h = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1);
      return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    };
    const luminanza = (hex: string) => { const [r, g, b] = canali(hex); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
    const contrasto = (a: string, b: string) => { const [x, y] = [luminanza(a), luminanza(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
    const chiarezzaOklab = (hex: string) => {
      const [r, g, b] = canali(hex);
      const l = Math.cbrt(0.4122214708 * r! + 0.5363325363 * g! + 0.0514459929 * b!);
      const m = Math.cbrt(0.2119034982 * r! + 0.6806995451 * g! + 0.1073969566 * b!);
      const s = Math.cbrt(0.0883024619 * r! + 0.2817188376 * g! + 0.6299787005 * b!);
      return 0.2104542553 * l + 0.793617993 * m - 0.0040720468 * s;
    };

    const testi: [string, string][] = [
      ['--testo', '--sfondo'], ['--discreto', '--velo2'], ['--accento', '--sfondo'], ['--accento', '--accento-velo'],
      ['--su-accento', '--accento-fondo'], ['--su-accento', '--accento-hover'], ['--ok', '--ok-velo'], ['--ok', '--sfondo'],
      ['--ok-testo', '--ok-velo'], ['--tolta-testo', '--tolta-velo'], ['--ambra', '--ambra-velo'], ['--info', '--info-velo'], ['--errore', '--sfondo'],
    ];
    for (const [nome, t] of Object.entries(temi)) {
      it(`${nome}: il testo si legge (≥ 4,5:1)`, () => {
        for (const [a, b] of testi) expect(contrasto(t[a]!, t[b]!), `${a} su ${b}`).toBeGreaterThanOrEqual(4.5);
      });
      it(`${nome}: i bordi dei controlli si vedono (≥ 3:1)`, () => {
        for (const fondo of ['--sfondo', '--pannello']) expect(contrasto(t['--bordo-forte']!, t[fondo]!), `--bordo-forte su ${fondo}`).toBeGreaterThanOrEqual(3);
      });
      it(`${nome}: i tre livelli di certezza si distinguono anche senza vedere il colore`, () => {
        const livelli = ['--livello-sicura', '--livello-probabile', '--livello-dubbia'];
        for (const l of livelli) expect(contrasto(t[l]!, t['--pannello']!), `${l} su --pannello`).toBeGreaterThanOrEqual(3);
        const chiarezze = livelli.map((l) => chiarezzaOklab(t[l]!));
        for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) expect(Math.abs(chiarezze[i]! - chiarezze[j]!), `${livelli[i]} e ${livelli[j]}`).toBeGreaterThanOrEqual(0.06);
      });
    }

    it('barra e legenda usano i livelli di certezza, con uno spazio tra i segmenti', () => {
      for (const [classe, livello] of [['sicure', 'sicura'], ['probabili', 'probabile'], ['dubbie', 'dubbia']]) {
        expect(css).toMatch(new RegExp(`\\.seg\\.${classe}, \\.legenda \\.${classe} \\.chiave \\{ background: var\\(--livello-${livello}\\)`));
      }
      expect(css).toMatch(/\.barra-comp \{[^}]*gap: 2px/);
    });
  });
});

describe('telefono: bersagli da toccare', () => {
  it('la casella «Solo controllo» non è un quadratino di 12 px', () => {
    const regola = css.match(/\.opzione input \{([^}]*)\}/)![1]!;
    const lato = Number(regola.match(/width: *([\d.]+)rem/)![1]);
    expect(lato * 16).toBeGreaterThanOrEqual(20);
    expect(Number(regola.match(/height: *([\d.]+)rem/)![1])).toBe(lato);
  });
  it('i pulsanti IT/EN hanno almeno 44 px anche in larghezza dove il puntatore è «grosso»', () => {
    const blocco = css.match(/@media \(pointer: coarse\), \(max-width: 62rem\) \{([\s\S]*?)\n\}/)![1]!;
    expect(blocco).toMatch(/header \.lingua button \{[^}]*min-width: *2\.75rem/);
  });
});

describe('marchio nell\u2019intestazione', () => {
  it('nel tema notturno il marchio non è schiarito: ha già il suo sfondo', () => {
    expect(css).not.toMatch(/data-tema="notturno"\] header \.logo/);
  });
});
