// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { EN } from '../src/i18n/en';
import { impostaLingua, imposta } from '../src/i18n/lingua';
import { plurale, t, unisci } from '../src/i18n/testo';
import { el } from '../src/ui/dom';
import { messaggio } from '../src/i18n/messaggi';
import { MODELLI } from '../src/i18n/modelli';

describe('Testo', () => {
  it('in italiano rende la chiave con i valori', () => {
    expect(t('Foglio «{0}»', 'Napoli').rendi('it')).toBe('Foglio «Napoli»');
  });
  it('in inglese traduce, ma i nomi dell’utente restano come sono', () => {
    expect(t('Foglio «{0}»', 'Napoli').rendi('en')).toBe('Sheet “Napoli”');
  });
  it('senza traduzione resta in italiano', () => {
    expect(t('Frase mai tradotta {0}', 3).rendi('en')).toBe('Frase mai tradotta 3');
  });
  it('i testi annidati si rendono nella lingua scelta', () => {
    expect(t('{0} in {1}', plurale(2, 'caso', 'casi'), plurale(1, 'fascicolo', 'fascicoli')).rendi('en')).toBe('2 cases in 1 case file');
    expect(unisci([t('{0} decisioni', 4), t('{0} luoghi con una scelta', 2)], '; ').rendi('en')).toBe('4 decisions; 2 places with a choice');
  });
  it('il plurale italiano', () => {
    expect(plurale(1, 'fascicolo', 'fascicoli').rendi('it')).toBe('1 fascicolo');
    expect(plurale(0, 'fascicolo', 'fascicoli').rendi('it')).toBe('0 fascicoli');
  });
  it('ogni traduzione conserva gli stessi segnaposto della chiave', () => {
    const segnaposto = (s: string) => (s.match(/\{\d+\}/g) ?? []).sort().join();
    for (const [k, v] of Object.entries(EN)) expect(segnaposto(v), k).toBe(segnaposto(k));
  });
});

describe('cambio di lingua nella pagina', () => {
  it('ritraduce testi e attributi, non i nomi', () => {
    impostaLingua('it');
    const radice = el('div', {}, el('h2', {}, t('Anteprima')), el('input', { 'aria-label': t('Forma corretta') }), el('p', {}, t('File scelto: {0}', 'Napoli.xlsx')));
    document.body.append(radice);
    impostaLingua('en', radice);
    expect(radice.querySelector('h2')!.textContent).toBe('Preview');
    expect(radice.querySelector('input')!.getAttribute('aria-label')).toBe('Correct form');
    expect(radice.querySelector('p')!.textContent).toBe('File chosen: Napoli.xlsx');
    expect(document.documentElement.lang).toBe('en');
    impostaLingua('it', radice);
    expect(radice.querySelector('h2')!.textContent).toBe('Anteprima');
  });
  it('imposta() ricorda il testo per i cambi successivi', () => {
    impostaLingua('it');
    const p = el('p');
    document.body.append(p);
    imposta(p, t('Analisi completata.'));
    impostaLingua('en', p);
    expect(p.textContent).toBe('Analysis complete.');
    impostaLingua('it');
  });
});

describe('imposta con la lingua già inglese', () => {
  it('scrive subito in inglese e ritraduce al ritorno', () => {
    impostaLingua('en');
    const p = el('p');
    document.body.append(p);
    imposta(p, t('File scelto: {0}', 'a.xlsx'));
    expect(p.textContent).toBe('File chosen: a.xlsx');
    impostaLingua('it', p);
    expect(p.textContent).toBe('File scelto: a.xlsx');
  });
});

describe('copertura', () => {
  it('ogni testo t(\'…\') e ogni plurale della pagina ha la sua traduzione inglese', async () => {
    const { readdirSync, readFileSync } = await import('node:fs');
    const mancanti: string[] = [];
    for (const f of readdirSync('src/ui').filter((n) => n.endsWith('.ts'))) {
      const s = readFileSync(`src/ui/${f}`, 'utf8');
      for (const m of s.matchAll(/\bt\(\s*'((?:[^'\\]|\\.)*)'/g)) {
        const k = m[1]!.replace(/\\'/g, "'");
        if (!(k in EN)) mancanti.push(`${f}: ${k}`);
      }
      for (const m of s.matchAll(/ErroreUtente\(\s*'((?:[^'\\]|\\.)*)'/g)) {
        if (!((m[1] ?? '') in EN)) mancanti.push(`${f}: ${m[1]}`);
      }
      for (const m of s.matchAll(/plurale\([^,]+,\s*'([^']*)',\s*'([^']*)'/g)) {
        for (const parola of [m[1]!, m[2]!]) if (!(`{0} ${parola}` in EN)) mancanti.push(`${f}: {0} ${parola}`);
      }
    }
    expect(mancanti).toEqual([]);
  });
});

describe('messaggi dei controlli', () => {
  const en = (m: string) => messaggio(m).rendi('en');
  it('un messaggio fisso', () => {
    expect(en('Spazi corretti.')).toBe('Spaces corrected.');
    expect(messaggio('Spazi corretti.').rendi('it')).toBe('Spazi corretti.');
  });
  it('un messaggio con valori: i valori dell’utente non si toccano', () => {
    expect(en('Forse «Sant’Offizio» (plurale).')).toBe('Perhaps “Sant’Offizio” (plural).');
    expect(en('Titolo nella voce («Don»): nessuna proposta.')).toBe('Title in the entry (“Don”): no proposal.');
  });
  it('un messaggio dentro un altro', () => {
    expect(en('Data non valida: mese 13 impossibile.')).toBe('Invalid date: month 13 impossible.');
    expect(en('Data non valida: anno 3000 fuori dall\'intervallo 1200–1900 (può essere una data convertita da Excel: verificare il valore originale).'))
      .toContain('(it may be a date converted by Excel');
  });
  it('un messaggio sconosciuto resta com’è', () => {
    expect(en('Qualcosa di mai visto.')).toBe('Qualcosa di mai visto.');
  });
  it('gli avvisi sulle segnature', () => {
    const it = '7 fascicoli su 120 hanno una segnatura che compare più volte nel foglio (per esempio «Busta 3, f. 2»: righe 4 e 9). Verificare se la segnatura è completa. Arianna accetta segnature ripetute (nel portale convivono già schede con la stessa segnatura), ma è meglio che ogni fascicolo sia riconoscibile: se la segnatura non si può completare, segnalarlo all’invio del file. Lo strumento non modifica mai la segnatura.';
    expect(en(it)).toMatch(/^7 case files out of 120 have a reference code .*“Busta 3, f\. 2”: rows 4 and 9\)/);
  });
  it('ogni modello inglese conserva i segnaposto dell’italiano', () => {
    const sp = (s: string) => (s.match(/\{\d+\}/g) ?? []).sort().join();
    for (const [i, e] of MODELLI) expect(sp(e), i).toBe(sp(i));
  });
});
