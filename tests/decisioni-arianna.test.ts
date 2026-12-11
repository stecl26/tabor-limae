import { describe, expect, it } from 'vitest';
import { stringify } from 'yaml';
import { applicaRisposte, DECISIONI, generaFoglio, leggiRisposte } from '../strumenti/collaudo/decisioni-arianna';
import { caricaRegole } from '../src/core/regole';
import { CAMPI } from '../src/core/tipi';

describe('decisioni per il webmaster di Arianna', () => {
  it('nessuna risposta: nessun cambiamento', () => {
    const e = applicaRisposte(DECISIONI.map((d) => ({ id: d.id, risposta: '', nota: '' })));
    expect(e).toEqual({ decisioni: {}, politiche: {}, avvisi: [] });
  });
  it('«Unità archivistiche» → Atti con Conferma, un altro valore con Cambia', () => {
    expect(applicaRisposte([{ id: 'unita-archivistiche', risposta: 'Conferma', nota: '' }]).decisioni).toEqual({ tipologiaDocumentaria: { 'Unità archivistiche': 'Atti' } });
    expect(applicaRisposte([{ id: 'unita-archivistiche', risposta: 'Cambia', nota: 'Fascicoli' }]).decisioni.tipologiaDocumentaria).toEqual({ 'Unità archivistiche': 'Fascicoli' });
  });
  it('Cambia senza il valore avvisa e non scrive', () => {
    const e = applicaRisposte([{ id: 'paris', risposta: 'Cambia', nota: '' }]);
    expect(e.decisioni).toEqual({});
    expect(e.avvisi).toHaveLength(1);
  });
  it('interruttori: nomeLuogo, Teresiana, elenco religiosi (aggiunte e tolte)', () => {
    const e = applicaRisposte([
      { id: 'nome-luogo', risposta: 'Cambia', nota: '' },
      { id: 'teresiana', risposta: 'Cambia', nota: '' },
      { id: 'religiosi-aggiungere', risposta: 'Cambia', nota: 'San Giuseppe, San Marco' },
      { id: 'religiosi-togliere', risposta: 'Cambia', nota: 'Padova' },
    ]);
    expect(e.politiche['nomeLuogo']).toBe('sicura');
    expect(e.politiche['eccezioniOrdineSpente']).toEqual(['teresiana-persone-per-ruolo']);
    const rel = e.politiche['luoghiReligiosi'] as string[];
    expect(rel).toEqual(expect.arrayContaining(['Dio', 'San Giuseppe', 'San Marco']));
    expect(rel).not.toContain('Padova');
  });
  it('le risposte non ancora applicabili finiscono in «registrate»; «Altro» vuole una nota', () => {
    const e = applicaRisposte([
      { id: 'forme-locali', risposta: 'Cambia', nota: 'sempre Locale (Italiano)' },
      { id: 'busta-cartaceo', risposta: 'Altro', nota: '' },
    ]);
    expect(e.politiche['registrate']).toEqual({ 'forme-locali': 'Cambia: sempre Locale (Italiano)' });
    expect(e.avvisi).toHaveLength(1);
  });
  it('risposta non valida e id sconosciuto sono ignorati con un avviso', () => {
    const e = applicaRisposte([{ id: 'nome-luogo', risposta: 'Forse' as never, nota: '' }, { id: 'boh', risposta: 'Conferma', nota: '' }]);
    expect(e.politiche).toEqual({});
    expect(e.avvisi).toHaveLength(2);
  });
  it('quello che esce è accettato dal caricamento delle regole', () => {
    const e = applicaRisposte([{ id: 'nome-luogo', risposta: 'Cambia', nota: '' }, { id: 'forme-locali', risposta: 'Cambia', nota: 'x' }, { id: 'teresiana', risposta: 'Altro', nota: 'boh' }]);
    const campi = CAMPI.map((c) => `${c}:\n  descrizione: "colonna ${c}"\n`).join('');
    expect(caricaRegole({ 'campi.yaml': campi, 'politiche.yaml': stringify(e.politiche) }).politiche).toMatchObject({ nomeLuogo: 'sicura', registrate: { teresiana: 'Altro: boh' } });
  });
  it('il foglio generato si rilegge: una riga per decisione, risposta vuota', async () => {
    const righe = await leggiRisposte(await generaFoglio());
    expect(righe.map((r) => r.id)).toEqual(DECISIONI.map((d) => d.id));
    expect(righe.every((r) => r.risposta === '' && r.nota === '')).toBe(true);
  });
});
