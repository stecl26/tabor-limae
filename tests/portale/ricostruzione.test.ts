import { describe, expect, it } from 'vitest';
import { htmlInTesto } from '../../strumenti/portale/html';
import { ricostruisciArchivio, ricostruisciRiga } from '../../strumenti/portale/ricostruzione';
import { normalizzaNodo } from '../../strumenti/portale/lettura';
import { CAMPI } from '../../src/core/tipi';
import { NODO_AGABO, NODO_VUOTO } from '../fixtures/portale';

const agabo = () => normalizzaNodo(NODO_AGABO)!;
const conEntita = (relazione: string, tipo: string, label: string) =>
  normalizzaNodo({ ...NODO_VUOTO, relatedEntities: [{ count: 1, entity: { id: 'e', label, typeOfEntity: tipo, relation: relazione, qualification: null } }] })!;

describe('htmlInTesto', () => {
  it('paragrafi, a capo, tag e entità', () => {
    expect(htmlInTesto('<p>a &quot;b&quot;</p><p>c &egrave;</p>')).toBe('a "b"\n\nc è');
    expect(htmlInTesto('riga<br>due<br/>tre')).toBe('riga\ndue\ntre');
    expect(htmlInTesto('<p>[8], 384 p. Il volume &egrave; rifilato &amp; &#233;&#x41;</p>')).toBe('[8], 384 p. Il volume è rifilato & éA');
    expect(htmlInTesto('testo semplice ')).toBe('testo semplice ');
  });
});

describe('ricostruisciRiga', () => {
  it('la scheda AGABo diventa la riga attesa', () => {
    const { riga, perdite } = ricostruisciRiga(agabo());
    expect(riga.segnatura).toBe("Bologna, Archivio Generale Arcivescovile, Sant'Uffizio, Cause e abiure, b. AA 168, fasc. 28");
    expect(riga.titolo).toBe('Atti per diversi');
    expect(riga.regesto).toBe('Atti per diversi.');
    expect(riga.estremoRemoto).toBe('1719');
    expect(riga.estremoRecente).toBe('1760');
    expect(riga.tipologiaSupporto).toBe('fascicolo');
    expect(riga.supportoMateriale).toBe('cartaceo');
    expect(riga.tipologiaDocumentaria).toBe('Unità archivistiche');
    expect(riga.persone).toBe('Cannelli, Giovanni|Capelli, Giulio Antonio|Capobianchi, Tommaso|Nanni, Giuseppe');
    expect(riga.luoghiCitati).toBe('Bologna|Istanbul|Zakynthos (Zante; Zacinto)');
    expect(riga.soggettoProduttore).toBe("Tribunale dell'Inquisizione di Bologna");
    expect(riga.soggettario).toBe('Amminisrazione|Eresia|Giurisdizione');
    expect(riga.lingua).toBe('italiano|latino');
    expect(riga.manifestIIIF).toBe('');
    expect(riga.idImmagine).toBe('');
    expect(perdite).toContain('organizzazione-soggetto-conservatore');
    expect(perdite).toContain('ordine-nelle-celle');
  });

  it('nodo vuoto: tutti i 28 campi stringa vuota, nessun undefined', () => {
    const { riga } = ricostruisciRiga(normalizzaNodo(NODO_VUOTO)!);
    expect(Object.keys(riga)).toEqual([...CAMPI]);
    for (const c of CAMPI) if (c !== 'segnatura') expect(riga[c]).toBe('');
  });

  it('relazione composta: compare in ogni colonna', () => {
    const { riga } = ricostruisciRiga(conEntita('luogo di conservazione, luogo di produzione, citato', 'luogo', 'Modena'));
    expect([riga.luogoConservazione, riga.luogoProduzione, riga.luoghiCitati]).toEqual(['Modena', 'Modena', 'Modena']);
  });

  it('data topica va in luogo di produzione; autore persona resta in persone con perdita', () => {
    expect(ricostruisciRiga(conEntita('data topica', 'luogo', 'Roma')).riga.luogoProduzione).toBe('Roma');
    const r = ricostruisciRiga(conEntita('autore', 'persona', 'Rossi, Mario'));
    expect(r.riga.persone).toBe('Rossi, Mario');
    expect(r.perdite).toContain('persona-ruolo-autore');
  });

  it('gli spazi ai bordi arrivano identici', () => {
    expect(ricostruisciRiga(conEntita('citato', 'luogo', 'Samoggia ')).riga.luoghiCitati).toBe('Samoggia ');
  });

  it('gruppi: consistenza, numerazione (HTML), altra segnatura', () => {
    const n = normalizzaNodo({
      ...NODO_VUOTO,
      fields: [
        { key: 'numerazione_index', value: '1' },
        { label: 'consistenza', fields: [{ label: null, fields: [{ key: 'quantita', value: '384' }, { key: 'unitaMisura', value: 'per pagine' }] }] },
        { label: 'numerazione', fields: [{ label: null, fields: [{ key: 'tipoNumerazione', value: 'per carte' }, { key: 'numerazione', value: '<p>1-196</p>' }, { key: 'epoca', value: 'moderna' }] }] },
        { label: 'altraSegnatura', fields: [{ label: null, fields: [{ key: 'tipologia', value: 'altra segnatura' }, { key: 'numerazione', value: '19,109' }] }] },
      ],
    })!;
    const { riga } = ricostruisciRiga(n);
    expect([riga.consistenzaQuantita, riga.consistenzaUnita]).toEqual(['384', 'per pagine']);
    expect([riga.tipoNumerazione, riga.numerazione, riga.epocaNumerazione]).toEqual(['per carte', '1-196', 'moderna']);
    expect(riga.altraSegnatura).toBe('19,109');
  });
});

describe('ricostruisciArchivio', () => {
  it('prende solo le schede UA dell\'archivio, nell\'ordine ricevuto', () => {
    const altro = { ...agabo(), id: 'altro', percorso: ['a', 'b', 'Altro archivio'] };
    const busta = { ...agabo(), id: 'busta', classificazione: 'a4.oc.al.AL' };
    const r = ricostruisciArchivio([agabo(), altro, busta], 'Bologna, Archivio Generale Arcivescovile');
    expect(r.ids).toEqual([NODO_AGABO.id]);
    expect(r.righe).toHaveLength(1);
    expect(r.perdite['organizzazione-soggetto-conservatore']).toBe(1);
  });
});

describe('segnatura: busta già nell\'indice', () => {
  it('«m. 2» nel percorso e «m.2, inv., f.1» nell\'indice non si ripete', () => {
    const n = normalizzaNodo({ ...NODO_VUOTO, fields: [{ key: 'numerazione_index', value: 'm.2, inv., f.1' }] })!;
    n.percorso = ['Archivio digitale', 'Tribunali locali', 'Torino, Archivio di Stato', 'Materie ecclesiastiche, Inquisizione', 'm. 2'];
    expect(ricostruisciRiga(n).riga.segnatura).toBe('Torino, Archivio di Stato, Materie ecclesiastiche, Inquisizione, m.2, inv., f.1');
  });
});
