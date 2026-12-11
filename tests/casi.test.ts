import { describe, expect, it } from 'vitest';
import { raggruppaCasi } from '../src/core/casi';
import type { RisultatoElaborazione } from '../src/core/motore';
import type { Campo, Certezza, EsitoRiga } from '../src/core/tipi';
import { riga, tabella } from './fixtures/tabelle';

const esito = (campo: Campo, prima: string, dopo: string | null, certezza: Certezza, regola = 'x.y', r = 2): EsitoRiga => ({
  campo, prima, dopo, regola, certezza, messaggio: 'm', riga: r, segnatura: 'b. 1', busta: 'b. 1', fascicolo: null,
});
const risultato = (daDecidere: EsitoRiga[]): RisultatoElaborazione => ({
  tabella: tabella([riga({ segnatura: 'a' })]), applicati: [], daDecidere, riepilogo: {}, duplicate: [],
});

describe('raggruppaCasi', () => {
  it('raggruppa le voci uguali in un solo caso', () => {
    const e = (r: number) => esito('lingua', 'Italiano.', 'Italiano', 'probabile', 'vocabolario.forma', r);
    const { casi } = raggruppaCasi([risultato([e(2), e(3)]), risultato([e(2)])], 'correggi');
    expect(casi).toHaveLength(1);
    expect(casi[0]).toMatchObject({ campo: 'lingua', prima: 'Italiano.', proposta: 'Italiano', celle: 3, applicata: true, certezza: 'probabile' });
  });

  it('l’arco di date è un solo caso: l’esito compagno sul recente non conta', () => {
    const { casi } = raggruppaCasi(
      [risultato([esito('estremoRemoto', '1600-1650', '1600', 'probabile', 'data.arco'), esito('estremoRecente', '', '1650', 'probabile', 'data.arco')])],
      'correggi',
    );
    expect(casi).toHaveLength(1);
    expect(casi[0]).toMatchObject({ campo: 'estremoRemoto', prima: '1600-1650', proposta: '1600', celle: 1, applicata: true });
  });

  it('le dubbie con proposta restano non applicate', () => {
    const { casi } = raggruppaCasi([risultato([esito('lingua', 'Ital', 'Italiano', 'dubbia')])], 'correggi');
    expect(casi[0]).toMatchObject({ applicata: false, certezza: 'dubbia' });
  });

  it('in «verifica» e per le regole non applicabili la probabile non è applicata', () => {
    const p = esito('lingua', 'x', 'X', 'probabile');
    expect(raggruppaCasi([risultato([p])], 'verifica').casi[0]?.applicata).toBe(false);
    const d = esito('estremoRemoto', '1644-1650', '1644', 'probabile', 'data.intervallo');
    expect(raggruppaCasi([risultato([d])], 'correggi').casi[0]?.applicata).toBe(false);
  });

  it('proposte diverse per la stessa forma sono casi separati', () => {
    const { casi } = raggruppaCasi([risultato([esito('lingua', 'x', 'a', 'dubbia'), esito('lingua', 'x', 'b', 'dubbia')])], 'correggi');
    expect(casi).toHaveLength(2);
  });

  it('le dubbie senza proposta sono casi con proposta null, mai applicati', () => {
    const r = raggruppaCasi([risultato([esito('persone', 'Rossi', null, 'dubbia'), esito('persone', 'Rossi', null, 'dubbia')])], 'correggi');
    expect(r.casi).toEqual([expect.objectContaining({ campo: 'persone', prima: 'Rossi', proposta: null, celle: 2, applicata: false, certezza: 'dubbia' })]);
  });

  it('luogo.sconosciuto non entra nei casi e si conta in luoghiSconosciuti', () => {
    const r = raggruppaCasi([risultato([esito('luoghiCitati', 'Xyz', null, 'dubbia', 'luogo.sconosciuto')])], 'correggi');
    expect(r.casi).toHaveLength(0);
    expect(r.luoghiSconosciuti).toBe(1);
  });

  it('ordina per celle decrescenti, poi per campo e forma', () => {
    const { casi } = raggruppaCasi([risultato([
      esito('lingua', 'b', 'B', 'probabile'),
      esito('lingua', 'a', 'A', 'probabile'),
      esito('lingua', 'a', 'A', 'probabile'),
      esito('lingua', 'c', 'C', 'probabile'),
    ])], 'correggi');
    expect(casi.map((c) => c.prima)).toEqual(['a', 'b', 'c']);
  });
});
