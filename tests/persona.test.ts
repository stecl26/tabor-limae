import { describe, expect, it } from 'vitest';
import { chiaveCanonica, controllaPersone, trovaVariantiPersona } from '../src/core/controlli/persona';

const cp = (v: string) => controllaPersone(v);
const unico = (v: string) => {
  const r = cp(v);
  expect(r.esiti).toHaveLength(1);
  return r.esiti[0]!;
};

describe('controllaPersone: particella iniziale', () => {
  it('minuscola iniziale: proposta probabile, valore invariato', () => {
    const r = cp('di Savoia, Ludovico I');
    expect(r.valore).toBe('di Savoia, Ludovico I');
    expect(r.esiti[0]).toMatchObject({ campo: 'persone', prima: 'di Savoia, Ludovico I', dopo: 'Savoia, Ludovico I di', certezza: 'probabile' });
    expect(unico('da Valle, Giacoma').dopo).toBe('Valle, Giacoma da');
    expect(unico('de Octono, Francesco').dopo).toBe('Octono, Francesco de');
  });
  it('Della/Dal/... maiuscoli: probabile', () => {
    const e = unico('Della Secchia, Sebastiano');
    expect(e).toMatchObject({ dopo: 'Secchia, Sebastiano della', certezza: 'probabile' });
    expect(unico('Degli Antoni, Paolo').dopo).toBe('Antoni, Paolo degli');
  });
  it('De/Di/Da maiuscoli e particella posposta: nessun esito', () => {
    for (const v of ['De Vio, Tommaso', 'De Petenati, Giacomo', 'Di Giorgio, Anna', 'Octono, Francesco de', 'Vicenza, Beatrice da']) {
      expect(cp(v)).toEqual({ valore: v, esiti: [] });
    }
  });
});

describe('controllaPersone: virgole e forma', () => {
  it('spazio mancante dopo la virgola: sicura', () => {
    const r = cp('Narro,Giovanni');
    expect(r.valore).toBe('Narro, Giovanni');
    expect(r.esiti[0]).toMatchObject({ certezza: 'sicura', prima: 'Narro,Giovanni', dopo: 'Narro, Giovanni' });
    expect(cp('Narro , Giovanni').valore).toBe('Narro, Giovanni');
  });
  it('virgola in fondo o seguita da punteggiatura: nessuno spazio aggiunto', () => {
    expect(cp('Rossi,').esiti.filter((e) => e.regola === 'persona.virgola')).toEqual([]);
    expect(cp('Rossi ,').valore).toBe('Rossi,');
    expect(cp('Atti,.Fiorenza').valore).toBe('Atti,.Fiorenza');
  });
  it('più virgole: dubbia senza proposta', () => {
    for (const v of ['Lopez, Francesco, frate', 'Seghizzi, Elena, di Brescello']) {
      const r = cp(v);
      expect(r.valore).toBe(v);
      expect(r.esiti).toHaveLength(1);
      expect(r.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
    }
  });
  it('parentesi non chiuse: dubbia', () => {
    for (const v of ['Forghieri, Caterina (Lugli, Caterina', 'Giacomo di Segno (Giacometto']) {
      expect(unico(v)).toMatchObject({ certezza: 'dubbia', dopo: null });
    }
  });
  it('una sola parola, numerali, parentesi ben formate: nessun esito', () => {
    for (const v of ['Franceschina', 'Gavassini', 'Ludovico I', 'Pius VII', 'Savoia, Ludovico I', 'Rossi, Mario (frate)', '']) {
      expect(cp(v)).toEqual({ valore: v, esiti: [] });
    }
  });
  it('senza cognome: dubbia senza proposta', () => {
    expect(unico('Giacomo Maria')).toMatchObject({ certezza: 'dubbia', dopo: null });
  });
  it('non divide dentro le parentesi, una voce per esito', () => {
    const r = cp('Rossi, Mario (a | b)|Narro,Giovanni');
    expect(r.valore).toBe('Rossi, Mario (a; b)|Narro, Giovanni');
    expect(r.esiti).toHaveLength(1);
    expect(r.esiti[0]!.prima).toBe('Narro,Giovanni');
  });
  it('campo personalizzato', () => {
    expect(controllaPersone('Giacomo Maria', 'soggettiCitati').esiti[0]!.campo).toBe('soggettiCitati');
  });
});

describe('controllaPersone: nome + particella + luogo', () => {
  it('forma stretta: sicura e applicata', () => {
    const r = cp('Beatrice da Vicenza');
    expect(r.valore).toBe('Vicenza, Beatrice da');
    expect(r.esiti[0]).toMatchObject({ certezza: 'sicura', prima: 'Beatrice da Vicenza', dopo: 'Vicenza, Beatrice da' });
    expect(cp('Ercole di Provenza').valore).toBe('Provenza, Ercole di');
    expect(cp('Giovanni Battista da Montenovo').valore).toBe('Montenovo, Giovanni Battista da');
  });
  it('Ercole di Provenza e Beatrice da Vicenza restano sicure', () => {
    expect(unico('Ercole di Provenza').certezza).toBe('sicura');
    expect(unico('Beatrice da Vicenza').certezza).toBe('sicura');
  });
  it('nomi religiosi, particella elisa, von/van: probabile, valore invariato', () => {
    const casi: [string, string][] = [
      ["Marco d'Aviano", "Aviano, Marco d'"],
      ["Pietro d'Alcantara", "Alcantara, Pietro d'"],
      ['Pietro de\u2019 Medici', 'Medici, Pietro de\u2019'],
      ['Giovanni di Dio', 'Dio, Giovanni di'],
      ['Francesco di Paola', 'Paola, Francesco di'],
      ['Antonio da Padova', 'Padova, Antonio da'],
      ['Ludwig van Beethoven', 'Beethoven, Ludwig van'],
    ];
    for (const [v, dopo] of casi) {
      const r = cp(v);
      expect(r.valore).toBe(v);
      expect(r.esiti).toHaveLength(1);
      expect(r.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo });
    }
  });
  it('idempotente', () => {
    for (const v of ['Beatrice da Vicenza|Ercole di Provenza', 'Marco d\'Aviano', 'Giovanni di Dio']) {
      const a = cp(v);
      const b = cp(a.valore);
      expect(b.valore).toBe(a.valore);
      expect(b.esiti.filter((e) => e.certezza === 'sicura')).toEqual([]);
    }
  });
  it('con parentesi: probabile, valore invariato', () => {
    const r = cp('Tomaso da Bologna (frate)');
    expect(r.valore).toBe('Tomaso da Bologna (frate)');
    expect(r.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: 'Bologna, Tomaso da (frate)' });
  });
  it('fuori dalla forma stretta: mai sicura', () => {
    const r = cp('Ludovico II di Savoia');
    expect(r.valore).toBe('Ludovico II di Savoia');
    expect(r.esiti[0]!.certezza).not.toBe('sicura');
    const lungo = cp('Uno Due Tre Quattro da Roma');
    expect(lungo.valore).toBe('Uno Due Tre Quattro da Roma');
    expect(lungo.esiti[0]!.certezza).not.toBe('sicura');
  });
  it('luogo con un santo nella lista dei luoghi: resta sicura; fuori lista: probabile', () => {
    const luoghi = { 'San Gimignano': 'San Gimignano', 'San Miniato': 'San Miniato' };
    expect(controllaPersone('Giovanni da San Gimignano', 'persone', luoghi).esiti[0]).toMatchObject({ certezza: 'sicura', dopo: 'San Gimignano, Giovanni da' });
    expect(controllaPersone('Bernardino da San Miniato', 'persone', luoghi).valore).toBe('San Miniato, Bernardino da');
    // «S.» sciolto come nel controllo dei luoghi
    expect(controllaPersone('Bernardino da S. Miniato', 'persone', luoghi).esiti[0]!.certezza).toBe('sicura');
    const g = controllaPersone('Geminiano da San Giuseppe', 'persone', luoghi);
    expect(g.valore).toBe('Geminiano da San Giuseppe');
    expect(g.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: 'San Giuseppe, Geminiano da' });
    // un luogo religioso resta probabile anche se è nella lista
    expect(controllaPersone('Antonio da Padova', 'persone', { Padova: 'Padova' }).esiti[0]!.certezza).toBe('dubbia');
  });
  it('nome di religione con un santo (San, Santa, Santi, Ss., S.), senza lista dei luoghi: probabile, valore invariato', () => {
    const casi: [string, string][] = [
      ['Geminiano da San Giuseppe', 'San Giuseppe, Geminiano da'],
      ['Giacomo della Ss. Annunziata', 'Ss. Annunziata, Giacomo della'],
      ['Silvestro da San Bartolomeo', 'San Bartolomeo, Silvestro da'],
      ['Maria di Santa Teresa', 'Santa Teresa, Maria di'],
      ['Pietro dei Santi Apostoli', 'Santi Apostoli, Pietro dei'],
      ['Luigi da S. Carlo', 'S. Carlo, Luigi da'],
      ["Ubaldo di Sant'Elmo", "Sant'Elmo, Ubaldo di"],
    ];
    for (const [v, dopo] of casi) {
      const r = cp(v);
      expect(r.valore).toBe(v);
      expect(r.esiti).toEqual([expect.objectContaining({ regola: 'persona.nome-luogo', certezza: 'dubbia', dopo })]);
    }
    // un luogo che contiene un santo ma non comincia con lui resta sicuro
    expect(unico('Vittore da Borgo San Donnino').certezza).toBe('sicura');
  });
  it('con un titolo (Padre, Conte, Maestro…): dubbia senza proposta, valore invariato', () => {
    // collaudo sul corpus (Savona, Trinity): «Padre Anselmo da Varese» diventava «Varese, Padre Anselmo da»
    for (const v of ['Padre Anselmo da Varese', 'Padre Gabriele da Savona', 'Conte di Carpegna', 'Fra Paolo da Lodi', 'fra’ Paolo da Lodi', 'don Pietro da Carpi', 'Padre Giovanni da Verona', 'Antonio Conte da Bologna']) {
      const r = cp(v);
      expect(r.valore).toBe(v);
      expect(r.esiti).toHaveLength(1);
      expect(r.esiti[0]).toMatchObject({ regola: 'persona.nome-luogo', certezza: 'dubbia', dopo: null });
    }
    // un nome che contiene un titolo come parte di un'altra parola non conta
    expect(unico('Donato da Carpi').certezza).toBe('sicura');
  });
  it('un titolo dopo la particella non blocca ma toglie la certezza; Santo/Santa nel luogo non contano', () => {
    const r = cp('Lucia di Giovanni Maestro Lorenzo');
    expect(r.valore).toBe('Lucia di Giovanni Maestro Lorenzo');
    expect(r.esiti).toEqual([expect.objectContaining({ certezza: 'dubbia', dopo: 'Giovanni Maestro Lorenzo, Lucia di' })]);
    const casi: [string, string][] = [
      ['Giovanni da Monte Santa Maria', 'Monte Santa Maria, Giovanni da'],
      ['Andrea da Porto Santo Stefano', 'Porto Santo Stefano, Andrea da'],
      ['Pietro da Torre Santa Susanna', 'Torre Santa Susanna, Pietro da'],
      ['Luca da Borgo Santo Sepolcro', 'Borgo Santo Sepolcro, Luca da'],
    ];
    for (const [v, dopo] of casi) {
      expect(cp(v).valore).toBe(dopo);
      expect(unico(v)).toMatchObject({ certezza: 'sicura', dopo });
    }
  });
  it('« o » / « e »: dubbia senza proposta', () => {
    const r = cp('Camilla da Campiglio o da Nirano');
    expect(r.valore).toBe('Camilla da Campiglio o da Nirano');
    expect(r.esiti).toHaveLength(1);
    expect(r.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
  });
});

describe('controllaPersone: casi limite', () => {
  it('particella iniziale con parentesi: dubbia senza proposta', () => {
    const r = cp('di Savoia, Ludovico (re)');
    expect(r.valore).toBe('di Savoia, Ludovico (re)');
    expect(r.esiti).toHaveLength(1);
    expect(r.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
  });
  it("d'Aviano, Marco con virgola", () => {
    expect(unico("d'Aviano, Marco")).toMatchObject({ certezza: 'probabile', dopo: "Aviano, Marco d'" });
  });
  it('voce che è solo una particella: nessun esito', () => {
    expect(cp('di')).toEqual({ valore: 'di', esiti: [] });
  });
  it('voce sbilanciata con particella: dubbia, invariata', () => {
    const r = cp('di Savoia, Ludovico (re');
    expect(r.valore).toBe('di Savoia, Ludovico (re');
    expect(r.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: null });
  });
  it('Della Secchia: valore invariato', () => {
    expect(cp('Della Secchia, Sebastiano').valore).toBe('Della Secchia, Sebastiano');
  });
});

describe('chiaveCanonica', () => {
  it('Della Secchia = Secchia della', () => {
    expect(chiaveCanonica('Della Secchia, Sebastiano')).toBe(chiaveCanonica('Secchia, Sebastiano della'));
  });
  it('uguale per le varianti di posizione della particella', () => {
    expect(chiaveCanonica('di Savoia, Ludovico I')).toBe(chiaveCanonica('Savoia, Ludovico I di'));
    expect(chiaveCanonica("Aviano, Marco d'")).toBe(chiaveCanonica("Marco d'Aviano"));
  });
  it('accenti, maiuscole, punteggiatura, parentesi', () => {
    expect(chiaveCanonica('Dùrer, Albrecht (pittore)')).toBe(chiaveCanonica('durer albrecht pittore'));
  });
  it('numerali romani distinti', () => {
    expect(chiaveCanonica('Savoia, Ludovico I')).not.toBe(chiaveCanonica('Savoia, Ludovico II'));
  });
});

describe('trovaVariantiPersona', () => {
  it('voci vuote o di soli spazi ignorate', () => {
    expect(trovaVariantiPersona(['', '   ', 'A, b', ' A, b '])).toEqual([]);
  });
  it('un gruppo con le due forme', () => {
    const g = trovaVariantiPersona(['di Savoia, Ludovico I', 'Savoia, Ludovico I di', 'Savoia, Amedeo X']);
    expect(g).toHaveLength(1);
    expect(g[0]!.forme).toEqual(['di Savoia, Ludovico I', 'Savoia, Ludovico I di']);
    expect(g[0]!.chiave).toBe(chiaveCanonica('Savoia, Ludovico I di'));
  });
  it('Ludovico I e II non si fondono; forme uguali non contano; ordine stabile', () => {
    expect(trovaVariantiPersona(['Savoia, Ludovico I', 'Savoia, Ludovico II', 'Savoia, Ludovico I'])).toEqual([]);
    const g = trovaVariantiPersona(['B, x', 'A, y', 'y a', 'x b', 'A, y']);
    expect(g.map((x) => x.forme)).toEqual([['B, x', 'x b'], ['A, y', 'y a']]);
  });
});

describe('religiosi col nome di battesimo tra parentesi (esempi della Guida)', () => {
  it.each([
    'Marco d’Aviano (Cristofori, Carlo Domenico)',
    'De Vio, Tommaso (De Vio, Giacomo)',
  ])('%s: invariata, nessun esito', (v) => {
    expect(controllaPersone(v)).toEqual({ valore: v, esiti: [] });
  });
  it('senza il battesimo tra parentesi resta la proposta di prima', () => {
    expect(controllaPersone("Marco d'Aviano").esiti[0]).toMatchObject({ regola: 'persona.nome-luogo', dopo: "Aviano, Marco d'" });
  });
  it('una qualifica tra parentesi non è un battesimo', () => {
    expect(controllaPersone('Giovanni da Verona (frate)').esiti[0]).toMatchObject({ regola: 'persona.nome-luogo' });
  });
});

describe('controllaPersone: interruttori (politiche)', () => {
  it('nomeLuogo «proposta»: «Nome + particella + luogo» non è più riscritto da solo', () => {
    const r = controllaPersone('Andrea di Domenico', 'persone', undefined, { nomeLuogo: 'proposta' });
    expect(r.valore).toBe('Andrea di Domenico');
    expect(r.esiti[0]).toMatchObject({ certezza: 'dubbia', dopo: 'Domenico, Andrea di' });
    expect(controllaPersone('Andrea di Domenico').valore).toBe('Domenico, Andrea di');
  });
  it('l\'elenco dei luoghi religiosi è sostituibile', () => {
    expect(controllaPersone('Geminiano da Roma').esiti[0]?.certezza).toBe('sicura');
    expect(controllaPersone('Geminiano da Roma', 'persone', undefined, { luoghiReligiosi: new Set(['Roma']) }).esiti[0]?.certezza).toBe('dubbia');
  });
});
