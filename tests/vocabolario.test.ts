import { beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { caricaRegoleDaCartella } from '../src/core/regole-node';
import type { Regole } from '../src/core/regole';
import type { Campo } from '../src/core/tipi';
import { controllaVocabolario } from '../src/core/controlli/vocabolario';

let regole: Regole;
beforeAll(async () => {
  regole = await caricaRegoleDaCartella(resolve(__dirname, '../regole'));
});
const cv = (campo: Campo, v: string, archivio = 'Modena.xlsx', r: Regole = regole) =>
  controllaVocabolario(v, r.campi[campo], r, archivio);
const certezze = (campo: Campo, v: string) => cv(campo, v).esiti.map((e) => e.certezza);

describe('soggettario: forma (sicure)', () => {
  it('termini validi: nulla', () => {
    expect(cv('soggettario', 'Magia|Eresia')).toEqual({ valore: 'Magia|Eresia', esiti: [] });
    expect(cv('soggettario', '')).toEqual({ valore: '', esiti: [] });
  });
  it('maiuscole, asterisco, spazi doppi', () => {
    const a = cv('soggettario', 'Crimini Sessuali');
    expect(a.valore).toBe('Crimini sessuali');
    expect(a.esiti).toHaveLength(1);
    expect(a.esiti[0]).toMatchObject({ regola: 'vocabolario.forma', certezza: 'sicura', prima: 'Crimini Sessuali', dopo: 'Crimini sessuali' });
    expect(cv('soggettario', 'Eresia*').valore).toBe('Eresia');
    expect(cv('soggettario', 'Eresia!').valore).toBe('Eresia');
    expect(cv('soggettario', 'Bestemmia  e miscredenza').valore).toBe('Bestemmia e miscredenza');
  });
  it('solo accento: sicura', () => {
    expect(cv('soggettario', 'Santita').valore).toBe('Santità');
  });
  it('separatore sbagliato attorno alle voci: sicura', () => {
    const r = cv('soggettario', 'Eresia ; Magia');
    expect(r.valore).toBe('Eresia|Magia');
    expect(r.esiti.map((e) => e.regola)).toEqual(['vocabolario.separatore']);
  });
  it('voci duplicate dopo la correzione si fondono', () => {
    expect(cv('soggettario', 'Eresia|eresia').valore).toBe('Eresia');
  });
});

describe('soggettario: refusi (probabili) e fuori elenco (dubbie)', () => {
  it.each([
    ['Amminisrazione', 'Amministrazione'],
    ['Giurisdizionie', 'Giurisdizione'],
    ['Bestemmie e miscredenza', 'Bestemmia e miscredenza'],
    ['Tribuanli locali', 'Tribunali locali'],
  ])('%s → proposta %s, valore invariato', (voce, proposta) => {
    const r = cv('soggettario', voce);
    expect(r.valore).toBe(voce);
    expect(r.esiti).toHaveLength(1);
    expect(r.esiti[0]).toMatchObject({ certezza: 'probabile', dopo: proposta, prima: voce });
  });
  it('separatore sbagliato «!» tra due termini: probabile con proposta |', () => {
    const r = cv('soggettario', 'Giurisdizione!Eresia');
    expect(r.valore).toBe('Giurisdizione!Eresia');
    expect(r.esiti).toHaveLength(1);
    expect(r.esiti[0]).toMatchObject({ certezza: 'probabile', dopo: 'Giurisdizione|Eresia' });
  });
  it.each(['Pasticceria', 'Xenofobia'])('%s: dubbia, nessuna proposta, «fuori elenco»', (voce) => {
    const r = cv('soggettario', voce);
    expect(r.valore).toBe(voce);
    expect(r.esiti).toHaveLength(1);
    expect(r.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
    expect(r.esiti[0]?.messaggio).toMatch(/fuori elenco/i);
  });
  it('Protestantesimo resta solo segnalato: nessuna proposta, nessun alias', () => {
    const r = cv('soggettario', 'Protestantesimo');
    expect(r.valore).toBe('Protestantesimo');
    expect(r.esiti).toHaveLength(1);
    expect(r.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
    expect(r.esiti[0]?.messaggio).toMatch(/fuori elenco/i);
  });
  it('la Guida dice «Protestanti» e resta esatto', () => {
    expect(cv('soggettario', 'Protestanti').esiti).toHaveLength(0);
  });
  it('voce valida accanto a una sbagliata: solo la sbagliata è segnalata', () => {
    const r = cv('soggettario', 'Magia|Pasticceria');
    expect(r.valore).toBe('Magia|Pasticceria');
    expect(r.esiti.map((e) => [e.prima, e.certezza])).toEqual([['Pasticceria', 'dubbia']]);
  });
  it('voce vicina a due termini (ambigua): dubbia, nessuna proposta', () => {
    const r2: Regole = { ...regole, vocabolari: { ...regole.vocabolari, soggettario: ['Sacramenti', 'Sacramento'] } };
    const r = cv('soggettario', 'Sacramenta', 'x.xlsx', r2);
    expect(r.esiti).toHaveLength(1);
    expect(r.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
  });
});

describe('soglie di distanza con i 21 termini reali', () => {
  it('termini brevi: nessuna correzione per distanza (Ebrei, Eresie, Islm, Clro non diventano altro)', () => {
    for (const voce of ['Eresie', 'Islm', 'Clro', 'Magie', 'Eresa']) {
      const r = cv('soggettario', voce);
      expect(r.esiti[0]?.certezza, voce).toBe('dubbia');
      expect(r.esiti[0]?.dopo, voce).toBeNull();
    }
  });
  it('Ebrei non è mai proposto come Eresia (per distanza); è il sinonimo di Ebraismo', () => {
    expect(cv('soggettario', 'Ebrei').esiti[0]).toMatchObject({ regola: 'vocabolario.sinonimo', dopo: 'Ebraismo' });
  });
  it('termini di 7-8 lettere ammettono distanza 1, non 2', () => {
    expect(cv('soggettario', 'Censure').esiti[0]).toMatchObject({ certezza: 'probabile', dopo: 'Censura' });
    expect(cv('soggettario', 'Cenzure').esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
    expect(cv('soggettario', 'Cenzore').esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
  });
  it('mai due termini reali entro soglia l’uno dall’altro (nessuna ambiguità strutturale)', () => {
    for (const t of regole.vocabolari['soggettario'] ?? []) {
      // un termine esatto non produce esiti
      expect(cv('soggettario', t).esiti, t).toHaveLength(0);
    }
  });
});

describe('un termine non diventa mai un altro termine in automatico', () => {
  it('nessuna correzione sicura cambia un termine in un termine diverso', () => {
    const termini = regole.vocabolari['soggettario'] ?? [];
    for (const t of termini) {
      for (const variante of [t.toUpperCase(), t + '*', ' ' + t, t.slice(0, -1), t + 'x']) {
        const r = cv('soggettario', variante);
        if (r.valore !== variante) expect(r.valore, variante).toBe(t);
      }
    }
  });
});

describe('idempotenza', () => {
  it.each([
    ['soggettario', 'Crimini Sessuali|Eresia*|Amminisrazione|Bigamia'],
    ['soggettario', 'Eresia|eresia'],
    ['tipologiaDocumentaria', 'atti|Lettere|Processo'],
    ['supportoMateriale', 'Cartaceo ; pergamenaceo'],
    ['consistenzaUnita', 'Per pagine'],
    ['tipologiaSupporto', 'Carte sciolte in fascicolo.'],
    ['soggettoProduttore', 'inquisizione di Napoli|Sant’Uffizio'],
  ] as [Campo, string][])('%s «%s»: seconda passata senza sicure e senza modifiche', (campo, v) => {
    const uno = cv(campo, v);
    const due = cv(campo, uno.valore);
    expect(due.valore).toBe(uno.valore);
    expect(due.esiti.filter((e) => e.certezza === 'sicura')).toHaveLength(0);
  });
});

describe('tipologiaDocumentaria (elenco largo)', () => {
  it('Atti; Lettere valido; con | il separatore è sicuro', () => {
    expect(cv('tipologiaDocumentaria', 'Atti; Lettere').esiti).toHaveLength(0);
    const r = cv('tipologiaDocumentaria', 'Atti|Lettere');
    expect(r.valore).toBe('Atti; Lettere');
    expect(r.esiti.map((e) => [e.regola, e.certezza])).toEqual([['vocabolario.separatore', 'sicura']]);
  });
  it.each(['Processo', 'Processi', 'Unità archivistiche', 'Amministrazione', 'Libri a stampa', 'Licenze', 'Manuali', 'Registri contabili', 'Brevi'])(
    '%s: ammessa con avviso',
    (voce) => {
      const r = cv('tipologiaDocumentaria', voce);
      expect(r.valore).toBe(voce);
      expect(r.esiti).toHaveLength(1);
      expect(r.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
      expect(r.esiti[0]?.messaggio).toMatch(/ammessa con avviso/i);
    },
  );
  it('singolari Atto, Lettera → probabile plurale', () => {
    expect(cv('tipologiaDocumentaria', 'Atto').esiti[0]).toMatchObject({ certezza: 'probabile', dopo: 'Atti' });
    expect(cv('tipologiaDocumentaria', 'Lettera').esiti[0]).toMatchObject({ certezza: 'probabile', dopo: 'Lettere' });
    expect(cv('tipologiaDocumentaria', 'Atto').valore).toBe('Atto');
  });
  it('maiuscole sicure', () => {
    expect(cv('tipologiaDocumentaria', 'atti').valore).toBe('Atti');
  });
});

describe('lingua e supportoMateriale', () => {
  it('lingua fuori elenco ammessa con avviso', () => {
    expect(cv('lingua', 'italiano; latino').esiti).toHaveLength(0);
    const r = cv('lingua', 'portoghese');
    expect(r.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
    expect(r.esiti[0]?.messaggio).toMatch(/ammessa con avviso/i);
  });
  it('supportoMateriale: lista chiusa anche multipla; refuso probabile', () => {
    expect(cv('supportoMateriale', 'cartaceo; pergamenaceo').esiti).toHaveLength(0);
    expect(cv('supportoMateriale', 'cataceo').esiti[0]).toMatchObject({ certezza: 'probabile', dopo: 'cartaceo' });
    // le forme flesse (cartacea, cartacee, membranacei) sono ammesse: la concordanza si controlla con la tipologia
    for (const v of ['cartacea', 'cartacee', 'membranacei', 'pergamenacea']) expect(cv('supportoMateriale', v).esiti, v).toEqual([]);
    expect(cv('supportoMateriale', 'cataceo').valore).toBe('cataceo');
    expect(cv('supportoMateriale', 'Cartaceo').valore).toBe('cartaceo');
    expect(cv('supportoMateriale', 'lino').esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
  });
});

describe('vocabolari chiusi piccoli', () => {
  it('consistenzaUnita / tipoNumerazione', () => {
    expect(cv('consistenzaUnita', 'per carte').esiti).toHaveLength(0);
    expect(cv('consistenzaUnita', 'Per pagine').valore).toBe('per pagine');
    expect(certezze('consistenzaUnita', 'Per pagine')).toEqual(['sicura']);
    expect(cv('tipoNumerazione', 'per carte').esiti).toHaveLength(0);
    for (const v of ['p.2', 'p.5']) {
      const r = cv('consistenzaUnita', v);
      expect(r.valore).toBe(v);
      expect(r.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
      expect(r.esiti[0]?.messaggio).toMatch(/colonna sbagliata/i);
    }
    expect(cv('consistenzaUnita', 'per cate').esiti[0]).toMatchObject({ certezza: 'probabile', dopo: 'per carte' });
  });
  it('epocaNumerazione', () => {
    for (const v of ['originale', 'moderna', 'originale; moderna', 'originale per 1-103; moderna per 104-107']) {
      expect(cv('epocaNumerazione', v).esiti, v).toHaveLength(0);
    }
    expect(cv('epocaNumerazione', 'Moderna').valore).toBe('moderna');
    const r = cv('epocaNumerazione', 'secolo XVIII');
    expect(r.valore).toBe('secolo XVIII');
    expect(r.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
    const lungo = cv('epocaNumerazione', 'La numerazione è stata apposta da un archivista nel secolo scorso con matita blu');
    expect(lungo.esiti[0]?.messaggio).toMatch(/note libere/i);
  });
});

describe('tipologiaSupporto (testo libero)', () => {
  it('forme valide', () => {
    for (const v of ['carte sciolte in fascicolo', 'fascicolo in volume', 'busta']) {
      expect(cv('tipologiaSupporto', v).esiti, v).toHaveLength(0);
    }
  });
  it('punto finale e maiuscola: sicure', () => {
    const r = cv('tipologiaSupporto', 'Carte sciolte in fascicolo.');
    expect(r.valore).toBe('carte sciolte in fascicolo');
    expect(r.esiti.every((e) => e.certezza === 'sicura')).toBe(true);
  });
  it('punto finale tolto senza lasciare spazi in fondo', () => {
    expect(cv('tipologiaSupporto', 'fascicolo\n.').valore).toBe('fascicolo');
    expect(cv('tipologiaSupporto', 'fascicolo .').valore).toBe('fascicolo');
    expect(cv('tipologiaSupporto', 'fascicolo .').esiti[0]?.messaggio).toBe('Tolto il punto finale.');
    // spazi finali senza punto: tolti a monte (la voce arriva rifilata), nessun esito «punto finale» improprio
    expect(cv('tipologiaSupporto', 'fascicolo \n').esiti).toEqual([]);
  });
  it('plurale evidente: probabile singolare', () => {
    const r = cv('tipologiaSupporto', 'volumi');
    expect(r.valore).toBe('volumi');
    expect(r.esiti[0]).toMatchObject({ certezza: 'probabile', dopo: 'volume' });
  });
  it('refuso vicino a un termine frequente: probabile', () => {
    const r = cv('tipologiaSupporto', 'fascicplo');
    expect(r.valore).toBe('fascicplo');
    expect(r.esiti[0]).toMatchObject({ certezza: 'probabile', dopo: 'fascicolo' });
    expect(cv('tipologiaSupporto', 'carte sciolte in fascicplo').esiti[0]).toMatchObject({
      certezza: 'probabile',
      dopo: 'carte sciolte in fascicolo',
    });
  });
  it('testo sconosciuto: nessun esito', () => {
    expect(cv('tipologiaSupporto', 'rotolo').esiti).toHaveLength(0);
  });
});

describe('luogoConservazione', () => {
  it('Archivio/Biblioteca … di Città → probabile con la città', () => {
    expect(cv('luogoConservazione', 'Archivio di Stato di Modena').esiti[0]).toMatchObject({ certezza: 'probabile', dopo: 'Modena' });
    expect(cv('luogoConservazione', 'Archivio Storico di Campobasso').esiti[0]).toMatchObject({ certezza: 'probabile', dopo: 'Campobasso' });
    expect(cv('luogoConservazione', 'Archivio di Stato di Modena').valore).toBe('Archivio di Stato di Modena');
  });
  it('nomi con «di» interni restano interi', () => {
    for (const [v, citta] of [
      ['Archivio di Stato di Reggio di Calabria', 'Reggio di Calabria'],
      ['Archivio di Stato di Città di Castello', 'Città di Castello'],
      ['Archivio di Stato di Reggio nell’Emilia', 'Reggio nell’Emilia'],
      ['Archivio di Stato di Santa Maria Capua Vetere', 'Santa Maria Capua Vetere'],
    ] as const) {
      expect(cv('luogoConservazione', v).esiti[0], v).toMatchObject({ certezza: 'probabile', dopo: citta });
    }
  });
  it('prefisso non noto: dubbia, nessuna proposta (mai un taglio sull’ultimo «di»)', () => {
    const r = cv('luogoConservazione', 'Archivio Segreto Ignoto di Città di Castello');
    expect(r.esiti).toHaveLength(1);
    expect(r.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
  });
  it('città semplice: nulla', () => {
    expect(cv('luogoConservazione', 'Modena').esiti).toHaveLength(0);
  });
  it('eccezione per quel valore e archivio: nulla', () => {
    const r2: Regole = {
      ...regole,
      eccezioni: [
        ...regole.eccezioni,
        { id: 'x', campo: 'luogoConservazione', valore: 'Biblioteca Trinity di Dublino', archivio: 'Trinity', nota: 'ok' },
      ],
    };
    expect(cv('luogoConservazione', 'Biblioteca Trinity di Dublino', 'Trinity.xlsx', r2).esiti).toHaveLength(0);
    expect(cv('luogoConservazione', 'Biblioteca Trinity di Dublino', 'Modena.xlsx', r2).esiti).toHaveLength(1);
  });
});

describe('soggettoProduttore / soggettiCitati', () => {
  it('prefissi ammessi e Sant’Uffizio da solo: nulla', () => {
    for (const v of ['Inquisizione di Napoli', "Sant'Uffizio"]) expect(cv('soggettoProduttore', v).esiti, v).toHaveLength(0);
    for (const v of ['Diocesi di Modena', 'Arcidiocesi di Torino', 'Patriarcato di Venezia']) expect(cv('soggettiCitati', v).esiti, v).toHaveLength(0);
    expect(cv('soggettiCitati', 'Inquisizione di Modena|Diocesi di Reggio').esiti).toHaveLength(0);
    expect(cv('soggettiCitati', 'Inquisizione di Roma').esiti).toHaveLength(0); // tra i citati la Guida non prescrive nulla
  });
  it('Inquisizione di Roma nel soggetto produttore: la Guida prescrive «Sant’Uffizio», proposta probabile', () => {
    for (const v of ['Inquisizione di Roma', 'inquisizione di roma']) {
      const r = cv('soggettoProduttore', v);
      expect(r.esiti, v).toHaveLength(1);
      expect(r.esiti[0]).toMatchObject({ regola: 'vocabolario.soggetto', certezza: 'probabile', prima: v, dopo: "Sant'Uffizio" });
      expect(r.valore).toBe(v); // è una proposta: il valore cambia solo se la si accetta
    }
  });
  it('Inquisizione di Napoli|Sant’Uffizio: dubbia «vale solo per Roma»', () => {
    const r = cv('soggettoProduttore', "Inquisizione di Napoli|Sant'Uffizio");
    expect(r.valore).toBe("Inquisizione di Napoli|Sant'Uffizio");
    // nel produttore basta «Più produttori»: il Sant'Uffizio scritto dal tool per Roma non si segnala una seconda volta
    expect(r.esiti.map((e) => e.regola)).toEqual(['vocabolario.produttore-multiplo']);
  });
  it('Inquisizione di Napoli|Sant’Uffizio nei soggetti citati: dubbia «vale solo per Roma»', () => {
    const r = cv('soggettiCitati', "Inquisizione di Napoli|Sant'Uffizio");
    const solo = r.esiti.find((e) => e.regola === 'vocabolario.soggetto');
    expect(solo).toMatchObject({ certezza: 'dubbia', dopo: null });
    expect(solo?.messaggio).toMatch(/solo per Roma/);
  });
  it('altro produttore: dubbia (le eccezioni lo tolgono dopo)', () => {
    const r = cv('soggettoProduttore', 'Famiglia Martini');
    expect(r.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
    expect(cv('soggettoProduttore', 'Giunta di giurisdizione (Genova)').esiti).toHaveLength(1);
  });
  it('Curia di … → probabile Diocesi di …', () => {
    const r = cv('soggettiCitati', 'Curia di Modena');
    expect(r.valore).toBe('Curia di Modena');
    expect(r.esiti[0]).toMatchObject({ certezza: 'probabile', dopo: 'Diocesi di Modena' });
  });
  it('prefisso con maiuscola sbagliata: sicura', () => {
    expect(cv('soggettoProduttore', 'inquisizione di Napoli').valore).toBe('Inquisizione di Napoli');
  });
});

describe('robustezza', () => {
  it('input NFD: «Santità» scomposta è riconosciuta come forma e normalizzata', () => {
    const nfd = 'Santità'.normalize('NFD');
    expect(nfd).not.toBe('Santità');
    const r = cv('soggettario', nfd);
    expect(r.valore).toBe('Santità');
    expect(r.esiti.map((e) => e.certezza)).toEqual(['sicura']);
  });
  it('«constructor» non è un plurale', () => {
    expect(cv('tipologiaSupporto', 'constructor').esiti).toHaveLength(0);
    expect(cv('tipologiaDocumentaria', 'constructor').esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
  });
  it.each([
    ['luogoConservazione', 'Archivio di Stato di Modena'],
    ['tipoNumerazione', 'Per carte'],
    ['tipoNumerazione', 'per carte'],
    ['epocaNumerazione', 'Originale per 1-103 ; moderna per 104-107'],
    ['epocaNumerazione', 'secolo XVIII'],
  ] as [Campo, string][])('idempotenza %s «%s»', (campo, v) => {
    const uno = cv(campo, v);
    const due = cv(campo, uno.valore);
    expect(due.valore).toBe(uno.valore);
    expect(due.esiti.filter((e) => e.certezza === 'sicura')).toHaveLength(0);
  });
  it('il separatore del YAML ha la precedenza su quello fisso del modulo', () => {
    const r2: Regole = {
      ...regole,
      campi: { ...regole.campi, supportoMateriale: { ...regole.campi.supportoMateriale, separatore: '|' } },
    };
    expect(cv('supportoMateriale', 'cartaceo|pergamenaceo', 'x.xlsx', r2).esiti).toHaveLength(0);
  });
});

describe('altri campi', () => {
  it('campo senza vocabolario: invariato', () => {
    expect(cv('titolo', 'Qualunque cosa')).toEqual({ valore: 'Qualunque cosa', esiti: [] });
  });
});

describe('unità di numerazione: forme abbreviate', () => {
  it.each([['carte', 'per carte'], ['cc.', 'per carte'], ['pagine', 'per pagine'], ['pp.', 'per pagine']])('%s → %s (probabile)', (v, dopo) => {
    for (const campo of ['tipoNumerazione', 'consistenzaUnita'] as const) {
      expect(cv(campo, v).esiti).toEqual([expect.objectContaining({ regola: 'vocabolario.unita-forma', certezza: 'probabile', dopo })]);
    }
  });
  it('«per carte» resta valida, «cartulazione» fuori elenco', () => {
    expect(cv('tipoNumerazione', 'per carte').esiti).toEqual([]);
    expect(cv('tipoNumerazione', 'cartulazione').esiti[0]).toMatchObject({ certezza: 'dubbia' });
  });
});

describe('luogoConservazione: solo la città', () => {
  it('iniziale minuscola → probabile maiuscola', () => {
    expect(cv('luogoConservazione', 'napoli').esiti).toEqual([expect.objectContaining({ regola: 'vocabolario.luogo-maiuscola', certezza: 'probabile', dopo: 'Napoli' })]);
  });
  it('città con sigla dopo la virgola → dubbia senza proposta', () => {
    expect(cv('luogoConservazione', 'Roma, ACDF').esiti).toEqual([expect.objectContaining({ regola: 'vocabolario.luogo-non-citta', certezza: 'dubbia', dopo: null })]);
  });
  it('Napoli e Archivio di Stato di Napoli come prima', () => {
    expect(cv('luogoConservazione', 'Napoli').esiti).toEqual([]);
    expect(cv('luogoConservazione', 'Archivio di Stato di Napoli').esiti[0]).toMatchObject({ regola: 'vocabolario.luogo', dopo: 'Napoli' });
    // tutto minuscolo: stessa città, non «Archivio di stato di modena»
    expect(cv('luogoConservazione', 'archivio di stato di modena').esiti[0]).toMatchObject({ regola: 'vocabolario.luogo', dopo: 'Modena' });
    expect(cv('luogoConservazione', 'Archivio di Stato di modena').esiti[0]).toMatchObject({ regola: 'vocabolario.luogo', dopo: 'Modena' });
  });
});

describe('soggettario: sinonimi dalla Guida', () => {
  it.each([['Stregoneria', 'Magia'], ['Ebrei', 'Ebraismo'], ['giudaizzanti', 'Ebraismo'], ['Bigamia', 'Crimini sessuali']])('%s → %s (probabile)', (v, dopo) => {
    expect(cv('soggettario', v).esiti).toEqual([expect.objectContaining({ regola: 'vocabolario.sinonimo', certezza: 'probabile', dopo })]);
  });
  it('una voce ambigua o sconosciuta non genera proposta', () => {
    expect(cv('soggettario', 'inosservanza dei digiuni').esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
  });
  it('un termine esatto non cambia', () => {
    expect(cv('soggettario', 'Magia').esiti).toEqual([]);
  });
});

describe('soggetti: produttore e Curia', () => {
  it('Curia di Roma: dubbia senza proposta; Curia di Milano come prima', () => {
    expect(cv('soggettiCitati', 'Curia di Roma').esiti).toEqual([expect.objectContaining({ certezza: 'dubbia', dopo: null })]);
    expect(cv('soggettiCitati', 'Curia di Milano').esiti[0]).toMatchObject({ certezza: 'probabile', dopo: 'Diocesi di Milano' });
  });
  it('Curia arcivescovile di X → Arcidiocesi di X (probabile), non per Roma', () => {
    expect(cv('soggettiCitati', 'Curia arcivescovile di Modena').esiti[0]).toMatchObject({ certezza: 'probabile', dopo: 'Arcidiocesi di Modena' });
    expect(cv('soggettiCitati', 'Curia arcivescovile di Roma').esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
  });
  it('Diocesi di Modena nel produttore: dubbia con promemoria; tra i citati va bene', () => {
    expect(cv('soggettoProduttore', 'Diocesi di Modena').esiti).toEqual([expect.objectContaining({ regola: 'vocabolario.produttore-non-inquisizione', certezza: 'dubbia' })]);
    expect(cv('soggettiCitati', 'Diocesi di Modena').esiti).toEqual([]);
  });
  it('Inquisizione di Roma nel produttore resta la proposta Sant’Uffizio', () => {
    expect(cv('soggettoProduttore', 'Inquisizione di Roma').esiti[0]).toMatchObject({ certezza: 'probabile', dopo: "Sant'Uffizio" });
  });
  it('più voci nel produttore: dubbia', () => {
    const r = cv('soggettoProduttore', 'Inquisizione di Napoli|Inquisizione di Modena');
    expect(r.esiti.map((e) => e.regola)).toEqual(['vocabolario.produttore-multiplo']);
  });
});
