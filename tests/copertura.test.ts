import { beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { caricaRegoleDaCartella } from '../src/core/regole-node';
import type { Regole } from '../src/core/regole';
import { elabora } from '../src/core/motore';
import { campiSenzaControlli, COPERTURA, coperta, righeCopertura } from '../src/core/copertura';
import { CAMPI, type Campo } from '../src/core/tipi';
import { riga, tabella } from './fixtures/tabelle';

let regole: Regole;
beforeAll(async () => {
  regole = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
});

const CASI: [Campo, string[]][] = [
  ['segnatura', ['archivio di stato, b.1', 'Archivio, Sant\'Ufficio, b.1 ']],
  ['altraSegnatura', ['Vecchia 1 | Vecchia 2', 'Vecchia 1|Vecchia 2', 'vecchia']],
  ['titolo', ['processo contro X', '"Titolo originale"', '']],
  ['estremoRemoto', ['1644-03-29','marzo 1644','1644','sec. XV','prima metà del sec. XV','secondo quarto del sec. XV','fine sec. XV','29 marzo 1644','29/03/1644','1644-03','marzo','12 marzo','XV sec.','secolo XV','sec. xv','ca. 1644','1644?','[1644]','1644 ca.','1600-1650','Marzo 1644','metà sec. XV','1644-3-9','sec. XV-XVI','sec. XV ex.','s.d.','n.d.','1644-13-01']],
  ['estremoRecente', ['1650','1644','1600']],
  ['tipologiaSupporto', ['Registro','registro cartaceo','filza','carte sciolte']],
  ['supportoMateriale', ['cartaceo','cartacea','Cartaceo','pergamenaceo; cartaceo','pergamena','carta','membranacea','cartaceo/pergamenaceo']],
  ['altezza', ['300','300 mm','30,5','30.5','30 cm','300x200','']],
  ['tipoNumerazione', ['per carte','Per carte','carte','per cc.','per pagine','cartulazione']],
  ['numerazione', ['1-141','1r-141v','3v-12r','1 - 141','1–141','cc. 1-141','1r-[51v]','assente','1-141; 150-160','141']],
  ['epocaNumerazione', ['originale','moderna','Originale','originale e moderna','antica']],
  ['consistenzaQuantita', ['128','128 cc.','12,5','circa 100']],
  ['consistenzaUnita', ['per carte','per pagine','carte','Per Pagine','cc.']],
  ['tipologiaDocumentaria', ['Atti','atti','Lettere; Decreti','Lettere|Decreti','Editti','Processi','Lettere;Decreti']],
  ['regesto', ['Processo contro Mario Rossi','Contiene "Il Principe".','Contiene “Il Principe”.','Contiene \'Il Principe\'.','processo.','Testo senza punto','Titolo «Il Principe».']],
  ['persone', ['Rossi, Mario','Rossi Mario','Mario Rossi','Rossi, Mario|Bianchi, Anna','Rossi, Mario | Bianchi, Anna','Bianchi, Anna|Rossi, Mario',"d'Este, Ercole II (duca di Ferrara)",'Este, Ercole II d’ (duca di Ferrara)','Medici, Cosimo III de’ (granduca di Toscana)','Louis XIV (Luigi XIV; re di Francia)','Pius VII (Pio VII; Chiaramonti, Barnaba; papa)','Marco d’Aviano (Cristofori, Carlo Domenico)','Eleonora Gonzaga (imperatrice)','Descartes, Renée (Cartesio)','Rossi, Mario (1500-1580)','Rossi, Mario (sec. XV-XVI)','Rossi, Mario (n. 1500)','Rossi, Mario, frate','Rossi, Mario (frate)','fra Paolo Sarpi','Sarpi, Paolo (1552-1623)','Orléans, Marguerite-Louise d’ (Medici, Margherita Luisa de’; granduchessa di Toscana)','Rossi, Mario|Rossi, Mario','Rossi,Mario','Rossi , Mario','ROSSI, MARIO','rossi, mario','Bulgarini, Marianna (Campori, Marianna)']],
  ['luogoConservazione', ['Napoli','Archivio di Stato di Napoli','Roma, ACDF','napoli']],
  ['luogoProduzione', ['Modena|Roma','Modena | Roma','Modena, Roma','Modena; Roma','Roma|Modena','modena','Modena (MO)']],
  ['luoghiCitati', ['Borgo S. Donnino','S. Pietro in Casale','Antignano (Asti)','Fidenza (Borgo San Donnino)','Paris','Parigi','Baggiovara (Modena)','Venezia|Roma','Roma|Venezia','Napoli|Napoli','Santa Maria','Londra','Fiorenza','Piacenza (PC)','Francia','Europa']],
  ['soggettoProduttore', ['Inquisizione di Udine','inquisizione di udine','Inquisizione di Roma',"Sant'Uffizio",'Sant’Officio','Curia di Roma','Inquisizione','Tribunale dell’Inquisizione di Modena','Inquisizione di Modena|Inquisizione di Bologna','Magistrato sopra gli Eretici']],
  ['soggettiCitati', ['Inquisizione di Roma','Curia arcivescovile di Milano','Curia di Milano','Diocesi di Modena','Arcidiocesi di Milano','Patriarcato di Venezia','Vescovado di Modena','Sant’Uffizio','Congregazione del Sant’Uffizio','Inquisizione di Modena | Diocesi di Reggio']],
  ['soggettario', ['Magia','magia','Magia|eresia','Magia | Eresia','Clero ','Stregoneria','Eresia|Magia','Magia|Magia','Crimini Sessuali','Ebrei','Giudaizzanti','Miracoli']],
  ['eventi', ['rivoluzione francese','Rivoluzione francese','Rivoluzione francese.']],
  ['noteLibere', ['Cartulazione assente','Cartulazione assente.','nota.','']],
  ['lingua', ['italiano','Italiano','italiano;latino','italiano; latino','italiano, latino','italiano|latino','greco antico','ebraico; aramaico','latino; ',  'italiano e latino']],
  ['manifestIIIF', ['https://example.org/iiif/manifest','example.org/m','']],
];
const SONDE_AGGIUNTIVE: [Campo, string[]][] = [
  ['estremoRemoto', ['1600-1650', '29 marzo 1644', '1644-03', '1644-3-9']],
  ['supportoMateriale', ['cartacee']],
  ['numerazione', ['1 - 141', '1–141', 'cc. 1-141', 'p. 3', '2 volumi']],
  ['consistenzaQuantita', ['128 cc.']],
  ['consistenzaUnita', ['carte']],
  ['altezza', ['30 cm', '12']],
  ['larghezza', ['30,5']],
  ['regesto', ['Contiene "Il Principe".']],
  ['luogoConservazione', ['Roma, ACDF', 'napoli']],
  ['soggettoProduttore', ['Curia di Milano', 'Diocesi di Modena']],
  ['soggettario', ['Stregoneria', 'Ebrei']],
  ['luoghiCitati', ['Parigi', 'Londra']],
  ['titolo', ['']],
];

const PERCORSO_RIGHE: Partial<Record<Campo, string>>[] = [
  // controlli tra campi
  { estremoRemoto: '1700', estremoRecente: '1600' },
  { estremoRecente: '1600' },
  { numerazione: '1-10' },
  { tipoNumerazione: 'per carte' },
  { consistenzaQuantita: '10' },
  { consistenzaUnita: 'per carte' },
  { consistenzaQuantita: '10', consistenzaUnita: 'per carte', numerazione: '1-10', tipoNumerazione: 'per carte' },
  { altezza: '300' },
  { larghezza: '200' },
];

describe('copertura', () => {
  it('una voce per ognuno dei 28 campi', () => {
    expect(Object.keys(COPERTURA).sort()).toEqual([...CAMPI].sort());
    expect(CAMPI).toHaveLength(28);
  });

  it('ogni id di regola emesso dai controlli compare nei controlli del suo campo', () => {
    const emessi: { campo: Campo; regola: string }[] = [];
    const registra = (valori: Partial<Record<Campo, string>>) => {
      const r = elabora(tabella([riga({ segnatura: 'Archivio, b. 1, f. 1', titolo: 'T', ...valori })], 'Prova.xlsx'), regole, 'correggi');
      for (const e of [...r.applicati, ...r.daDecidere]) emessi.push({ campo: e.campo, regola: e.regola });
    };
    for (const [campo, valori] of [...CASI, ...SONDE_AGGIUNTIVE]) for (const v of valori) registra({ [campo]: v });
    for (const v of PERCORSO_RIGHE) registra(v);
    expect(emessi.length).toBeGreaterThan(50);
    const scoperti = emessi.filter((e) => e.regola !== 'decisione' && !coperta(e.regola, COPERTURA[e.campo].controlli));
    expect([...new Set(scoperti.map((e) => `${e.campo}: ${e.regola}`))]).toEqual([]);
  });

  it('campiSenzaControlli conta le voci senza controlli', () => {
    expect(campiSenzaControlli()).toBe(CAMPI.filter((c) => COPERTURA[c].controlli.length === 0).length);
    expect(campiSenzaControlli()).toBe(2);
  });

  it('coperta: id esatto o famiglia con asterisco', () => {
    expect(coperta('data.arco', ['data.*'])).toBe(true);
    expect(coperta('data.arco', ['data.arco'])).toBe(true);
    expect(coperta('data.arco', ['testo.*'])).toBe(false);
    expect(coperta('testo.punto', ['testo.punto-finale'])).toBe(false);
  });

  it('righeCopertura conta celle non vuote e rilievi', () => {
    const r = elabora(
      tabella([riga({ segnatura: 'Archivio, b. 1, f. 1', titolo: 'T', luogoProduzione: 'modena', manifestIIIF: 'https://x.org/m' }), riga({ segnatura: 'Archivio, b. 1, f. 2', titolo: 'U' })], 'Prova.xlsx'),
      regole,
      'correggi',
    );
    const righe = righeCopertura([r]);
    expect(righe).toHaveLength(28);
    const titolo = righe.find((x) => x.campo === 'titolo');
    expect(titolo?.celleControllate).toBe(2);
    const luogo = righe.find((x) => x.campo === 'luogoProduzione');
    expect(luogo?.celleControllate).toBe(1);
    expect(luogo?.rilievi).toBeGreaterThan(0);
    // un campo senza controlli non dichiara celle controllate
    expect(righe.find((x) => x.campo === 'manifestIIIF')?.celleControllate).toBe(0);
    expect(righe.find((x) => x.campo === 'manifestIIIF')?.controlli).toBe('(nessuno)');
  });
});
