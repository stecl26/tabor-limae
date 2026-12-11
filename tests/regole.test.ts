import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { CAMPI } from '../src/core/tipi';
import { caricaRegole } from '../src/core/regole';
import { caricaRegoleDaCartella } from '../src/core/regole-node';

const campiMinimi = (extra = '') =>
  CAMPI.map((c) => `${c}:\n  descrizione: "colonna ${c}"\n${c === 'lingua' ? extra : ''}`).join('');

describe('caricaRegole', () => {
  it('costruisce la struttura da YAML minimi', () => {
    const r = caricaRegole({
      'campi.yaml': campiMinimi('  separatore: "; "\n  vocabolario: lingue\n'),
      'vocabolari/lingue.yaml': '- italiano\n- latino\n',
      'eccezioni.yaml': '- id: e1\n  campo: soggettoProduttore\n  valore: Senato di Nizza\n  nota: nota\n',
      'luoghi.yaml': '# vuoto\n',
      'decisioni.yaml': 'persone:\n  "Rossi Mario": "Rossi, Mario"\n',
    });
    expect(Object.keys(r.campi)).toEqual([...CAMPI]);
    expect(r.campi.lingua.separatore).toBe('; ');
    expect(r.campi.lingua.id).toBe('lingua');
    expect(r.vocabolari['lingue']).toEqual(['italiano', 'latino']);
    expect(r.eccezioni).toHaveLength(1);
    expect(r.luoghi).toEqual({});
    expect(r.decisioni['persone']).toEqual({ 'Rossi Mario': 'Rossi, Mario' });
  });

  it('errore chiaro se un vocabolario citato non esiste', () => {
    expect(() =>
      caricaRegole({ 'campi.yaml': campiMinimi('  vocabolario: inesistente\n') }),
    ).toThrow(/inesistente/);
  });

  it('errore chiaro se un campo manca', () => {
    expect(() => caricaRegole({ 'campi.yaml': 'segnatura:\n  descrizione: x\n' })).toThrow(/manca/i);
  });

  it('errore chiaro se lo YAML è malformato', () => {
    expect(() => caricaRegole({ 'campi.yaml': 'a: [1, 2\n' })).toThrow(/campi\.yaml/);
  });

  const conCampi = (campi: string, altri: Record<string, string> = {}) => ({ 'campi.yaml': campi, ...altri });

  it('rifiuta chiavi sconosciute in campi.yaml', () => {
    expect(() => caricaRegole(conCampi(campiMinimi() + 'Persone:\n  descrizione: x\n'))).toThrow(/campi\.yaml.*Persone/);
  });

  it('rifiuta proprietà sconosciute in una regola di campo', () => {
    expect(() => caricaRegole(conCampi(campiMinimi('  ordin: alfabetico\n')))).toThrow(/lingua.*ordin/);
    expect(() => caricaRegole(conCampi(campiMinimi('  puntofinale: true\n')))).toThrow(/puntofinale/);
  });

  it('eccezioni: elementi non oggetto e archivio non testo', () => {
    expect(() => caricaRegole(conCampi(campiMinimi(), { 'eccezioni.yaml': '- foo\n' }))).toThrow(/eccezioni\.yaml.*n\. 1/);
    expect(() => caricaRegole(conCampi(campiMinimi(), { 'eccezioni.yaml': '- null\n' }))).toThrow(/n\. 1/);
    expect(() =>
      caricaRegole(conCampi(campiMinimi(), { 'eccezioni.yaml': '- id: a\n  campo: lingua\n  valore: v\n  nota: n\n  archivio: 5\n' })),
    ).toThrow(/archivio/);
  });

  describe('eccezioni d’ordine (ordine: nessuno)', () => {
    // nei campi minimi solo «lingua» ha l'ordine alfabetico
    const ecc = (testo: string) => caricaRegole(conCampi(campiMinimi('  separatore: "; "\n  ordine: alfabetico\n'), { 'eccezioni.yaml': testo }));
    const valida = '- id: m\n  archivio: Teresiana\n  campo: lingua\n  ordine: nessuno\n  motivo: voci ordinate per ruolo\n';
    it('una voce valida finisce in eccezioniOrdine, non in eccezioni', () => {
      const r = ecc(valida);
      expect(r.eccezioni).toEqual([]);
      expect(r.eccezioniOrdine).toEqual([{ id: 'm', archivio: 'Teresiana', campo: 'lingua', ordine: 'nessuno', motivo: 'voci ordinate per ruolo' }]);
    });
    it('voci malformate: errore che dice cosa manca', () => {
      expect(() => ecc(valida.replace('nessuno', 'alfabetico'))).toThrow(/ordine.*nessuno/);
      expect(() => ecc(valida.replace('  archivio: Teresiana\n', ''))).toThrow(/archivio/);
      expect(() => ecc(valida.replace('  motivo: voci ordinate per ruolo\n', ''))).toThrow(/motivo/);
      expect(() => ecc(valida.replace('campo: lingua', 'campo: Persone'))).toThrow(/campo/);
      // un campo senza ordine alfabetico, o luogoProduzione: l'eccezione non serve
      expect(() => ecc(valida.replace('campo: lingua', 'campo: persone'))).toThrow(/«persone» non ha l'ordine alfabetico/);
      expect(() => ecc(valida.replace('campo: lingua', 'campo: luogoProduzione'))).toThrow(/luogoProduzione/);
      expect(() => ecc(`${valida}  valore: x\n`)).toThrow(/valore/);
    });
  });

  it('conserva archivio se testo', () => {
    const r = caricaRegole(conCampi(campiMinimi(), { 'eccezioni.yaml': '- id: a\n  campo: lingua\n  valore: v\n  nota: n\n  archivio: Trinity\n' }));
    expect(r.eccezioni[0]?.archivio).toBe('Trinity');
  });

  it('valori annidati in luoghi, decisioni e vocabolari sono errori', () => {
    expect(() => caricaRegole(conCampi(campiMinimi(), { 'luoghi.yaml': 'a:\n  b: c\n' }))).toThrow(/luoghi\.yaml.*«a»/);
    expect(() => caricaRegole(conCampi(campiMinimi(), { 'decisioni.yaml': 'persone:\n  x:\n    y: z\n' }))).toThrow(/decisioni\.yaml/);
    expect(() => caricaRegole(conCampi(campiMinimi(), { 'vocabolari/v.yaml': '- a\n- [b]\n' }))).toThrow(/v\.yaml/);
  });

  it('file YAML in posizione non riconosciuta è errore', () => {
    expect(() => caricaRegole(conCampi(campiMinimi(), { 'altro.yaml': 'a: 1\n' }))).toThrow(/altro\.yaml.*non riconosciuta/);
  });

  it('errore se ordine ha un valore non ammesso', () => {
    expect(() => caricaRegole({ 'campi.yaml': campiMinimi('  ordine: casuale\n') })).toThrow(/ordine/);
  });
});

describe('regole reali', () => {
  it('soggettario con 21 voci, lingua con "; ", ordine come da decisione', async () => {
    const r = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
    expect(r.vocabolari['soggettario']).toHaveLength(21);
    expect(r.vocabolari['soggettario']).toContain('Inosservanza religiosa');
    expect(r.campi.lingua.separatore).toBe('; ');
    expect(r.campi.lingua.iniziale).toBe('minuscola');
    expect(r.campi.soggettario.vocabolario).toBe('soggettario');
    for (const c of ['soggettario', 'persone', 'luoghiCitati'] as const) {
      expect(r.campi[c].ordine).toBe('alfabetico');
    }
    expect(r.campi.luogoProduzione.ordine).toBeUndefined();
    expect(r.campi.manifestIIIF.intatto).toBe(true);
    expect(r.campi.idImmagine.intatto).toBe(true);
    expect(r.campi.larghezza.soloNumeri).toBe(true);
    expect(r.campi.consistenzaQuantita.soloNumeri).toBe(true);
    expect(r.eccezioni.find((e) => e.id === 'dublino-trinity')?.archivio).toBe('Trinity');
    expect(r.campi.altezza.soloNumeri).toBe(true);
    expect(r.campi.noteLibere.puntoFinale).toBe(true);
    expect(r.vocabolari['tipologie']).toEqual(['Atti', 'Lettere', 'Decreti', 'Editti']);
    expect(r.vocabolari['lingue']).toContain('ebraico');
    expect(r.eccezioni).toHaveLength(3);
    expect(r.eccezioniOrdine).toEqual([expect.objectContaining({ archivio: 'Teresiana - Comunità Ebraica', campo: 'persone', ordine: 'nessuno' })]);
  });
});

describe('sinonimi del soggettario', () => {
  it('il file dei sinonimi si carica e i termini esistono nel soggettario', async () => {
    const r = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
    const sin = r.sinonimi['soggettario'] ?? {};
    expect(Object.keys(sin).length).toBeGreaterThan(10);
    for (const termine of Object.values(sin)) expect(r.vocabolari['soggettario']).toContain(termine);
    expect(r.vocabolari['soggettario-sinonimi']).toBeUndefined();
  });

  describe('politiche.yaml', () => {
    const base = { 'campi.yaml': campiMinimi() };
    it('senza il file valgono i comportamenti di oggi', () => {
      expect(caricaRegole(base).politiche).toEqual({ nomeLuogo: 'sicura', eccezioniOrdineSpente: [], registrate: {} });
    });
    it('legge gli interruttori', () => {
      const r = caricaRegole({ ...base, 'politiche.yaml': 'nomeLuogo: proposta\nluoghiReligiosi: [Dio, Maria]\nregistrate:\n  forme-locali: Anversa\n' });
      expect(r.politiche).toMatchObject({ nomeLuogo: 'proposta', luoghiReligiosi: ['Dio', 'Maria'], registrate: { 'forme-locali': 'Anversa' } });
    });
    it('rifiuta chiavi e valori sconosciuti', () => {
      expect(() => caricaRegole({ ...base, 'politiche.yaml': 'pippo: 1\n' })).toThrow(/chiave sconosciuta/);
      expect(() => caricaRegole({ ...base, 'politiche.yaml': 'nomeLuogo: forse\n' })).toThrow(/sicura/);
      expect(() => caricaRegole({ ...base, 'politiche.yaml': 'eccezioniOrdineSpente: [nessuna]\n' })).toThrow(/non è un'eccezione d'ordine/);
    });
    it('spegne un\'eccezione d\'ordine per id', () => {
      const campi = campiMinimi().replace('descrizione: "colonna persone"\n', 'descrizione: "colonna persone"\n  ordine: alfabetico\n');
      const ecc = '- id: ruoli\n  archivio: Teresiana\n  campo: persone\n  ordine: nessuno\n  motivo: m\n';
      expect(caricaRegole({ 'campi.yaml': campi, 'eccezioni.yaml': ecc }).eccezioniOrdine).toHaveLength(1);
      expect(caricaRegole({ 'campi.yaml': campi, 'eccezioni.yaml': ecc, 'politiche.yaml': 'eccezioniOrdineSpente: [ruoli]\n' }).eccezioniOrdine).toHaveLength(0);
    });
  });
});

describe('lettura YAML: chiavi ripetute e tempi', () => {
  const base = { 'campi.yaml': campiMinimi(), 'decisioni.yaml': '' };

  it('una chiave ripetuta in un file di regole resta un errore chiaro, con il nome del file', () => {
    expect(() => caricaRegole({ ...base, 'luoghi.yaml': 'Modena: Modena\nBologna: Bologna\nModena: Mòdena\n' }))
      .toThrow(/«luoghi\.yaml».*«Modena».*riga 3/s);
  });

  it('una chiave ripetuta in una mappa annidata è un errore', () => {
    expect(() => caricaRegole({ ...base, 'decisioni.yaml': 'persone:\n  "A": "B"\n  "A": "C"\n' }))
      .toThrow(/«decisioni\.yaml».*«A»/s);
  });

  it('la stessa chiave in mappe diverse non è un errore', () => {
    expect(() => caricaRegole({ ...base, 'decisioni.yaml': 'persone:\n  "A": "B"\nluoghi:\n  "A": "C"\n' })).not.toThrow();
  });

  it('una mappa di 12.000 voci (come luoghi.yaml) si legge in un attimo: il controllo delle chiavi non è quadratico', () => {
    const luoghi = Array.from({ length: 12000 }, (_, i) => `Luogo ${i}: Luogo ${i}`).join('\n') + '\n';
    const t = performance.now();
    const r = caricaRegole({ ...base, 'luoghi.yaml': luoghi });
    const ms = performance.now() - t;
    expect(Object.keys(r.luoghi)).toHaveLength(12000);
    expect(ms, `letti in ${Math.round(ms)} ms`).toBeLessThan(1500);
  });
});

describe('anagrafe mancante', () => {
  it('caricaRegoleDaCartella non va avanti in silenzio senza anagrafe/luoghi.json', async () => {
    const { mkdtemp, mkdir, writeFile } = await import('node:fs/promises');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const { caricaRegoleDaCartella } = await import('../src/core/regole-node');
    const base = await mkdtemp(join(tmpdir(), 'tabor-'));
    await mkdir(join(base, 'regole'));
    await writeFile(join(base, 'regole', 'campi.yaml'), '{}\n');
    await expect(caricaRegoleDaCartella(join(base, 'regole'))).rejects.toThrow(/npm run anagrafe/);
  });
});
