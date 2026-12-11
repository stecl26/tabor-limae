import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { candidatiPerNome, daRispostaWikidata } from '../strumenti/collaudo/anagrafe-wikidata';

// Risposta reale di Wikidata (wbgetentities) ridotta a ciò che serve: Liegi (Q3992) e il Belgio (Q31).
const risposta = JSON.parse(readFileSync(resolve(__dirname, 'fixtures/wikidata-risposta.json'), 'utf8'));

describe('daRispostaWikidata', () => {
  it('estrae forma, paese, coordinate e fonte', () => {
    const l = daRispostaWikidata(risposta, 'Liegi', ['Q3992']);
    expect(l).toMatchObject({ paese: 'BE', fonte: 'wikidata:Q3992' });
    expect(l?.lat).toBeCloseTo(50.63, 1);
    expect(l?.lon).toBeCloseTo(5.57, 1);
  });
  it('sceglie la forma nella lingua del luogo (Liège, non Liegi)', () => {
    const l = daRispostaWikidata(risposta, 'Liegi', ['Q3992']);
    expect(l?.forma).toBe('Liège');
    expect(l?.varianti).toEqual(expect.arrayContaining(['Liegi', 'Lüttich', 'Luik']));
    expect(l?.varianti).not.toContain('Liège');
  });
  it('riconosce anche la forma citata con altre grafie (liege)', () => {
    expect(daRispostaWikidata(risposta, 'liege', ['Q3992'])?.forma).toBe('Liège');
  });
  it('rifiuta un candidato che non ha nessun nome uguale alla forma citata', () => {
    expect(daRispostaWikidata(risposta, 'Atlantide', ['Q3992'])).toBeNull();
  });
  it('ignora i candidati senza coordinate', () => {
    const senza = structuredClone(risposta);
    delete senza.entities.Q3992.claims.P625;
    expect(daRispostaWikidata(senza, 'Liegi', ['Q3992'])).toBeNull();
  });
  it('senza il nome nella lingua del luogo ripiega sull\'etichetta della lingua del paese', () => {
    const senza = structuredClone(risposta);
    delete senza.entities.Q3992.claims.P1705;
    expect(daRispostaWikidata(senza, 'Liegi', ['Q3992'])?.forma).toBe('Liège'); // BE → francese
  });
  it('prende il primo candidato valido, nell\'ordine della ricerca', () => {
    expect(daRispostaWikidata(risposta, 'Liegi', ['Q31', 'Q3992'])?.fonte).toBe('wikidata:Q3992');
  });
});

describe('candidatiPerNome', () => {
  const r = (nome: string, id: string, sl: number) => ({ nome: { value: nome }, item: { value: `http://www.wikidata.org/entity/${id}` }, sl: { value: String(sl) } });
  it('i candidati sono in ordine di collegamenti; gli omonimi minori (meno di 3) non entrano', () => {
    const m = candidatiPerNome([r('Roma', 'Q1', 1), r('Roma', 'Q220', 350), r('Roma', 'Q2', 10), r('Roma', 'Q2', 10), r('Siena', 'Q2751', 90)]);
    expect(m.get('Roma')).toEqual(['Q220', 'Q2']);
    expect(m.get('Siena')).toEqual(['Q2751']);
  });
  it('un solo candidato resta anche se poco collegato; al massimo 4', () => {
    expect(candidatiPerNome([r('X', 'Q9', 0)]).get('X')).toEqual(['Q9']);
    const molti = ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6'].map((q, i) => r('Y', q, 100 - i));
    expect(candidatiPerNome(molti).get('Y')).toHaveLength(4);
  });
});

describe('coordinate di altri pianeti', () => {
  it('un cratere di Marte con lo stesso nome non è un luogo della Terra', () => {
    const risposta = { entities: { Q1: {
      id: 'Q1', labels: { it: { value: 'Albi' } },
      claims: { P625: [{ mainsnak: { datavalue: { value: { latitude: -41.47, longitude: 324.99, globe: 'http://www.wikidata.org/entity/Q111' } } } }] },
    } } };
    expect(daRispostaWikidata(risposta, 'Albi', ['Q1'])).toBeNull();
  });
});
